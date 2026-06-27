import { defineTool } from "eve/tools";
import { z } from "zod";
import {
  filterHedgeFundSignals,
  formatMarketCap,
  type HedgeFundSignal,
} from "#lib/signal_filter.js";

// Key super-investors tracked on DataRoma (portfolio page slug → display name)
const SUPER_INVESTORS: Record<string, string> = {
  "warren-buffett": "Buffett / Berkshire",
  "bill-ackman": "Ackman / Pershing Square",
  "michael-burry": "Burry / Scion",
  "david-einhorn": "Einhorn / Greenlight",
  "chase-coleman": "Coleman / Tiger Global",
  "david-tepper": "Tepper / Appaloosa",
  "andreas-halvorsen": "Halvorsen / Viking Global",
  "dan-loeb": "Loeb / Third Point",
  "seth-klarman": "Klarman / Baupost",
  "stanley-druckenmiller": "Druckenmiller / Duquesne",
};

async function fetchDataRomaRecent(): Promise<HedgeFundSignal[]> {
  // DataRoma aggregated recent buys page (all superinvestors combined)
  const url =
    "https://www.dataroma.com/m/holdings.php?m=ALL&o=n&d=b&typ=sec";
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "text/html",
    },
  });
  if (!res.ok) return [];

  const html = await res.text();
  const signals: HedgeFundSignal[] = [];

  // DataRoma renders a table with columns: Activity | Stock | Price | % Portfolio | Shares | Value
  // Each row: <tr><td>Add 25%</td><td><a href="...">AAPL</a></td><td>185.00</td><td>5.2%</td><td>1,200,000</td><td>222M</td></tr>
  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
  const cellRegex = /<td[^>]*>([\s\S]*?)<\/td>/g;
  const tickerRegex = /sym=([A-Z.]+)/;
  const fundRegex = /m=([a-z-]+)/;

  for (const rowMatch of html.matchAll(rowRegex)) {
    const row = rowMatch[1];
    if (!row.includes("sym=")) continue;

    const cells: string[] = [];
    for (const cellMatch of row.matchAll(cellRegex)) {
      cells.push(cellMatch[1].replace(/<[^>]+>/g, "").trim());
    }
    if (cells.length < 5) continue;

    const tickerMatch = row.match(tickerRegex);
    const fundSlugMatch = row.match(fundRegex);
    if (!tickerMatch) continue;

    const ticker = tickerMatch[1];
    const fundSlug = fundSlugMatch?.[1] ?? "unknown";
    const fundName = SUPER_INVESTORS[fundSlug] ?? fundSlug;
    const activityRaw = (cells[0] ?? "").toLowerCase();

    let action: HedgeFundSignal["action"] = "add";
    let changePercent: number | undefined;
    if (activityRaw.includes("new") || activityRaw.includes("buy")) {
      action = "new";
    } else if (activityRaw.includes("sold") || activityRaw.includes("sell")) {
      action = "sold";
    } else if (activityRaw.includes("reduce")) {
      action = "reduce";
    }

    const pctMatch = activityRaw.match(/(\d+)%/);
    if (pctMatch) changePercent = parseInt(pctMatch[1]);

    // Value is typically in the 6th cell, e.g. "222M" or "1.2B"
    const valueRaw = cells[5] ?? cells[4] ?? "";
    let valueMillion = 0;
    const valMatch = valueRaw.replace(/,/g, "").match(/([\d.]+)\s*([MBK]?)/i);
    if (valMatch) {
      const num = parseFloat(valMatch[1]);
      const unit = (valMatch[2] ?? "").toUpperCase();
      if (unit === "B") valueMillion = num * 1000;
      else if (unit === "K") valueMillion = num / 1000;
      else valueMillion = num;
    }

    const sharesRaw = (cells[4] ?? "").replace(/,/g, "");
    const sharesHeld = parseInt(sharesRaw) || 0;

    signals.push({
      ticker,
      fund: fundName,
      action,
      sharesHeld,
      valueMillion,
      changePercent,
      quarterEnd: "latest",
    });
  }

  return signals;
}

async function fetchEdgarRecent13F(
  ticker?: string,
): Promise<HedgeFundSignal[]> {
  // EDGAR full-text search for recent 13F-HR filings
  const query = ticker ? `"${ticker}" "13F-HR"` : '"13F-HR"';
  const encoded = encodeURIComponent(query);
  const url = `https://efts.sec.gov/LATEST/search-index?q=${encoded}&forms=13F-HR&dateRange=custom&startdt=${recentQuarterStart()}`;

  const res = await fetch(url, {
    headers: { "User-Agent": "MarketWatch/1.0 (djanjix@gmail.com)" },
  });
  if (!res.ok) return [];

  const json = (await res.json()) as {
    hits?: { hits?: Array<{ _source?: Record<string, unknown> }> };
  };
  const hits = json.hits?.hits ?? [];

  return hits.slice(0, 20).map((hit) => {
    const src = hit._source ?? {};
    return {
      ticker: ticker ?? String(src.entity_name ?? "UNKNOWN"),
      fund: String(src.entity_name ?? "Unknown Fund"),
      action: "add" as const,
      sharesHeld: 0,
      valueMillion: 0,
      quarterEnd: String(src.period_of_report ?? "unknown"),
    };
  });
}

function recentQuarterStart(): string {
  const now = new Date();
  now.setMonth(now.getMonth() - 4);
  return now.toISOString().slice(0, 10);
}

export default defineTool({
  description:
    "Fetch recent hedge fund position data from DataRoma (super-investor 13F activity) or SEC EDGAR (13F filings). Identifies new positions, large additions, and multi-fund conviction setups.",
  inputSchema: z.object({
    source: z
      .enum(["dataroma", "edgar"])
      .default("dataroma")
      .describe("Which data source to use"),
    ticker: z
      .string()
      .toUpperCase()
      .optional()
      .describe(
        "Optional: filter by specific ticker. Omit for all recent activity.",
      ),
    minValueMillion: z
      .number()
      .default(50)
      .describe("Minimum position value in millions USD to include"),
    actionsFilter: z
      .array(z.enum(["new", "add", "reduce", "sold"]))
      .default(["new", "add"])
      .describe("Which types of fund activity to include"),
  }),
  async execute({ source, ticker, minValueMillion, actionsFilter }) {
    let signals: HedgeFundSignal[] =
      source === "dataroma"
        ? await fetchDataRomaRecent()
        : await fetchEdgarRecent13F(ticker);

    if (ticker) {
      signals = signals.filter((s) => s.ticker === ticker);
    }

    const filtered = filterHedgeFundSignals(signals, {
      minValueMillion,
      actionsAllowed: actionsFilter,
    });

    return { source, count: filtered.length, signals: filtered };
  },
  toModelOutput({ source, count, signals }) {
    if (count === 0) {
      return {
        type: "text",
        value: `[${source}] No hedge fund signals above thresholds.`,
      };
    }
    const lines = signals.map((s) => {
      const action =
        s.action === "new"
          ? "NEW POSITION"
          : s.action === "add"
            ? `ADD${s.changePercent != null ? ` +${s.changePercent}%` : ""}`
            : s.action === "reduce"
              ? "REDUCE"
              : "SOLD";
      const size =
        s.valueMillion > 0
          ? ` | ${formatMarketCap(s.valueMillion * 1e6)}`
          : "";
      return `${s.ticker} — ${s.fund} [${action}]${size} (as of ${s.quarterEnd})`;
    });
    return {
      type: "text",
      value: `[${source}] HF signals — ${count} results:\n${lines.join("\n")}`,
    };
  },
});
