import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  filterStockSignals,
  formatMarketCap,
  type StockSignal,
} from "#lib/signal_filter.js";

const SCRID_MAP = {
  gainers: "day_gainers",
  losers: "day_losers",
  most_active: "most_actives",
} as const;

const FIELDS = [
  "symbol",
  "shortName",
  "regularMarketPrice",
  "regularMarketChangePercent",
  "regularMarketVolume",
  "averageDailyVolume3Month",
  "marketCap",
].join(",");

export default defineTool({
  description:
    "Fetch the top market movers (gainers, losers, or most active) from Yahoo Finance. Pre-filters by volume ratio and market cap so only institutional-grade moves reach the model.",
  inputSchema: z.object({
    type: z
      .enum(["gainers", "losers", "most_active"])
      .default("most_active")
      .describe("Which screener preset to use"),
    minVolumeRatio: z
      .number()
      .default(2.0)
      .describe("Minimum volume / 20-day avg volume"),
    minMarketCapM: z
      .number()
      .default(500)
      .describe("Minimum market cap in millions USD"),
    count: z.number().default(25).describe("Number of results to fetch"),
  }),
  async execute({ type, minVolumeRatio, minMarketCapM, count }) {
    const scrId = SCRID_MAP[type];
    const url = `https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?scrIds=${scrId}&count=${count}&fields=${FIELDS}`;

    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) {
      throw new Error(`Yahoo Finance screener failed: ${res.status}`);
    }

    const json = (await res.json()) as {
      finance?: { result?: Array<{ quotes?: unknown[] }> };
    };
    const quotes = json.finance?.result?.[0]?.quotes ?? [];

    const signals: StockSignal[] = (quotes as Record<string, unknown>[]).map((q) => {
      const avgVol = Number(q.averageDailyVolume3Month) || 1;
      const vol = Number(q.regularMarketVolume) || 0;
      return {
        ticker: String(q.symbol),
        changePercent: Number(q.regularMarketChangePercent ?? 0),
        volumeRatio: Math.round((vol / avgVol) * 10) / 10,
        price: Number(q.regularMarketPrice ?? 0),
        marketCapM: Number(q.marketCap ?? 0) / 1e6,
        volume: vol,
        avgVolume: avgVol,
      };
    });

    const filtered = filterStockSignals(signals, {
      minVolumeRatio,
      minMarketCapM,
    });

    return { type, count: filtered.length, signals: filtered };
  },
  toModelOutput({ type, count, signals }) {
    if (count === 0) {
      return {
        type: "text",
        value: `No ${type} signals above thresholds.`,
      };
    }
    const lines = signals.map(
      (s) =>
        `${s.ticker}: ${s.changePercent >= 0 ? "+" : ""}${s.changePercent.toFixed(2)}% | Vol ${(s.volume / 1e6).toFixed(1)}M (${s.volumeRatio}x avg) | Cap ${formatMarketCap(s.marketCapM * 1e6)}`,
    );
    return { type: "text", value: `[${type}] ${count} signals:\n${lines.join("\n")}` };
  },
});
