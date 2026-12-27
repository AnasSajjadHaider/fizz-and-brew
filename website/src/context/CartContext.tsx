'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { OnlineFulfillmentType } from '@fizz-and-brew/shared';
import type { WebsiteCategoryDTO } from '@/lib/api';

const CART_STORAGE_KEY = 'fizz_brew_cart_v1';
const RECENT_ORDERS_STORAGE_KEY = 'fizz_brew_recent_orders_v1';
const GUEST_DETAILS_STORAGE_KEY = 'fizz_brew_guest_details_v1';
const MAX_RECENT_ORDERS = 5;

export interface CartItemModifier {
  modifierId: string;
  name: string;
  extraPrice: number;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  productVariantId: string;
  variantName: string;
  unitPrice: number;
  isTaxable?: boolean;
  quantity: number;
  modifiers: CartItemModifier[];
  notes?: string;
  unavailable?: boolean;
  addedViaBuddy?: boolean;
}

export interface RecentOrderSummary {
  orderNumber: string;
  fulfillmentType: OnlineFulfillmentType;
  grandTotal: number;
  createdAt: string;
}

export interface GuestDetails {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryNotes: string;
}

export interface AddToCartInput {
  productId: string;
  productName: string;
  imageUrl: string | null;
  productVariantId: string;
  variantName: string;
  unitPrice: number;
  isTaxable?: boolean;
  quantity?: number;
  modifiers?: CartItemModifier[];
  notes?: string;
  addedViaBuddy?: boolean;
}

export interface ReconcileResult {
  updatedCount: number;
  unavailableCount: number;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  recentOrders: RecentOrderSummary[];
  guestDetails: GuestDetails;
  isHydrated: boolean;
  addItem: (input: AddToCartInput) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  addRecentOrder: (order: RecentOrderSummary) => void;
  saveGuestDetails: (details: Partial<GuestDetails>) => void;
  reconcileWithMenu: (categories: WebsiteCategoryDTO[]) => ReconcileResult;
}

