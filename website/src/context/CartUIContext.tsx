'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchPublicConfig, fetchWebsiteMenu, type PublicConfigDTO, type WebsiteCategoryDTO } from '@/lib/api';

interface CartUIContextValue {
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  publicConfig: PublicConfigDTO | null;
  menuTickerItems: string[];
  menuCategories: WebsiteCategoryDTO[];
  refreshPublicConfig: (init?: RequestInit) => Promise<void>;
}

const CartUIContext = createContext<CartUIContextValue | undefined>(undefined);

export function CartUIProvider({ children }: { children: React.ReactNode }) {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [publicConfig, setPublicConfig] = useState<PublicConfigDTO | null>(null);
  const [menuTickerItems, setMenuTickerItems] = useState<string[]>([]);
  const [menuCategories, setMenuCategories] = useState<WebsiteCategoryDTO[]>([]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const refreshPublicConfig = useCallback(async (init?: RequestInit) => {
    try {
      const cfg = await fetchPublicConfig(init);
      setPublicConfig(cfg);
    } catch {
      // Keep previous config or null if backend is unreachable
    }
  }, []);

  useEffect(() => {
    void refreshPublicConfig();
    void (async () => {
      try {
        const menu = await fetchWebsiteMenu();
        setMenuCategories(menu.categories);
        const names = menu.categories
          .flatMap((cat) => cat.products)
          .filter((prod) => prod.isAvailable)
          .map((prod) => prod.name.trim().toUpperCase())
          .filter((name, idx, arr) => name.length > 0 && arr.indexOf(name) === idx)
          .slice(0, 12);
        if (names.length > 0) {
          setMenuTickerItems(names);
        }
      } catch {
        // Fallback to default ticker items if backend is unreachable
      }
    })();
  }, [refreshPublicConfig]);

  return (
    <CartUIContext.Provider
      value={{
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
        publicConfig,
        menuTickerItems,
        menuCategories,
        refreshPublicConfig,
      }}
    >
      {children}
    </CartUIContext.Provider>
  );
}

export function useCartUI(): CartUIContextValue {
  const ctx = useContext(CartUIContext);
  if (!ctx) {
    throw new Error('useCartUI must be used within a CartUIProvider');
  }
  return ctx;
}
