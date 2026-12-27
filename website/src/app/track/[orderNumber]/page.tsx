'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Phone,
  RefreshCw,
  Truck,
  XCircle,
  ArrowLeft,
} from 'lucide-react';
import {
  ApiError,
  fetchPublicOrderStatus,
  type PublicOrderTrackingDTO,
} from '@/lib/api';
import { useCartUI } from '@/context/CartUIContext';
import { formatPhoneHref, formatPrice } from '@/lib/format';

export default function TrackOrderDetailPage() {
  const params = useParams<{ orderNumber: string }>();
  const rawOrderNumber = params?.orderNumber ?? '';
  let orderNumber = rawOrderNumber;
  try {
    orderNumber = decodeURIComponent(rawOrderNumber);
  } catch {
    orderNumber = rawOrderNumber;
  }

  const { publicConfig } = useCartUI();
  const phoneHref = formatPhoneHref(publicConfig?.cafePhone);

  const [order, setOrder] = useState<PublicOrderTrackingDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const pollCountRef = useRef(0);
  const MAX_BACKGROUND_POLLS = 24;

  const loadStatus = useCallback(async (isManual = false) => {
    if (!orderNumber) return;
    if (isManual) setIsRefreshing(true);
    try {
      const data = await fetchPublicOrderStatus(orderNumber);
      setOrder(data);
      setIsNotFound(false);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setIsNotFound(true);
        setError(`Order #${orderNumber} was not found. Please check the number.`);
      } else {
        setError('Unable to refresh order status right now.');
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [orderNumber]);

  const isTerminal =
    order?.status === 'PAID' || order?.status === 'CANCELLED';

  useEffect(() => {
    pollCountRef.current = 0;
    setIsNotFound(false);
    void loadStatus();
  }, [loadStatus]);

  // Conservative 5-min live status poll while order is active, found, & tab is visible
  useEffect(() => {
    if (isTerminal || isNotFound || !orderNumber) return;
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (pollCountRef.current >= MAX_BACKGROUND_POLLS) {
        clearInterval(interval);
        return;
      }
      pollCountRef.current += 1;
      void loadStatus(false);
    }, 300000);
    return () => clearInterval(interval);
  }, [isTerminal, isNotFound, orderNumber, loadStatus]);

  const getStatusBanner = (data: PublicOrderTrackingDTO) => {
    if (data.status === 'CANCELLED') {
      return {
        title: 'Order Cancelled',
        subtitle:
          data.cancelReason ||
          'This order was cancelled by the cafe. Please call us if you have questions.',
        icon: XCircle,
        tone: 'border-red-300 bg-red-50 text-red-900',
      };
    }
    if (data.status === 'PAID') {
      return {
        title: 'Order Completed',
        subtitle:
          data.fulfillmentType === 'DELIVERY'
            ? 'Delivered and completed. Enjoy your Fizz & Brew!'
            : 'Picked up and completed. Enjoy your Fizz & Brew!',
        icon: CheckCircle2,
        tone: 'border-green-300 bg-green-50 text-green-900',
      };
    }
    if (data.status === 'DRAFT') {
      return {
        title: 'Order Received — Awaiting Confirmation',
        subtitle:
          'Our counter team has received your order and will confirm it shortly.',
        icon: Clock,
        tone: 'border-amber-300 bg-amber-50 text-amber-950',
      };
    }
    if (data.fulfillmentType === 'DELIVERY' && data.dispatchedAt) {
      return {
        title: 'Out for Delivery',
        subtitle: 'Your rider is on the way with your order.',
        icon: Truck,
        tone: 'border-darkBrown bg-primary/25 text-darkBrown',
      };
    }
    if (data.isReady) {
      return {
        title:
          data.fulfillmentType === 'DELIVERY'
            ? 'Ready for Dispatch'
            : 'Ready for Pickup!',
        subtitle:
          data.fulfillmentType === 'DELIVERY'
            ? 'Your drinks are freshly made and awaiting rider dispatch.'
            : 'Head to the Fizz & Brew pickup counter to collect your order.',
        icon: CheckCircle2,
        tone: 'border-darkBrown bg-primary/30 text-darkBrown',
      };
    }
    return {
      title: 'Preparing Your Order',
      subtitle: 'Our baristas have received your order and are crafting it now.',
      icon: ChefHat,
      tone: 'border-hairline bg-warmWhite text-darkBrown',
    };
  };

  return (
    <div className="w-full bg-white pb-16">
      <section className="bg-darkBrown text-textOnDark py-10 border-b border-textOnDark/15">
        <div className="mx-auto max-w-content px-5 tablet:px-[30px] space-y-2">
          <Link
            href="/track"
            className="inline-flex min-h-[44px] items-center gap-2 font-label text-sm uppercase tracking-wider text-primary hover:text-textOnDark transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>All Orders</span>
          </Link>
          <h1 className="font-heading text-3xl tablet:text-5xl uppercase text-textOnDark">
            ORDER #{orderNumber}
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-block px-5 tablet:px-[30px] pt-8 space-y-6">
        {loading && !order ? (
          <div className="rounded-card border border-hairline bg-warmWhite p-8 text-center">
            <p className="font-label text-xl uppercase text-darkBrown">
              Loading order status...
            </p>
          </div>
        ) : error && !order ? (
          <div className="rounded-card border border-red-200 bg-red-50 p-8 text-center space-y-4">
            <p className="font-label text-xl uppercase text-red-900">{error}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void loadStatus()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-pill bg-darkBrown px-5 font-label text-base uppercase text-textOnDark"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Try Again</span>
              </button>
              <Link
                href="/#menu"
                className="inline-flex min-h-[44px] items-center rounded-pill bg-primary px-5 font-label text-base uppercase text-darkBrown"
              >
                Back to Menu
              </Link>
            </div>
          </div>
        ) : order ? (
          <>
            {error && (
              <div className="rounded-faq border border-red-200 bg-red-50 px-4 py-2.5 font-body text-sm text-red-800">
                {error}
              </div>
            )}
            {/* Status Card */}
            {(() => {
              const banner = getStatusBanner(order);
              const Icon = banner.icon;
              return (
                <div className={`rounded-card border p-6 space-y-3 ${banner.tone}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Icon className="h-7 w-7 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h2 className="font-heading text-2xl uppercase">
                          {banner.title}
                        </h2>
                        <p className="font-body text-base opacity-90">
                          {banner.subtitle}
                        </p>
                      </div>
                    </div>
                    {!isTerminal && (
                      <button
                        type="button"
                        disabled={isRefreshing}
                        onClick={() => void loadStatus(true)}
                        aria-label="Refresh order status"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-darkBrown/20 bg-white text-darkBrown hover:bg-warmWhite transition-colors shrink-0 disabled:opacity-60"
                      >
                        <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Order Items & Totals */}
            <div className="rounded-card border border-hairline bg-warmWhite p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <h3 className="font-label text-xl uppercase text-darkBrown">
                  Order Details
                </h3>
                <span className="rounded-pill border border-hairline bg-white px-3 py-1 font-label text-xs uppercase text-darkBrown">
                  {order.fulfillmentType === 'DELIVERY'
                    ? 'Delivery'
                    : 'Counter Pickup'}
                </span>
              </div>

              <div className="space-y-3">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-faq border border-hairline bg-white p-3.5"
                  >
                    <div className="space-y-0.5">
                      <p className="font-label text-base uppercase text-darkBrown">
                        {item.quantity}x {item.productName} ({item.variantName})
                      </p>
                      {item.modifiers.length > 0 && (
                        <p className="font-body text-xs text-darkBrown/75">
                          + {item.modifiers.map((m) => m.name).join(', ')}
                        </p>
                      )}
                      {item.notes && (
                        <p className="font-body text-xs italic text-darkBrown/65">
                          Note: {item.notes}
                        </p>
                      )}
                    </div>
                    <span className="font-label text-base text-darkBrown shrink-0">
                      {formatPrice(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-hairline pt-4 font-body text-base text-darkBrown">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatPrice(order.subtotal)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-green-800">
                    <span>Discount</span>
                    <span>- {formatPrice(order.discountAmount)}</span>
                  </div>
                )}
                {order.taxAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Tax</span>
                    <span>{formatPrice(order.taxAmount)}</span>
                  </div>
                )}
                {order.deliveryFee > 0 && (
                  <div className="flex justify-between">
                    <span>Delivery Fee</span>
                    <span>{formatPrice(order.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-hairline pt-3 font-heading text-xl text-darkBrown">
                  <span>Grand Total</span>
                  <span>{formatPrice(order.grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/#menu"
                className="inline-flex min-h-[48px] flex-1 tablet:flex-none items-center justify-center rounded-pill bg-primary px-7 font-label text-lg uppercase tracking-wider text-darkBrown hover:bg-textOnDark border border-transparent hover:border-darkBrown/20 transition-colors"
              >
                Order More / Back to Menu
              </Link>
              {publicConfig?.cafePhone && phoneHref && (
                <a
                  href={phoneHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-pill border border-hairline bg-warmWhite px-6 font-label text-base uppercase tracking-wider text-darkBrown hover:border-darkBrown transition-colors"
                >
                  <Phone className="h-4 w-4" />
                  <span>Call Cafe: {publicConfig.cafePhone}</span>
                </a>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
