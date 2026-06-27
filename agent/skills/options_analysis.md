---
description: Use when analyzing unusual options activity, evaluating whether an options signal meets alert thresholds, or deciding how to format an options alert.
---

# Options Signal Analysis

## Signal Tier Classification

### Tier 1 — Highest Conviction (always alert if thresholds met)
- **Aggressive sweep**: Multi-leg same-day purchase at the ask, split across exchanges. Vol/OI > 10x. Usually 0–14 DTE. Classic institutional footprint.
- **Large OTM print**: Single block > $1M notional, 2–8 weeks to expiry. Someone expects a large directional move.
- **Repeat accumulation**: Same strike/expiry bought on consecutive sessions by apparent same entity.

### Tier 2 — High Conviction (alert if supporting stock signal present)
- **Block trade**: Single fill > $500k, on-ask, specific strike. Institutional.
- **Put/Call skew shift**: Ratio moves dramatically in one session on heavy volume.

### Tier 3 — Watch Only (do NOT alert standalone)
- Vol/OI between 3x–10x, mixed bid/ask direction.
- Earnings-week hedges (high OI across many strikes = hedging, not directional).

## Key Rules
- **Earnings check**: If the underlying reports earnings within 7 days, label the signal "pre-earnings" and lower conviction by one tier.
- **0DTE**: Always label 0-day-to-expiry contracts explicitly. They are speculative; treat as Tier 2 at best regardless of premium.
- **Index puts**: SPY/QQQ puts in large size are usually portfolio hedges, not directional bets. Do NOT alert on these unless extremely anomalous (e.g., unusual size vs prior weeks).
- **ITM vs OTM**: Deep-ITM options mimic stock. Flag if large OTM because that implies higher leverage conviction.

## Premium Calculation Check
If the tool returns volume × midprice × 100 as premium, sanity-check: a single contract at a $2.00 mid on 1,000 contracts = $200,000 notional. That's below threshold. 5,000 contracts at $1.00 = $500,000 — at threshold.

## Alert Template

Use this EXACT format when sending an options alert:

OPTIONS ALERT — $TICKER
Type: [Call Sweep / Put Block / Large OTM Call / Unusual Put Volume / etc.]
Strike / Expiry: $XXX exp YYYY-MM-DD
Premium: [e.g. $1.2M or $750K]
Vol / OI: [volume] / [OI] ([X.X]x ratio)
Stock: $XX.XX (+/-X.X% today)
Earnings: [X days away / None within 30 days]
HF Overlap: [Yes — [Fund Name] recently added $Xm | None known]
Thesis: [One sentence — what this order suggests and why it matters]
Conviction: HIGH / MEDIUM
