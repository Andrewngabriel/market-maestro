import { defineSchedule } from "eve/schedules";
import telegram from "../channels/telegram.js";

export default defineSchedule({
  cron: "30 20 * * 1-5", // 4:30 PM ET (UTC-4 EDT)
  async run({ receive, waitUntil, appAuth }) {
    const today = new Date().toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "America/New_York",
    });

    waitUntil(
      receive(telegram, {
        message: `POST-MARKET DIGEST for ${today}

Compile the end-of-day market digest. Use these tools:

1. Call get_market_movers with type="gainers" and minVolumeRatio=1.0 — top performers today
2. Call get_market_movers with type="losers" and minVolumeRatio=1.0 — biggest losers
3. Call get_unusual_options with minPremiumK=1000 and minVolOiRatio=2 — day's largest options prints
4. Call get_hedge_fund_positions with source="dataroma" and minValueMillion=30 — recent super-investor activity
5. Call get_hedge_fund_positions with source="edgar" and minValueMillion=50 — any new 13F filings

Load the hedge_fund_signals skill before analyzing the 13F data.

Then compose a single Telegram digest using EXACTLY this structure:

MARKET DIGEST — [today's date]

TOP MOVERS
[3–5 notable tickers with % move and one-line context on why it moved]

OPTIONS FLOW HIGHLIGHTS
[Top 2–3 unusual options prints of the day. If nothing notable: "Quiet session."]

HF ACTIVITY
[Any new 13F/DataRoma signals above threshold. If none: "No new filings today."]

TOMORROW'S WATCHLIST
[3–5 tickers worth watching at tomorrow's open, with one-line reason each. Include earnings plays, continuation setups, and any HF-backed names with upcoming catalysts.]

IMPORTANT: Always send this digest even if it was a quiet market day. This is the one mandatory message — unlike intraday scans, do not skip it.`,
        target: { chatId: process.env.TELEGRAM_CHAT_ID! },
        auth: appAuth,
      }),
    );
  },
});
