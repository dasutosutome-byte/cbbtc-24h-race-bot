# cbbtc-24h-race-bot

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/dasutosutome-byte/cbbtc-24h-race-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/dasutosutome-byte/cbbtc-24h-race-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A slow-momentum swing bot for cbBTC/USDC on 1-minute bars. On a 24-hour window the price mostly drifts sideways with a few multi-hour trends, and every round trip costs about 26 bps, so trading often bleeds to death and buying dips usually catches a falling knife. This bot trades rarely: it buys (full size, long only) when the close is up at least 1% over the last two hours and still rising over the last half hour, then rides the move behind a 1.2% trailing stop, with a 1% hard stop and an exit when two-hour momentum turns negative. With no trend it sits in cash. On the dev window it made +18.76 USDC on 2 trades with a 1.08% maximum drawdown.

## Run it

```sh
node cli/makefun.mjs grade-local --kit . --bot ~/workspace/makefun/entries/btc-race-24h-20261130-0200 --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=xwfcdprt&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
