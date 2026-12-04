export function formatPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${Math.round(safe).toLocaleString('en-PK')}`;
}

export function formatPhoneHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned.length > 0 ? `tel:${cleaned}` : null;
}
