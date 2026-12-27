import type {
  BuddyRemoteConfig,
  CreatePublicOrderInput,
  OnlineFulfillmentType,
  OrderStatus,
} from '@fizz-and-brew/shared';

const DEFAULT_API_URL = 'http://localhost:5000/api';

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

export function resolveAssetUrl(assetPath?: string | null): string | null {
  if (!assetPath) return null;
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith('data:')) {
    return assetPath;
  }
  const apiBase = getApiBaseUrl();
  const origin = apiBase.replace(/\/api$/i, '');
  const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  if (!origin || origin === '') {
    return normalizedPath;
  }
  return `${origin}${normalizedPath}`;
}

export interface WebsiteModifierDTO {
  id: string;
  modifierGroupId: string;
  name: string;
  extraPrice: number;
}

export interface WebsiteModifierGroupDTO {
  id: string;
  name: string;
  isRequired: boolean;
  minSelection: number;
  maxSelection: number;
  modifiers: WebsiteModifierDTO[];
}

export interface WebsiteVariantDTO {
  id: string;
  productId: string;
  name: string;
  price: number;
  isDefault: boolean;
  isAvailable: boolean;
}

export interface WebsiteProductDTO {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  isKitchenItem: boolean;
  isAvailable: boolean;
  variants: WebsiteVariantDTO[];
  modifierGroups: Array<{
    modifierGroup: WebsiteModifierGroupDTO;
  }>;
}

export interface WebsiteCategoryDTO {
  id: string;
  name: string;
  sortOrder: number;
  isTaxable?: boolean;
  bannerImageUrl?: string | null;
  products: WebsiteProductDTO[];
}

export interface WebsiteCarouselSlideDTO {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface WebsiteMenuResponse {
  categories: WebsiteCategoryDTO[];
}

export interface PublicBuddyConfigDTO extends BuddyRemoteConfig {
  bestsellerProductIds?: string[];
}

export interface PublicConfigDTO {
  isOpen: boolean;
  isPaused: boolean;
  flatDeliveryFee: number;
  couponsEnabled: boolean;
  taxRate: number;
  taxEnabled: boolean;
  cafePhone: string | null;
  buddyConfig?: PublicBuddyConfigDTO | null;
  bestsellerProductIds?: string[];
  carouselSlides?: WebsiteCarouselSlideDTO[];
}

export interface PublicOrderItemDTO {
  id: string;
  productVariantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  notes: string | null;
  modifiers: Array<{
    id: string;
    modifierId: string;
    name: string;
    extraPrice: number;
  }>;
}

export interface PublicOrderCreatedDTO {
  orderNumber: string;
  status: OrderStatus;
  fulfillmentType: OnlineFulfillmentType;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  deliveryFee: number;
  grandTotal: number;
  items: PublicOrderItemDTO[];
}

export interface PublicOrderTrackingDTO {
  orderNumber: string;
  status: OrderStatus;
  fulfillmentType: OnlineFulfillmentType;
  isReady: boolean;
  dispatchedAt: string | null;
  paidAt: string | null;
  cancelReason: string | null;
  items: PublicOrderItemDTO[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  deliveryFee: number;
  grandTotal: number;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const controller = !init?.signal ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: init?.signal ?? controller?.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please try again.', 408, 'TIMEOUT');
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      (payload && (payload.message || payload.error)) ||
      `Request failed with status ${response.status}`;
    const code = payload && typeof payload.error === 'string' ? payload.error : undefined;
    throw new ApiError(message, response.status, code, payload?.details);
  }

  if (payload === null) {
    throw new ApiError('Invalid response from server.', 502, 'INVALID_RESPONSE');
  }

  return payload as T;
}

export async function fetchWebsiteMenu(init?: RequestInit): Promise<WebsiteMenuResponse> {
  const data = await requestJson<WebsiteMenuResponse>('/menu?channel=website', init);

  return {
    categories: (data.categories ?? []).map((cat) => ({
      ...cat,
      products: (cat.products ?? []).map((prod) => ({
        ...prod,
        imageUrl: resolveAssetUrl(prod.imageUrl),
        variants: (prod.variants ?? []).map((v) => ({
          ...v,
          price: Number(v.price),
        })),
        modifierGroups: (prod.modifierGroups ?? []).map((mg) => ({
          modifierGroup: {
            ...mg.modifierGroup,
            modifiers: (mg.modifierGroup.modifiers ?? []).map((m) => ({
              ...m,
              extraPrice: Number(m.extraPrice),
            })),
          },
        })),
      })),
    })),
  };
}

export async function fetchPublicConfig(init?: RequestInit): Promise<PublicConfigDTO> {
  const data = await requestJson<PublicConfigDTO>('/public/config', init);
  return {
    ...data,
    carouselSlides: (data.carouselSlides ?? []).map((slide) => ({
      ...slide,
      imageUrl: resolveAssetUrl(slide.imageUrl),
    })),
  };
}

export async function submitPublicOrder(
  payload: CreatePublicOrderInput
): Promise<PublicOrderCreatedDTO> {
  return requestJson<PublicOrderCreatedDTO>('/public/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchPublicOrderStatus(
  orderNumber: string
): Promise<PublicOrderTrackingDTO> {
  const safeOrderNumber = encodeURIComponent(orderNumber.trim());
  return requestJson<PublicOrderTrackingDTO>(`/public/orders/${safeOrderNumber}`, {
    cache: 'no-store',
  });
}
