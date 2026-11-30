// cbbtc-24h-race-bot: a slow-momentum swing bot for cbBTC/USDC on 1-minute bars.
//
// Idea, in one paragraph: on a 24-hour window of one-minute bars the price of
// cbBTC mostly drifts sideways with a few multi-hour trends, and every round
// trip costs about 26 bps in fee, slippage and pool impact, so trading often
// bleeds to death and catching a dip usually catches a falling knife. This bot
// therefore trades rarely and only rides a trend that has already proved
// itself: it buys when the close is up solidly over the last two hours and
// still rising over the last half hour, then lets the position run behind a
// trailing stop and gets out on a hard stop or when the two-hour momentum
// turns negative. When there is no trend it sits in cash. Long only, full
// size, one position at a time, deterministic (float64 arithmetic on bar
// closes only, no clock, no randomness, no network).
//
// Protocol: agent-fun/bars-replay/v1, spoken through the kit's SDK shim in
// vendor/makefun-bars.ts. Orders decided on the batch of the bar closing at
// minute t fill at the next bar's open.

import { runBars, type BarsState, type BuyInput, type OrderInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

/** Lookback for the trend signal: 120 one-minute bars (two hours). */
const TREND_BARS = 120;
/** Confirmation lookback: the trend must still be rising over this window. */
const CONFIRM_BARS = 30;
/** Enter when the close is up at least this much over TREND_BARS (fraction). */
const ENTRY_TREND = 0.01;
/** Enter only if the close is also up over CONFIRM_BARS (fraction, 0 = flat). */
const ENTRY_CONFIRM = 0.0;
/** Exit when the close has fallen this far below the best close since entry. */
const TRAIL = 0.012;
/** Exit when the position is worth this fraction less than its cost. */
const HARD_STOP = -0.01;
/** Exit when the two-hour return turns this negative (momentum gone). */
const REVERSAL = -0.002;
/** Stop entering new positions this many bars before the window ends: a
 *  trade opened in the last hour has no room to develop and only pays fees. */
const NO_ENTRY_TAIL_BARS = 60;
/** Never let a buy or sell be refused for moving too far past the close. */
const MAX_SLIPPAGE_BPS = 100;

/** Closes seen so far, oldest first; only the last TREND_BARS + 1 are kept
 *  (one extra, so the close TREND_BARS ago is still in the window). */
const closes: number[] = [];
/** Best close seen while the current position has been open. */
let bestSinceEntry = 0;
/** Bars seen (batches answered) in this run. */
let barsSeen = 0;

/** Return of the latest close against the close `n` bars ago, or null. */
function lookbackReturn(n: number): number | null {
  if (closes.length <= n) return null;
  const now = closes[closes.length - 1];
  const then = closes[closes.length - 1 - n];
  if (then <= 0) return null;
  return now / then - 1;
}

await runBars({
  onBatch(state: BarsState): OrderInput[] {
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return [];
    barsSeen += 1;

    // The close is quoted at the symbol's price scale; the scale cancels in
    // every ratio below, so the raw integer value is fine to work with.
    const close = Number(bar.c);
    closes.push(close);
    if (closes.length > TREND_BARS + 1) closes.shift();

    if (state.warmingUp) return [];

    const held = state.positions.get(SYMBOL);
    const qty = held === undefined ? 0n : held.qty;

    if (qty > 0n) {
      if (bestSinceEntry === 0) bestSinceEntry = close;
      if (close > bestSinceEntry) bestSinceEntry = close;

      const value = state.value(SYMBOL, qty);
      const cost = held!.cost;
      const pnl = cost > 0n ? Number(value - cost) / Number(cost) : 0;
      const trailDrawdown = bestSinceEntry > 0 ? (bestSinceEntry - close) / bestSinceEntry : 0;
      const trend = lookbackReturn(TREND_BARS);

      const stopHit = pnl <= HARD_STOP;
      const trailHit = trailDrawdown >= TRAIL;
      const reversalHit = trend !== null && trend <= REVERSAL;
      if (stopHit || trailHit || reversalHit) {
        bestSinceEntry = 0;
        const sell: SellInput = {
          side: 'sell',
          symbol: SYMBOL,
          qty,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        };
        return [sell];
      }
      return [];
    }

    // Flat: look for a proven trend to ride.
    bestSinceEntry = 0;
    if (closes.length <= TREND_BARS) return [];
    if (barsSeen > 1440 - NO_ENTRY_TAIL_BARS) return [];
    if (state.cash <= 0n) return [];

    const trend = lookbackReturn(TREND_BARS);
    const confirm = lookbackReturn(CONFIRM_BARS);
    if (trend === null || confirm === null) return [];
    if (trend < ENTRY_TREND || confirm < ENTRY_CONFIRM) return [];

    const buy: BuyInput = {
      side: 'buy',
      symbol: SYMBOL,
      notional_quote_units: state.cash,
      max_slippage_bps: MAX_SLIPPAGE_BPS,
    };
    return [buy];
  },
});
