/**
 * RWA / tokenised-equity detection.
 *
 * CoinGecko lists tokenised stocks on Solana inside `solana-ecosystem`
 * (Ondo Tokenized Stock, Backpack Securities xStock, …). They pass the
 * long-tail market-cap screen but behave like equity wrappers, not micro-cap
 * tokens — the UI hides them behind an explicit "Include RWA/Stocks" toggle.
 *
 * Detection is name/id based on purpose: it reads CoinGecko's own naming, so
 * it never flags an ordinary token by accident.
 */

const RWA_NAME_PATTERNS: RegExp[] = [
  /tokeni[sz]ed\s+stock/i,
  /\bondo\s+tokeni[sz]ed\b/i,
  /backpack\s+securities/i,
  /\bxstocks?\b/i,
  /\bondo\s+finance\b/i,
];

const RWA_ID_PATTERNS: RegExp[] = [/-ondo-tokenized-stock$/, /-tokenized-stock$/, /-xstock$/, /^ondo-/];

export interface RwaCandidate {
  id: string;
  name: string;
  symbol: string;
}

/** True when the coin is a tokenised stock / RWA wrapper rather than a token. */
export function isRwaLike(coin: RwaCandidate): boolean {
  if (RWA_ID_PATTERNS.some((pattern) => pattern.test(coin.id))) return true;
  if (RWA_NAME_PATTERNS.some((pattern) => pattern.test(coin.name))) return true;
  return false;
}
