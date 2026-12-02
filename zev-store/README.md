# ZEV Store (arcade games)

One shop shared by Perci Shorti **Bubble Blast**, **Solitaire** and **Blackjack** (`zev-store.js`).

- **One Zev Coin balance** for every Perci Shorti game, laser tag included: same quiet Supabase sign-in (`ps_auth`)
  and the same `zev_wallets` row.
- **Pay with Zev Coins** (`zev_spend`, price checked on the server) or **money** through the live Stripe checkout
  (`zev-pay` edge function: card, Apple Pay, Google Pay, Cash App, PayPal, Link). Coin packs: 500 / 2,800 / 6,000 /
  13,500 for $0.99 / $4.99 / $9.99 / $19.99.
- Server setup: `perci-game/payments/payments.sql`, then `perci-game/payments/store-games.sql`
  (see `perci-game/payments/PAYMENTS_SETUP.md`).

| Game | Item | Coins | $ | Type |
|---|---|---|---|---|
| Bubble Blast | LASER SIGHT: long aim line with every wall bounce | 1,500 | 2.99 | forever |
| Bubble Blast | FAST CHARGE: LET'S GOOO! after 12 pops, not 20 | 1,200 | 2.49 | forever |
| Bubble Blast | A+ BOMBS x5 (tap **A+** in a game) | 400 | 0.99 | used up |
| Bubble Blast | GOLD STARS x3 (tap **★** in a game) | 600 | 1.49 | used up |
| Solitaire | DOUBLE POINTS: cards put up score 20 | 1,500 | 2.99 | forever |
| Solitaire | FREE RECYCLE: flipping the deck costs no points | 800 | 1.99 | forever |
| Solitaire | X-RAY x5 (tap **X-RAY** in a game, 5 s look) | 400 | 0.99 | used up |
| Blackjack | 500K / 3M / 7M / 20M table chips | 500 / 2,800 / 6,000 / 13,500 | 0.99 / 4.99 / 9.99 / 19.99 | used up |

Blackjack chips stay at the table and never turn back into Zev Coins, so table wins can't be used to buy other items.

## Using it in a game
```html
<script src="../zev-store/zev-store.js?v=1"></script>
```
```js
ZevStore.init({ game: 'bubble', title: 'BUBBLE BLAST STORE', items: [...], onChange() {}, onGrant(id, qty) {} });
ZevStore.open(); ZevStore.has('bb_sight'); ZevStore.count('bb_bomb'); ZevStore.use('bb_bomb');
```
To add an item: add a row to `zev_items` (with `game` and `consumable`) in `store-games.sql`, run it, and add the same
id to the game's `items` list. Bump `?v=` on the script tag when this file changes.

## Account sign-in
Each store has an account bar ("Playing as guest · SIGN IN" / "Signed in as … · ACCOUNT"), and each game's menu has an **ACCOUNT / SIGN IN** button that calls `ZevStore.account()`.
- LOG IN / SIGN UP use email and password with the same Supabase account as `perci-game/account.html`, stored in the shared `ps_auth` key, so one sign-in covers every Perci game.
- When a guest signs up, their quiet guest account is upgraded, so coins they bought as a guest stay theirs. Confirmation and password-reset emails link back to `perci-game/account.html`.
- `ZevStore.email` returns the signed-in email, or '' for a guest.
