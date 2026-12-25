/**
 * Service fees. This is the only place to change them: every screen and API
 * route reads from here.
 */
export interface FeeRule {
  /** Percentage of the amount, e.g. 1 for 1% */
  percent?: number;
  /** Fixed fee in dollars, for payments in USD */
  flatUsd?: number;
  /** Fixed fee in birr, for payments in ETB */
  flatEtb?: number;
}

/** Used for everyone without their own agreement below. Empty means free. */
export const DEFAULT_FEE: FeeRule = {};

/**
 * Fees agreed with a partner. The key is the bank's id (see
 * getBankExchangeRates in exchange-rates.ts) or the marketplace provider's id
 * (see mockServiceProviders in mock-data.ts). For example:
 *
 *   dashen: { percent: 0.5 },
 *   awash: { flatUsd: 1.99, flatEtb: 100 },
 */
export const PARTNER_FEES: Record<string, FeeRule> = {};

/** The service fee for a payment, in the currency being paid. */
export function getServiceFee(
  amount: number,
  currency: string,
  partnerId?: string | null
): number {
  const rule =
    partnerId && Object.hasOwn(PARTNER_FEES, partnerId)
      ? PARTNER_FEES[partnerId]
      : DEFAULT_FEE;
  const flat = (currency === "ETB" ? rule.flatEtb : rule.flatUsd) ?? 0;
  const fee = (amount * (rule.percent ?? 0)) / 100 + flat;
  return Math.round(fee * 100) / 100;
}
