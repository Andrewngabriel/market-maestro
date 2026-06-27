export interface StockSignal {
  ticker: string;
  changePercent: number;
  volumeRatio: number;
  price: number;
  marketCapM: number;
  volume: number;
  avgVolume: number;
}

export interface OptionsSignal {
  ticker: string;
  type: "call" | "put";
  strike: number;
  expiry: string;
  volume: number;
  openInterest: number;
  volOiRatio: number;
  premium: number;
  impliedVolatility?: number;
  inTheMoney: boolean;
}

export interface HedgeFundSignal {
  ticker: string;
  fund: string;
  action: "new" | "add" | "reduce" | "sold";
  sharesHeld: number;
  valueMillion: number;
  changePercent?: number;
  quarterEnd: string;
}

export function filterStockSignals(
  signals: StockSignal[],
  opts: {
    minVolumeRatio: number;
    minMarketCapM: number;
    minAbsChangePercent?: number;
  },
): StockSignal[] {
  return signals.filter(
    (s) =>
      s.volumeRatio >= opts.minVolumeRatio &&
      s.marketCapM >= opts.minMarketCapM &&
      (opts.minAbsChangePercent == null ||
        Math.abs(s.changePercent) >= opts.minAbsChangePercent),
  );
}

export function filterOptionsSignals(
  signals: OptionsSignal[],
  opts: {
    minPremiumDollars: number;
    minVolOiRatio: number;
  },
): OptionsSignal[] {
  return signals.filter(
    (s) =>
      s.premium >= opts.minPremiumDollars &&
      s.volOiRatio >= opts.minVolOiRatio,
  );
}

export function filterHedgeFundSignals(
  signals: HedgeFundSignal[],
  opts: {
    minValueMillion: number;
    minChangePercent?: number;
    actionsAllowed?: HedgeFundSignal["action"][];
  },
): HedgeFundSignal[] {
  return signals.filter(
    (s) =>
      s.valueMillion >= opts.minValueMillion &&
      (opts.minChangePercent == null ||
        s.changePercent == null ||
        Math.abs(s.changePercent) >= opts.minChangePercent) &&
      (opts.actionsAllowed == null || opts.actionsAllowed.includes(s.action)),
  );
}

/** Returns true if the current UTC time falls within US market hours (Mon–Fri, 13:30–20:00 UTC). */
export function isMarketHours(): boolean {
  const now = new Date();
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return false;
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return minutes >= 810 && minutes <= 1200;
}

/** Returns true if the current UTC time falls within US pre-market hours (Mon–Fri, 09:00–13:30 UTC). */
export function isPreMarket(): boolean {
  const now = new Date();
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return false;
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return minutes >= 540 && minutes < 810;
}

/** Formats a market cap number into a readable string. */
export function formatMarketCap(capDollars: number): string {
  if (capDollars >= 1e12) return `$${(capDollars / 1e12).toFixed(1)}T`;
  if (capDollars >= 1e9) return `$${(capDollars / 1e9).toFixed(1)}B`;
  if (capDollars >= 1e6) return `$${(capDollars / 1e6).toFixed(0)}M`;
  return `$${capDollars.toFixed(0)}`;
}

/** Formats a dollar premium into a readable string. */
export function formatPremium(dollars: number): string {
  if (dollars >= 1e6) return `$${(dollars / 1e6).toFixed(2)}M`;
  if (dollars >= 1e3) return `$${(dollars / 1e3).toFixed(0)}K`;
  return `$${dollars.toFixed(0)}`;
}
