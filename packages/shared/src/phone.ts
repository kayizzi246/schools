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
  // Mobile 07…, landlines 03… and 04…, and 020 (fixed lines of the mobile networks).
  if (!/^(?:20|[347]\d)\d{7}$/.test(national)) return null;
  return `+256${national}`;
}

/** +256772123456 → +256 772 ••• 456 */
export function maskPhone(phone: string): string {
  if (phone.length < 7) return '•••';
  return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ••• ${phone.slice(-3)}`;
}

/** Only the last digits (three), for somebody who is not logged in: enough to know your own number, no more. */
export function phoneHint(phone: string, digits = 3) {
  const local = `0${phone.slice(-9)}`;
  const hidden = local.slice(0, 2) + '•'.repeat(8 - digits) + local.slice(-digits);
  return `${hidden.slice(0, 4)} ${hidden.slice(4, 7)} ${hidden.slice(7)}`;
}

/** Hints for a list of numbers: those that end the same show one or two digits more, so each person knows theirs. */
export function phoneHints(phones: string[]): string[] {
  return phones.map((p) => {
    const same = (n: number) => phones.some((o) => o !== p && o.slice(-n) === p.slice(-n));
    return phoneHint(p, !same(3) ? 3 : !same(4) ? 4 : 5);
  });
}

export type MobileNetwork = 'MTN' | 'AIRTEL';

/**
 * The mobile money network a Ugandan number belongs to, from its first digits; null for any other number.
 * Only good for a hint: the payment itself never depends on it.
 */
export function mobileNetwork(input: string): MobileNetwork | null {
  const prefix = normalizeUgPhone(input)?.slice(4, 6);
  if (!prefix) return null;
  if (['76', '77', '78', '79'].includes(prefix)) return 'MTN';
  if (['70', '74', '75'].includes(prefix)) return 'AIRTEL';
  return null;
}
