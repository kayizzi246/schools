/** Money is always an integer number of UGX. */
export function formatUGX(amount: number): string {
  return `UGX ${Math.round(amount).toLocaleString('en-US')}`;
}

export interface EarningSplit {
  gross: number;
  commission: number;
  fee: number;
  net: number;
}

/**
 * Split a sale price into commission, payment fee and provider net (all integer UGX).
 * Commission is taken on the gross price. If the platform bears the fee, the provider's net is not reduced by it.
 */
export function splitEarning(
  priceUGX: number,
  commissionRatePct: number,
  feePct: number,
  feeBorneBy: 'PROVIDER' | 'PLATFORM',
): EarningSplit {
  const gross = Math.round(priceUGX);
  const commission = Math.round((gross * commissionRatePct) / 100);
  const fee = Math.round((gross * feePct) / 100);
  const net = gross - commission - (feeBorneBy === 'PROVIDER' ? fee : 0);
  return { gross, commission, fee, net: Math.max(0, net) };
}
