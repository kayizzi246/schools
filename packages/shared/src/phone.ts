/**
 * Normalise a Ugandan phone number to E.164 (+2567XXXXXXXX).
 * Accepts 07XXXXXXXX, 7XXXXXXXX, 2567XXXXXXXX, +256 7XX XXX XXX, with spaces/dashes.
 * Returns null when the number is not a valid Ugandan mobile/landline number.
 */
export function normalizeUgPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, '').replace(/^\+/, '');
  let national: string;
  if (/^256\d{9}$/.test(digits)) national = digits.slice(3);
  else if (/^0\d{9}$/.test(digits)) national = digits.slice(1);
  else if (/^\d{9}$/.test(digits)) national = digits;
  else return null;
  if (!/^[347]\d{8}$/.test(national)) return null;
  return `+256${national}`;
}

/** +256772123456 → +256 772 ••• 456 */
export function maskPhone(phone: string): string {
  if (phone.length < 7) return '•••';
  return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ••• ${phone.slice(-3)}`;
}
