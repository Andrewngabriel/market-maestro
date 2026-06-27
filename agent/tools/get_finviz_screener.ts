import { defineTool } from "eve/tools";
import { z } from "zod";

const PRESETS: Record<
  string,
  { filters: string; description: string; sort: string }
> = {
  gap_up_high_volume: {
    filters: "cap_smallover,geo_usa,sh_avgvol_o300,sh_relvol_o2,ta_gap_u3",
    sort: "-relativevolume",
    description: "Gap up >3% with relative volume >2x",
  },
  breakout_52w: {
    filters: "cap_smallover,geo_usa,sh_avgvol_o300,ta_highlow52w_nh",
    sort: "-relativevolume",
    description: "Near 52-week high with volume confirmation",
  },
  high_rvol: {
    filters: "cap_smallover,geo_usa,sh_avgvol_o300,sh_relvol_o3",
    sort: "-relativevolume",
    description: "Relative volume >3x average (any direction)",
  },
  unusual_volume_dip: {
    filters:
      "cap_smallover,geo_usa,sh_avgvol_o300,sh_relvol_o2,ta_change_d3",
    sort: "-relativevolume",
    description: "Down >3% with volume spike — potential reversal setup",
  },
};

export default defineTool({
  description:
    "Screen stocks using Finviz for technical setups: gap-ups, 52-week breakouts, high relative volume, or volume-spike dips. Returns tickers with key metrics. Use at the start of every scan.",
  inputSchema: z.object({
    preset: z
      .enum(["gap_up_high_volume", "breakout_52w", "high_rvol", "unusual_volume_dip"])
      .default("high_rvol")
      .describe("Which screening criteria to apply"),
    maxResults: z.number().default(15).describe("Max tickers to return"),
  }),
  async execute({ preset, maxResults }) {
    const { filters, sort, description } = PRESETS[preset];
    const url = `https://finviz.com/screener.ashx?v=152&f=${filters}&o=${sort}&ft=4`;

    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!res.ok) {
      throw new Error(`Finviz screener failed: ${res.status}`);
    }

    const text = await res.text();

    // Finviz v=152 returns an HTML page with a table; extract ticker rows.
    // Each row has: No. | Ticker | Company | Sector | Industry | Country | MarketCap | P/E | Price | Change | Volume
    const rows: Array<{
      ticker: string;
      company: string;
      sector: string;
      change: string;
      volume: string;
    }> = [];

    // Match table rows containing stock data (rows with a ticker link pattern)
    const rowRegex =
      /<tr[^>]*>.*?<a[^>]+screener\.ashx[^>]+>([A-Z]+)<\/a>.*?<\/tr>/gs;
    const matches = text.matchAll(rowRegex);
    for (const match of matches) {
      if (rows.length >= maxResults) break;
      // Extract cells by td pattern
      const cells = match[0].match(/<td[^>]*>(.*?)<\/td>/gs) ?? [];
      const getText = (cell: string) =>
        cell.replace(/<[^>]+>/g, "").trim();
      if (cells.length >= 11) {
        rows.push({
          ticker: getText(cells[1] ?? ""),
          company: getText(cells[2] ?? ""),
          sector: getText(cells[3] ?? ""),
          change: getText(cells[9] ?? ""),
          volume: getText(cells[10] ?? ""),
        });
      }
    }

    return { preset, description, count: rows.length, results: rows };
  },
  toModelOutput({ preset, description, count, results }) {
    if (count === 0) {
      return {
        type: "text",
        value: `Finviz [${preset}]: No results (${description}).`,
      };
    }
    const lines = results.map(
      (r) => `${r.ticker} (${r.company}) | ${r.sector} | ${r.change} | Vol ${r.volume}`,
    );
    return {
      type: "text",
      value: `Finviz [${preset}] — ${description}\n${count} results:\n${lines.join("\n")}`,
    };
  },
});
