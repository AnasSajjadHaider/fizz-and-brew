'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Coffee, Minus, Plus, Sparkles, X } from 'lucide-react';
import type { WebsiteModifierGroupDTO, WebsiteProductDTO } from '@/lib/api';
import { useCart, type CartItemModifier } from '@/context/CartContext';
import { useCartUI } from '@/context/CartUIContext';
import { getVariantUpgradePitch } from '@/lib/buddySalesEngine';
import { formatPrice } from '@/lib/format';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

interface ProductModalProps {
  product: WebsiteProductDTO | null;
  onClose: () => void;
  onAdded?: () => void;
}

export function ProductModal({ product, onClose, onAdded }: ProductModalProps) {
  const { addItem } = useCart();
  const { openCart } = useCartUI();

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedModifiers, setSelectedModifiers] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const prevProductIdRef = useRef<string | null>(null);

  useBodyScrollLock(Boolean(product));

  useEffect(() => {
    if (!product) {
      prevProductIdRef.current = null;
      return;
    }
    if (prevProductIdRef.current === product.id) return;
    prevProductIdRef.current = product.id;

    const defaultVariant =
      product.variants.find((v) => v.isDefault && v.isAvailable) ??
      product.variants.find((v) => v.isAvailable) ??
      product.variants[0];
    setSelectedVariantId(defaultVariant?.id ?? '');

    const initialMods: Record<string, string[]> = {};
    for (const mgWrapper of product.modifierGroups) {
      const mg = mgWrapper.modifierGroup;
      if (mg.isRequired && mg.modifiers.length > 0 && mg.minSelection >= 1) {
        initialMods[mg.id] = mg.modifiers.slice(0, mg.minSelection).map((m) => m.id);
      } else {
        initialMods[mg.id] = [];
      }
    }
    setSelectedModifiers(initialMods);
    setQuantity(1);
    setNotes('');
    setValidationError(null);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const selectedVariant = useMemo(
    () => product?.variants.find((v) => v.id === selectedVariantId) ?? null,
    [product, selectedVariantId]
  );

  const upgradePitch = useMemo(
    () => (product && selectedVariant ? getVariantUpgradePitch(product, selectedVariant) : null),
    [product, selectedVariant]
  );

  const chosenModifierObjects = useMemo<CartItemModifier[]>(() => {
    if (!product) return [];
    const list: CartItemModifier[] = [];
    for (const mgWrapper of product.modifierGroups) {
      const mg = mgWrapper.modifierGroup;
      const chosenIds = selectedModifiers[mg.id] ?? [];
      for (const mod of mg.modifiers) {
        if (chosenIds.includes(mod.id)) {
          list.push({
            modifierId: mod.id,
            name: mod.name,
            extraPrice: mod.extraPrice,
          });
        }
      }
    }
    return list;
  }, [product, selectedModifiers]);

  if (!product) return null;

  const isProductSoldOut =
    !product.isAvailable || product.variants.every((v) => !v.isAvailable);

  const modifiersTotal = chosenModifierObjects.reduce((s, m) => s + m.extraPrice, 0);
  const unitTotal = (selectedVariant?.price ?? 0) + modifiersTotal;
  const grandLineTotal = unitTotal * quantity;

  const toggleModifier = (group: WebsiteModifierGroupDTO, modifierId: string) => {
    setValidationError(null);
    setSelectedModifiers((prev) => {
      const current = prev[group.id] ?? [];
      const exists = current.includes(modifierId);

      if (group.maxSelection === 1) {
        if (exists && !group.isRequired && group.minSelection === 0) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [modifierId] };
      }

      if (exists) {
        return { ...prev, [group.id]: current.filter((id) => id !== modifierId) };
      }

      if (group.maxSelection > 0 && current.length >= group.maxSelection) {
        return prev;
      }

      return { ...prev, [group.id]: [...current, modifierId] };
    });
  };

  const handleAddToCart = () => {
    if (!selectedVariant || !selectedVariant.isAvailable || isProductSoldOut) {
      setValidationError('This item or size is currently sold out.');
      return;
    }

    for (const mgWrapper of product.modifierGroups) {
      const mg = mgWrapper.modifierGroup;
      if (mg.modifiers.length === 0) continue;
      const count = (selectedModifiers[mg.id] ?? []).length;
      const requiredMin = mg.isRequired ? Math.max(1, mg.minSelection) : mg.minSelection;
      if (count < requiredMin) {
        setValidationError(`Please select at least ${requiredMin} option(s) for ${mg.name}.`);
        return;
      }
      if (mg.maxSelection > 0 && count > mg.maxSelection) {
        setValidationError(`Please select at most ${mg.maxSelection} option(s) for ${mg.name}.`);
        return;
      }
    }

    addItem({
      productId: product.id,
      productName: product.name,
      imageUrl: product.imageUrl,
      productVariantId: selectedVariant.id,
      variantName: selectedVariant.name,
      unitPrice: selectedVariant.price,
      quantity,
      modifiers: chosenModifierObjects,
      notes: notes.trim() || undefined,
    });

    onAdded?.();
    onClose();
    openCart();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end tablet:items-center justify-center bg-deepBrown/60 tablet:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close product details"
        onClick={onClose}
        className="absolute inset-0 cursor-default touch-none"
      />

      {/* Bottom Sheet (Mobile) / Centered Card (Tablet+) */}
      <div className="relative z-10 flex w-full max-w-lg max-h-[90dvh] flex-col rounded-t-[20px] tablet:rounded-card bg-white border border-hairline overflow-hidden">
        {/* Mobile handle */}
        <div className="flex justify-center pt-3 pb-1 tablet:hidden">
          <div className="h-1 w-10 rounded-pill bg-hairline" />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 z-20 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-hairline bg-white/90 text-darkBrown hover:bg-warmWhite transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {/* Product Image */}
          <div className="relative h-52 tablet:h-60 w-full bg-warmWhite border-b border-hairline flex items-center justify-center overflow-hidden">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-darkBrown/40">
                <Coffee className="h-12 w-12" />
                <span className="font-label text-sm uppercase tracking-wider">
                  Fizz &amp; Brew
                </span>
              </div>
            )}
            {isProductSoldOut && (
              <div className="absolute inset-0 bg-deepBrown/60 flex items-center justify-center">
                <span className="rounded-pill bg-white px-4 py-1.5 font-label text-base uppercase tracking-wider text-darkBrown">
                  Sold Out
                </span>
              </div>
            )}
          </div>

          <div className="p-5 tablet:p-6 space-y-6">
            {/* Title & Description */}
            <div className="space-y-2">
              <h2 className="font-heading text-2xl uppercase text-darkBrown leading-tight">
                {product.name}
              </h2>
              {product.description && (
                <p className="font-body text-base text-darkBrown/80 leading-relaxed">
                  {product.description}
                </p>
              )}
            </div>

            {/* Variants */}
            <div className="space-y-2.5">
              <h3 className="font-label text-base uppercase tracking-wider text-darkBrown">
                Choose Size / Option
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {product.variants.map((variant) => {
                  const isSelected = variant.id === selectedVariantId;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!variant.isAvailable}
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setValidationError(null);
                      }}
                      className={`flex min-h-[48px] items-center justify-between rounded-card border px-3.5 py-2.5 text-left transition-colors ${
                        !variant.isAvailable
                          ? 'border-hairline bg-warmWhite/50 text-darkBrown/40 cursor-not-allowed'
                          : isSelected
                          ? 'border-darkBrown bg-primary/25 text-darkBrown'
                          : 'border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown/40'
                      }`}
                    >
                      <span className="font-label text-base uppercase">
                        {variant.name}
                      </span>
                      <span className="font-label text-base">
                        {variant.isAvailable ? formatPrice(variant.price) : 'Sold Out'}
                      </span>
                    </button>
                  );
                })}
              </div>
              {!isProductSoldOut && upgradePitch && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVariantId(upgradePitch.nextVariant.id);
                    setValidationError(null);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-primary/50 bg-primary/15 px-3.5 py-1 font-label text-xs uppercase tracking-wider text-darkBrown hover:bg-primary/30 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-darkBrown shrink-0" />
                  <span>
                    Upgrade to {upgradePitch.nextVariant.name} (+{formatPrice(upgradePitch.delta)})
                  </span>
                </button>
              )}
            </div>

            {/* Modifier Groups */}
            {product.modifierGroups.map(({ modifierGroup: mg }) => {
              const chosenIds = selectedModifiers[mg.id] ?? [];
              return (
                <div key={mg.id} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-label text-base uppercase tracking-wider text-darkBrown">
                      {mg.name}
                    </h3>
                    <span className="rounded-pill border border-hairline bg-warmWhite px-2.5 py-0.5 font-body text-xs text-darkBrown/75">
                      {mg.isRequired ? 'Required' : 'Optional'}
                      {mg.maxSelection > 1 ? ` · Max ${mg.maxSelection}` : ''}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {mg.modifiers.map((mod) => {
                      const isChecked = chosenIds.includes(mod.id);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => toggleModifier(mg, mod.id)}
                          className={`flex w-full min-h-[44px] items-center justify-between rounded-faq border px-3.5 py-2 text-left transition-colors ${
                            isChecked
                              ? 'border-darkBrown bg-primary/20 text-darkBrown'
                              : 'border-hairline bg-warmWhite text-darkBrown hover:border-darkBrown/40'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 font-body text-base">
                            <span
                              className={`flex h-5 w-5 items-center justify-center rounded border ${
                                isChecked
                                  ? 'border-darkBrown bg-darkBrown text-textOnDark'
                                  : 'border-darkBrown/30 bg-white'
                              }`}
                            >
                              {isChecked && <Check className="h-3.5 w-3.5" />}
                            </span>
                            {mod.name}
                          </span>
                          <span className="font-label text-sm text-darkBrown/80">
                            {mod.extraPrice > 0 ? `+ ${formatPrice(mod.extraPrice)}` : 'Free'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Special Instructions */}
            <div className="space-y-2">
              <label
                htmlFor="product-notes"
                className="block font-label text-base uppercase tracking-wider text-darkBrown"
              >
                Special Instructions (Optional)
              </label>
              <input
                id="product-notes"
                type="text"
                maxLength={120}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Less ice, extra hot, no sugar..."
                className="w-full min-h-[44px] rounded-faq border border-hairline bg-warmWhite px-3.5 font-body text-base text-darkBrown placeholder:text-darkBrown/45 focus:border-darkBrown focus:outline-none"
              />
            </div>

            {validationError && (
              <p className="rounded-faq border border-red-200 bg-red-50 px-3.5 py-2.5 font-body text-sm text-red-800">
                {validationError}
              </p>
            )}
          </div>
        </div>

        {/* Sticky Modal Footer */}
        <div className="border-t border-hairline bg-white px-5 py-4 flex items-center gap-3">
          <div className="flex items-center rounded-pill border border-hairline bg-warmWhite">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-darkBrown hover:text-darkBrown/70"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[28px] text-center font-label text-lg text-darkBrown">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              aria-label="Increase quantity"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-darkBrown hover:text-darkBrown/70"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={isProductSoldOut || !selectedVariant?.isAvailable}
            onClick={handleAddToCart}
            className="flex-1 min-h-[48px] rounded-pill bg-primary px-5 font-label text-lg uppercase tracking-wider text-darkBrown transition-colors duration-300 hover:bg-textOnDark disabled:bg-hairline disabled:text-darkBrown/45 disabled:cursor-not-allowed"
          >
            {isProductSoldOut
              ? 'Sold Out'
              : `Add to Cart · ${formatPrice(grandLineTotal)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
