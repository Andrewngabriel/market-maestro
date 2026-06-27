import { defineSchedule } from "eve/schedules";
import telegram from "../channels/telegram.js";

export default defineSchedule({
  cron: "0,30 13-19 * * 1-5", // every 30 min from 1pm–7:30pm UTC (covers 9am–3:30pm ET EDT)
  async run({ receive, waitUntil, appAuth }) {
    const now = new Date();
    const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();

    // Guard: only run during market hours 13:30–19:30 UTC (9:30am–3:30pm ET EDT)
    if (utcMinutes < 810 || utcMinutes > 1170) return;

    waitUntil(
      receive(telegram, {
        message: `INTRADAY SCAN

Run a live market scan right now. Use these tools:

1. Call get_market_movers with type="most_active" and minVolumeRatio=2.5
2. Call get_unusual_options with minPremiumK=500 and type="both"
3. Call get_finviz_screener with preset="high_rvol"

For any ticker that appears in results from 2 or more of those tools:
4. Call get_quote to get the full live quote
5. If the ticker showed up in options AND stock data, load the options_analysis skill to evaluate signal quality

Apply ALL signal thresholds from your instructions. Be aggressive about filtering:
- Only alert on HIGH conviction (2+ converging signals, premium >$500k, vol ratio >2.5x)
- MEDIUM conviction signals: bundle 2–3 together in a single brief watchlist note
- If nothing qualifies: do NOT send any message

When you send an alert, use the exact format from your instructions (STOCK ALERT or OPTIONS ALERT header).`,
        target: { chatId: process.env.TELEGRAM_CHAT_ID! },
        auth: appAuth,
      }),
    );
  },
});
