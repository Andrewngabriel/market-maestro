import { defineSchedule } from "eve/schedules";
import telegram from "../channels/telegram.js";

export default defineSchedule({
  cron: "0 12 * * 1-5", // 8:00 AM ET (UTC-4 EDT) — adjust to "0 13 * * 1-5" in EST winter
  async run({ receive, waitUntil, appAuth }) {
    waitUntil(
      receive(telegram, {
        message: `PRE-MARKET SCAN

Run a pre-market analysis now. Use these tools in this order:

1. Call get_finviz_screener with preset="gap_up_high_volume" — find pre-market gap candidates
2. Call get_market_movers with type="gainers" and minVolumeRatio=1.5 — overnight movers
3. Call get_unusual_options with minPremiumK=250 and minVolOiRatio=2 — early options activity
4. For any ticker appearing in 2 or more data sources above, call get_quote to get full quote data
5. Call get_hedge_fund_positions with source="dataroma" and minValueMillion=50 — check recent HF interest in any overlapping names

Apply the signal thresholds from your instructions strictly. Only alert on HIGH conviction setups where multiple signals converge.

Format: send one consolidated Telegram message covering all qualifying signals. If zero signals qualify, do not send any message and stop.`,
        target: { chatId: process.env.TELEGRAM_CHAT_ID! },
        auth: appAuth,
      }),
    );
  },
});