const DEFAULT_GUEST_DETAILS: GuestDetails = {
  customerName: '',
  customerPhone: '',
  deliveryAddress: '',
  deliveryNotes: '',
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

function buildCartKey(
  productVariantId: string,
  modifiers: CartItemModifier[],
  notes?: string
): string {
  const modIds = modifiers
    .map((m) => m.modifierId)
    .sort()
    .join(',');
  const cleanNotes = (notes ?? '').trim();
  return `${productVariantId}::${modIds}::${cleanNotes}`;
}

function safeReadStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function normalizeStoredCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.reduce<CartItem[]>((acc, entry) => {
    if (!entry || typeof entry !== 'object') return acc;
    const item = entry as Partial<CartItem>;
    if (
      typeof item.cartKey !== 'string' ||
      typeof item.productId !== 'string' ||
      typeof item.productName !== 'string' ||
      typeof item.productVariantId !== 'string' ||
      typeof item.variantName !== 'string'
    ) {
      return acc;
    }
    const unitPrice = Number(item.unitPrice);
    const quantity = Math.floor(Number(item.quantity));
    if (!Number.isFinite(unitPrice) || !Number.isFinite(quantity) || quantity < 1) {
      return acc;
    }
    const modifiers: CartItemModifier[] = Array.isArray(item.modifiers)
      ? item.modifiers
          .filter(
            (m): m is CartItemModifier =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof m.modifierId === 'string' &&
              typeof m.name === 'string' &&
              Number.isFinite(Number(m.extraPrice))
          )
          .map((m) => ({
            modifierId: m.modifierId,
            name: m.name,
            extraPrice: Number(m.extraPrice),
          }))
      : [];

    acc.push({
      cartKey: item.cartKey,
      productId: item.productId,
      productName: item.productName,
      imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : null,
      productVariantId: item.productVariantId,
      variantName: item.variantName,
      unitPrice,
      isTaxable: typeof item.isTaxable === 'boolean' ? item.isTaxable : undefined,
      quantity,
      modifiers,
      notes: typeof item.notes === 'string' ? item.notes : undefined,
      unavailable: Boolean(item.unavailable),
      addedViaBuddy: Boolean((item as { addedViaBuddy?: unknown }).addedViaBuddy),
    });
    return acc;
  }, []);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const itemsRef = useRef<CartItem[]>(items);
  itemsRef.current = items;
  const [recentOrders, setRecentOrders] = useState<RecentOrderSummary[]>([]);
  const [guestDetails, setGuestDetails] = useState<GuestDetails>(DEFAULT_GUEST_DETAILS);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const storedCart = safeReadStorage<unknown>(CART_STORAGE_KEY, []);
    const storedOrders = safeReadStorage<RecentOrderSummary[]>(
      RECENT_ORDERS_STORAGE_KEY,
      []
    );
    const storedGuest = safeReadStorage<GuestDetails>(
      GUEST_DETAILS_STORAGE_KEY,
      DEFAULT_GUEST_DETAILS
    );

    const normalizedCart = normalizeStoredCartItems(storedCart);
    itemsRef.current = normalizedCart;
    setItems(normalizedCart);
    if (Array.isArray(storedOrders)) {
      setRecentOrders(storedOrders.slice(0, MAX_RECENT_ORDERS));
    }
    if (storedGuest && typeof storedGuest === 'object') {
      setGuestDetails({ ...DEFAULT_GUEST_DETAILS, ...storedGuest });
    }
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    safeWriteStorage(CART_STORAGE_KEY, items);
  }, [items, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeWriteStorage(RECENT_ORDERS_STORAGE_KEY, recentOrders);
  }, [recentOrders, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeWriteStorage(GUEST_DETAILS_STORAGE_KEY, guestDetails);
  }, [guestDetails, isHydrated]);

  const addItem = useCallback((input: AddToCartInput) => {
    const modifiers = input.modifiers ?? [];
    const qty = Math.max(1, Math.floor(input.quantity ?? 1));
    const cartKey = buildCartKey(input.productVariantId, modifiers, input.notes);

    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.cartKey === cartKey);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                quantity: item.quantity + qty,
                isTaxable: input.isTaxable ?? item.isTaxable,
                unavailable: false,
                addedViaBuddy: item.addedViaBuddy || Boolean(input.addedViaBuddy),
              }
            : item
        );
      }
      return [
        ...prev,
        {
          cartKey,
          productId: input.productId,
          productName: input.productName,
          imageUrl: input.imageUrl,
          productVariantId: input.productVariantId,
          variantName: input.variantName,
          unitPrice: Number(input.unitPrice),
          isTaxable: input.isTaxable,
          quantity: qty,
          modifiers: modifiers.map((m) => ({
            ...m,
            extraPrice: Number(m.extraPrice),
          })),
          notes: input.notes?.trim() || undefined,
          unavailable: false,
          addedViaBuddy: Boolean(input.addedViaBuddy),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((cartKey: string, quantity: number) => {
    const num = Number(quantity);
    if (!Number.isFinite(num)) return;
    const floored = Math.floor(num);
    if (floored < 1) {
      setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.cartKey === cartKey ? { ...i, quantity: floored } : i))
    );
  }, []);

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const addRecentOrder = useCallback((order: RecentOrderSummary) => {
    setRecentOrders((prev) => {
      const deduped = prev.filter((o) => o.orderNumber !== order.orderNumber);
      return [order, ...deduped].slice(0, MAX_RECENT_ORDERS);
    });
  }, []);

  const saveGuestDetails = useCallback((details: Partial<GuestDetails>) => {
    setGuestDetails((prev) => ({ ...prev, ...details }));
  }, []);

  const reconcileWithMenu = useCallback(
    (categories: WebsiteCategoryDTO[]): ReconcileResult => {
      const variantLookup = new Map<
        string,
        {
          productName: string;
          imageUrl: string | null;
          productAvailable: boolean;
          variantName: string;
          price: number;
          variantAvailable: boolean;
          isTaxable: boolean;
          modifiersById: Map<string, { name: string; extraPrice: number }>;
        }
      >();

      for (const cat of categories) {
        for (const prod of cat.products) {
          const modifiersById = new Map<string, { name: string; extraPrice: number }>();
          for (const mg of prod.modifierGroups) {
            for (const m of mg.modifierGroup.modifiers) {
              modifiersById.set(m.id, {
                name: m.name,
                extraPrice: Number(m.extraPrice),
              });
            }
          }
          for (const v of prod.variants) {
            variantLookup.set(v.id, {
              productName: prod.name,
              imageUrl: prod.imageUrl,
              productAvailable: prod.isAvailable,
              variantName: v.name,
              price: Number(v.price),
              variantAvailable: v.isAvailable,
              isTaxable: cat.isTaxable !== false,
              modifiersById,
            });
          }
        }
      }

      let updatedCount = 0;
      let unavailableCount = 0;

      const nextItems = itemsRef.current.map((item) => {
        const live = variantLookup.get(item.productVariantId);
        if (!live || !live.productAvailable || !live.variantAvailable) {
          if (!item.unavailable) updatedCount += 1;
          unavailableCount += 1;
          return { ...item, unavailable: true };
        }

        let changed = Boolean(item.unavailable);
        const nextModifiers = item.modifiers.map((mod) => {
          const liveMod = live.modifiersById.get(mod.modifierId);
          if (!liveMod) return mod;
          if (liveMod.extraPrice !== mod.extraPrice || liveMod.name !== mod.name) {
            changed = true;
            return { ...mod, name: liveMod.name, extraPrice: liveMod.extraPrice };
          }
          return mod;
        });

        if (
          live.price !== item.unitPrice ||
          live.productName !== item.productName ||
          live.variantName !== item.variantName ||
          live.imageUrl !== item.imageUrl
        ) {
          changed = true;
        }

        if (changed) {
          updatedCount += 1;
        }

        return {
          ...item,
          productName: live.productName,
          variantName: live.variantName,
          imageUrl: live.imageUrl,
          unitPrice: live.price,
          isTaxable: live.isTaxable,
          modifiers: nextModifiers,
          unavailable: false,
        };
      });

      itemsRef.current = nextItems;
      setItems(nextItems);

      return { updatedCount, unavailableCount };
    },
    []
  );

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (item.unavailable) return sum;
        const modTotal = item.modifiers.reduce((mSum, m) => mSum + m.extraPrice, 0);
        return sum + (item.unitPrice + modTotal) * item.quantity;
      }, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      recentOrders,
      guestDetails,
      isHydrated,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      addRecentOrder,
      saveGuestDetails,
      reconcileWithMenu,
    }),
    [
      items,
      itemCount,
      subtotal,
      recentOrders,
      guestDetails,
      isHydrated,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      addRecentOrder,
      saveGuestDetails,
      reconcileWithMenu,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
