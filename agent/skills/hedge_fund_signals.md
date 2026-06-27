---
description: Use when analyzing 13F filings, DataRoma data, or evaluating hedge fund positioning signals to decide whether they meet alert thresholds.
---

# Hedge Fund Signal Analysis

## Tracked Super-Investors (highest historical alpha)

| Fund | Manager | Style |
|------|---------|-------|
| Berkshire Hathaway | Warren Buffett | Long-term value, concentrated |
| Pershing Square | Bill Ackman | Activist, concentrated |
| Scion Asset Mgmt | Michael Burry | Deep value, contrarian |
| Greenlight Capital | David Einhorn | Value + short book |
| Tiger Global | Chase Coleman | Tech growth |
| Appaloosa Mgmt | David Tepper | Macro + equities |
| Viking Global | Andreas Halvorsen | Multi-strategy |
| Third Point | Dan Loeb | Event-driven activist |
| Baupost Group | Seth Klarman | Deep value, distressed |
| Duquesne | Stan Druckenmiller | Macro, high conviction |

## Signal Strength Ranking

### Highest conviction
- **New position** from a Tier-1 fund > $50M notional → always alert
- **Same ticker bought by 3+ tracked funds** in same quarter → always alert
- **Position increased > 50%** by a concentrated fund (Ackman, Burry, Buffett) → alert

### High conviction
- New position $20M–$50M from a tracked fund
- Position increased 20%–50% and now represents > 3% of fund portfolio

### Watch only (do NOT alert standalone)
- ETF positions (SPY, QQQ, sector ETFs) — index rebalancing noise
- Very small adds < 5% change in shares held
- Index-adjacent names added in round lots across many tickers (rebalancing)

## Filing Lag — Critical Context

13F filings are due 45 days after each quarter end:
- Q1 (Jan–Mar) → filed by ~May 15
- Q2 (Apr–Jun) → filed by ~Aug 14
- Q3 (Jul–Sep) → filed by ~Nov 14
- Q4 (Oct–Dec) → filed by ~Feb 14

**Always note the lag in your alert.** A position filed in May reflects a buy from January–March. If the stock has moved > 30% since the quarter end, reduce conviction and flag it.

## Multi-Fund Overlap
When multiple tracked funds hold or are adding the same ticker, this is the single most powerful signal. Mention it explicitly in alerts. Example: "NVDA held by Tiger Global, Viking Global, AND Duquesne as of Q1."

## Alert Template

Use this EXACT format for a hedge fund alert:

HF POSITION ALERT — $TICKER
Fund: [Fund Name / Manager]
Action: [New Position / Added +XX% / Reduced -XX%]
Size: $XX.XM ([X.X]% of fund portfolio)
As of: Q[X] [Year] (filed [Month])
Stock then: ~$XX.XX | Stock now: $XX.XX ([+/-X]% since filing)
Other tracked funds: [Names if any / None]
Thesis: [Why this fund likely has conviction — one sentence based on their known style]
Conviction: HIGH / MEDIUM
