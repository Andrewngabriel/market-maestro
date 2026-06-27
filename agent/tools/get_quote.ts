import { defineTool } from "eve/tools";
import { z } from "zod";
import { formatMarketCap } from "#lib/signal_filter.js";

const YAHOO_FIELDS = [
  "symbol",
  "shortName",
  "regularMarketPrice",
  "regularMarketChangePercent",
  "regularMarketVolume",
  "averageDailyVolume3Month",
  "fiftyTwoWeekHigh",
  "fiftyTwoWeekLow",
  "marketCap",
  "trailingPE",
  "regularMarketPreviousClose",
].join(",");

export default defineTool({
  description:
    "Get a real-time quote for up to 10 stock tickers from Yahoo Finance. Returns price, % change, volume, 20-day average volume, 52-week range, market cap, and P/E. Use to enrich any signal before alerting.",
  inputSchema: z.object({
    symbols: z
      .array(z.string().toUpperCase())
      .min(1)
      .max(10)
      .describe("Ticker symbols, e.g. ['NVDA', 'AAPL']"),
  }),
  async execute({ symbols }) {
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbols.join(",")}&fields=${YAHOO_FIELDS}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) {
      throw new Error(`Yahoo Finance quote failed: ${res.status}`);
    }
    const json = (await res.json()) as {
      quoteResponse?: { result?: unknown[] };
    };
    const results = json.quoteResponse?.result ?? [];

    return (results as Record<string, unknown>[]).map((q) => {
      const avgVol = Number(q.averageDailyVolume3Month) || 1;
      const vol = Number(q.regularMarketVolume) || 0;
      return {
        ticker: String(q.symbol),
        name: String(q.shortName ?? ""),
        price: Number(q.regularMarketPrice ?? 0),
        changePercent: Number(q.regularMarketChangePercent ?? 0),
        volume: vol,
        avgVolume: avgVol,
        volumeRatio: Math.round((vol / avgVol) * 10) / 10,
        high52w: Number(q.fiftyTwoWeekHigh ?? 0),
        low52w: Number(q.fiftyTwoWeekLow ?? 0),
        marketCapFormatted: formatMarketCap(Number(q.marketCap ?? 0)),
        marketCapRaw: Number(q.marketCap ?? 0),
        pe: q.trailingPE != null ? Number(q.trailingPE) : null,
        prevClose: Number(q.regularMarketPreviousClose ?? 0),
      };
    });
  },
  toModelOutput(output) {
    const lines = output.map(
      (q) =>
        `${q.ticker} (${q.name}): $${q.price.toFixed(2)} ${q.changePercent >= 0 ? "+" : ""}${q.changePercent.toFixed(2)}% | Vol ${(q.volume / 1e6).toFixed(1)}M (${q.volumeRatio}x avg) | 52w ${q.low52w}–${q.high52w} | Cap ${q.marketCapFormatted}${q.pe ? ` | P/E ${q.pe.toFixed(1)}` : ""}`,
    );
    return { type: "text", value: lines.join("\n") };
  },
});
