export function formatPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  const decimals = Number.isInteger(safe) ? 0 : 2;
  return `Rs. ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPhoneHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned.length > 0 ? `tel:${cleaned}` : null;
}

export function formatWhatsAppHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = `92${digits.slice(1)}`;
  }
  return digits.length > 0 ? `https://wa.me/${digits}` : null;
}
