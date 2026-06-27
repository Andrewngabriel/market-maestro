import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  filterOptionsSignals,
  formatPremium,
  type OptionsSignal,
} from "#lib/signal_filter.js";

// High-liquidity options tickers — the most actively traded names where
// unusual activity is most meaningful. Agent can override via `tickers` input.
const DEFAULT_WATCHLIST = [
  "SPY", "QQQ", "AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "META", "GOOGL",
  "AMD", "PLTR", "MSTR", "COIN", "SOFI", "BAC", "JPM", "GS", "XOM", "NFLX",
  "UBER", "ROKU", "BABA", "NIO", "GME", "HOOD",
];

interface YahooOptionContract {
  contractSymbol: string;
  strike: number;
  lastPrice: number;
  bid: number;
  ask: number;
  volume?: number;
  openInterest?: number;
  impliedVolatility?: number;
  inTheMoney: boolean;
  expiration: number;
}

async function fetchOptionsChain(ticker: string): Promise<OptionsSignal[]> {
  const url = `https://query2.finance.yahoo.com/v7/finance/options/${ticker}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) return [];

  const json = (await res.json()) as {
    optionChain?: {
      result?: Array<{
        underlyingSymbol?: string;
        options?: Array<{
          calls?: YahooOptionContract[];
          puts?: YahooOptionContract[];
        }>;
        quote?: { regularMarketPrice?: number };
      }>;
    };
  };

  const result = json.optionChain?.result?.[0];
  if (!result) return [];

  const underlyingPrice = result.quote?.regularMarketPrice ?? 0;
  const options = result.options?.[0];
  if (!options) return [];

  const signals: OptionsSignal[] = [];

  const process = (contracts: YahooOptionContract[], type: "call" | "put") => {
    for (const c of contracts) {
      const vol = c.volume ?? 0;
      const oi = c.openInterest ?? 0;
      if (vol === 0) continue;

      const midPrice = (c.bid + c.ask) / 2 || c.lastPrice;
      const contractsCount = vol;
      const premium = midPrice * contractsCount * 100;
      const volOiRatio = oi > 0 ? vol / oi : vol;

      const expiryDate = new Date(c.expiration * 1000);
      const expiry = expiryDate.toISOString().slice(0, 10);

      signals.push({
        ticker,
        type,
        strike: c.strike,
        expiry,
        volume: vol,
        openInterest: oi,
        volOiRatio: Math.round(volOiRatio * 10) / 10,
        premium,
        impliedVolatility: c.impliedVolatility
          ? Math.round(c.impliedVolatility * 1000) / 10
          : undefined,
        inTheMoney: c.inTheMoney,
      });
    }
  };

  process(options.calls ?? [], "call");
  process(options.puts ?? [], "put");

  return signals;
}

export default defineTool({
  description:
    "Scan options chains for unusual activity: high volume vs open interest ratios and large notional premiums. Checks a default watchlist of 25 liquid names (or custom tickers). Identifies institutional sweeps and large block trades.",
  inputSchema: z.object({
    tickers: z
      .array(z.string().toUpperCase())
      .optional()
      .describe(
        "Optional list of tickers to check. Defaults to the 25-name liquid watchlist.",
      ),
    minPremiumK: z
      .number()
      .default(500)
      .describe("Minimum notional premium in thousands USD"),
    minVolOiRatio: z
      .number()
      .default(3)
      .describe("Minimum volume / open interest ratio"),
    type: z
      .enum(["calls", "puts", "both"])
      .default("both")
      .describe("Which contract types to screen"),
    maxResultsPerTicker: z
      .number()
      .default(3)
      .describe("Max unusual contracts to surface per ticker"),
  }),
  async execute({ tickers, minPremiumK, minVolOiRatio, type, maxResultsPerTicker }) {
    const symbols = tickers ?? DEFAULT_WATCHLIST;

    // Parallel fetch all options chains
    const chains = await Promise.all(
      symbols.map((t) => fetchOptionsChain(t).catch(() => [] as OptionsSignal[])),
    );

    let all = chains.flat();

    // Filter by type
    if (type !== "both") {
      all = all.filter((s) => s.type === type.slice(0, -1));
    }

    const filtered = filterOptionsSignals(all, {
      minPremiumDollars: minPremiumK * 1000,
      minVolOiRatio,
    });

    // Sort by premium descending, cap per ticker
    const byTicker: Record<string, OptionsSignal[]> = {};
    for (const s of filtered) {
      byTicker[s.ticker] ??= [];
      byTicker[s.ticker].push(s);
    }
    const results: OptionsSignal[] = [];
    for (const ticker of Object.keys(byTicker)) {
      byTicker[ticker]
        .sort((a, b) => b.premium - a.premium)
        .slice(0, maxResultsPerTicker)
        .forEach((s) => results.push(s));
    }
    results.sort((a, b) => b.premium - a.premium);

    return { count: results.length, signals: results };
  },
  toModelOutput({ count, signals }) {
    if (count === 0) {
      return { type: "text", value: "No unusual options activity above thresholds." };
    }
    const lines = signals.map((s) => {
      const typeLabel = s.type === "call" ? "CALL" : "PUT";
      const itm = s.inTheMoney ? " [ITM]" : " [OTM]";
      const iv = s.impliedVolatility != null ? ` IV ${s.impliedVolatility}%` : "";
      return `${s.ticker} ${typeLabel}${itm} $${s.strike} exp ${s.expiry} | Vol ${s.volume.toLocaleString()} / OI ${s.openInterest.toLocaleString()} (${s.volOiRatio}x) | Premium ${formatPremium(s.premium)}${iv}`;
    });
    return {
      type: "text",
      value: `Unusual options — ${count} signals:\n${lines.join("\n")}`,
    };
  },
});
