'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchPublicConfig, type PublicConfigDTO } from '@/lib/api';

interface CartUIContextValue {
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  publicConfig: PublicConfigDTO | null;
  refreshPublicConfig: (init?: RequestInit) => Promise<void>;
}

const CartUIContext = createContext<CartUIContextValue | undefined>(undefined);

export function CartUIProvider({ children }: { children: React.ReactNode }) {
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [publicConfig, setPublicConfig] = useState<PublicConfigDTO | null>(null);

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
  }, [refreshPublicConfig]);

  return (
    <CartUIContext.Provider
      value={{
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
        publicConfig,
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
