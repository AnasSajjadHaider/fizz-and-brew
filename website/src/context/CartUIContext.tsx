'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchPublicConfig, fetchWebsiteMenu, type PublicConfigDTO, type WebsiteCategoryDTO } from '@/lib/api';

const CONFIG_CACHE_KEY = 'fb_public_config_cache_v1';
const MENU_CACHE_KEY = 'fb_website_menu_cache_v1';
const CACHE_TTL_MS = 60_000;

interface CachedEntry<T> {
  ts: number;
  data: T;
}

function readSessionCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (!parsed || typeof parsed.ts !== 'number' || Date.now() - parsed.ts > CACHE_TTL_MS) {
      return null;
    }
    return parsed.data ?? null;
  } catch {
    return null;
  }
}

function writeSessionCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: CachedEntry<T> = { ts: Date.now(), data };
    window.sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore sessionStorage quota / private mode errors
  }
}

function extractTickerItems(categories: WebsiteCategoryDTO[]): string[] {
  return categories
    .flatMap((cat) => cat.products)
    .filter((prod) => prod.isAvailable)
    .map((prod) => prod.name.trim().toUpperCase())
    .filter((name, idx, arr) => name.length > 0 && arr.indexOf(name) === idx)
    .slice(0, 12);
}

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
    const bypassCache = init?.cache === 'no-store';
    if (!bypassCache) {
      const cached = readSessionCache<PublicConfigDTO>(CONFIG_CACHE_KEY);
      if (cached) {
        setPublicConfig(cached);
        return;
      }
    }
    try {
      const cfg = await fetchPublicConfig(init);
      if (init?.signal?.aborted) return;
      setPublicConfig(cfg);
      writeSessionCache(CONFIG_CACHE_KEY, cfg);
    } catch {
      // Keep previous config or null if backend is unreachable
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshPublicConfig({ signal: controller.signal });

    const cachedMenu = readSessionCache<WebsiteCategoryDTO[]>(MENU_CACHE_KEY);
    if (cachedMenu) {
      setMenuCategories(cachedMenu);
      const names = extractTickerItems(cachedMenu);
      if (names.length > 0) {
        setMenuTickerItems(names);
      }
      return () => {
        controller.abort();
      };
    }

    void (async () => {
      try {
        const menu = await fetchWebsiteMenu({ signal: controller.signal });
        if (controller.signal.aborted) return;
        setMenuCategories(menu.categories);
        writeSessionCache(MENU_CACHE_KEY, menu.categories);
        const names = extractTickerItems(menu.categories);
        if (names.length > 0) {
          setMenuTickerItems(names);
        }
      } catch {
        // Fallback to default ticker items if backend is unreachable
      }
    })();

    return () => {
      controller.abort();
    };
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
