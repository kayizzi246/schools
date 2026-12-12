/**
 * wa.me link with a ready greeting. Numbers in any format; only the digits are kept. A plain module (not
 * 'use client'), so server pages can call it too.
 */
export function waLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}
