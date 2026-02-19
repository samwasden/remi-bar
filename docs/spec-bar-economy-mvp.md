# Bar Economy + Vitals MVP Spec

## Scope
- Add a simple 3D bar area to the back of the room (opposite player spawn).
- Add a bartender NPC and a draft station.
- Allow players to buy consumables from the bar.
- Add bottom-left HUD with 4-segment vitals bars.
- Add server-authoritative currency + vitals decay.
- Award cash for match wins.

## Out of Scope (for this batch)
- Persistent progression across app restarts.
- Accounts/inventory history.
- Gameplay stat modifiers tied to vitals (we only expose bars now).
- Complex bartender animation/voice.

## Gameplay + Economy Rules
- Starting cash: `$10.00`.
- Match win reward: `$10.00` to the winner.
- All vitals are integer segments in `[0..4]`.
- Bars decay by 1 segment per interval if above 0:
  - Beer: every `5 min` (`300000 ms`)
  - Nicotine: every `10 min` (`600000 ms`)
  - Water: every `2 min` (`120000 ms`)
  - Caffeine: every `3 min` (`180000 ms`)

## Consumables (initial tuning)
- `fat_tire_beer`: `$3.00`, `beer +1`
- `water`: `$1.00`, `water +1`
- `coffee`: `$2.00`, `caffeine +1`
- `red_bull`: `$4.00`, `caffeine +2`
- `cigarettes`: `$4.00`, `nicotine +1`
- `zyn`: `$5.00`, `nicotine +2`
- All bar gains clamp at 4 segments.

## Authoritative Data Model
- Keep this server-authoritative per connected player/session.
- Store money in cents (`cashCents`) to avoid float errors.
- Proposed player economy state:
  - `cashCents: number`
  - `vitals: { beer: 0..4, caffeine: 0..4, nicotine: 0..4, water: 0..4 }`
  - `nextDecayAtMs: { beer: number, caffeine: number, nicotine: number, water: number }`
- Initial vitals: all 4 segments.
- On every server tick, process decay via `while (nowMs >= nextDecayAtMs[key])` loops, decrementing segment and advancing next decay timestamp by interval.

## Network Contract Changes
- Add client message:
  - `bar_purchase`: `{ itemId }`
- Add server message:
  - `player_vitals`: `{ cashCents, vitals }`
- Optional ack (recommended for clear UX):
  - `bar_purchase_result`: `{ ok, itemId, reason?, cashCents, vitals }`
- Keep `room_state` and `snapshot` focused on room/match state; do not overload them with economy fields.

## Server Runtime Behavior
- Initialize economy state on session creation.
- Broadcast `player_vitals`:
  - after `hello_ack`
  - after successful purchase
  - after any decay tick that changes a value
  - after win reward is applied
- Purchase validation:
  - item exists
  - session is connected
  - sufficient funds
- On invalid purchase: return error (`insufficient_funds` / `unknown_item`) and no state mutation.
- Add a small dedicated purchase rate limit bucket to prevent spam.

## Win Reward Integration
- On foosball `match_finished`, determine winner from score.
- Map winning team to player ID in room seat order.
- Add `+1000` cents to winner economy state.
- Push fresh `player_vitals` to the winner immediately.

## 3D Bar Environment Requirements
- Place bar counter on back wall (negative Z side), clearly away from spawn.
- Add simple draft station geometry (tap tower + handles).
- Add simple shelf/backbar meshes representing purchasable items.
- Bartender model:
  - same base body as player capsule style
  - mustache mesh (dark box/cylinder pair)
  - static idle stance behind bar
- Lighting:
  - warm, moderate intensity matching bar ambiance
  - no harsh spotlight contrast with existing foosball/table area

## Interaction UX
- Add a “near bar” interaction zone similar to foosball proximity logic.
- While near bar, show purchase panel with item name + price + key/button hint.
- Trigger purchase via UI buttons first (keyboard hotkeys optional follow-up).
- Show transient feedback:
  - success (item purchased)
  - failure (not enough cash)
- Keep foosball controls unchanged when not in match camera.

## HUD Requirements (bottom-left)
- Fixed screen-space panel.
- Show current cash (`$x.xx`).
- Four labeled segmented bars:
  - Beer
  - Caffeine
  - Nicotine
  - Water
- Each bar has exactly 4 blocks; filled count equals server segments.
- Color-coded but muted to fit scene style.

## Task Plan

### T031 - Shared Economy Constants + Types
- Add item catalog, prices, vitals enums, decay intervals to shared package.
- Acceptance:
  - single source of truth for prices/effects/intervals.

### T032 - Protocol Messages + Validation
- Extend `packages/protocol` with `bar_purchase`, `player_vitals`, and optional `bar_purchase_result`.
- Update protocol tests.
- Acceptance:
  - parse/validate happy-path and invalid payloads.

### T033 - Server Player Economy State
- Extend session/player server state with `cashCents`, vitals, and decay timers.
- Implement decay processing in server loop.
- Acceptance:
  - segments drop exactly on interval boundaries.

### T034 - Purchase Command Handler
- Add server handling for `bar_purchase`.
- Apply cost deduction and clamped bar effects.
- Emit `player_vitals` (and purchase result message if implemented).
- Acceptance:
  - insufficient funds rejected.
  - successful buys mutate only intended bars.

### T035 - Match Win Reward Wiring
- Hook reward logic into existing `match_finished` flow.
- Credit winner + send updated vitals.
- Acceptance:
  - winner cash increments by `$10.00` exactly once.

### T036 - Web Socket Client Integration
- Extend `useGameSocket` state for `player_vitals` and purchase result feedback.
- Add `sendBarPurchase(itemId)` API.
- Acceptance:
  - client reflects server vitals updates without refresh.

### T037 - 3D Back Bar + Draft Station
- Add back-wall bar geometry and colliders in `BarWorld`.
- Add draft station + item display props.
- Acceptance:
  - bar is clearly opposite spawn and visually integrated.

### T038 - Bartender NPC
- Add bartender mesh variant with mustache.
- Place behind counter with ambient lighting.
- Acceptance:
  - bartender is visible from approach path.

### T039 - Bar Interaction Zone + Purchase Panel
- Add proximity detection and contextual purchase panel.
- Wire buttons to `sendBarPurchase`.
- Acceptance:
  - panel appears only near bar.
  - purchases roundtrip over websocket.

### T040 - Bottom-Left Vitals HUD
- Add segmented vitals + cash overlay UI.
- Use authoritative server values only.
- Acceptance:
  - all 4 bars render correctly at 0..4.

### T041 - Automated Tests
- Server unit/integration tests:
  - decay timing
  - purchase success/failure
  - winner payout
- Protocol tests for new messages.
- Acceptance:
  - test suite passes in CI/local.

### T042 - Polish + Perf Guardrails
- Ensure no noticeable frame hitch from new bar meshes/HUD updates.
- Validate lighting balance and readability.
- Acceptance:
  - no regressions in movement smoothness or foosball flow.

## Execution Order
- Block 1: `T031 -> T032 -> T033 -> T034`
- Block 2: `T035 -> T036`
- Block 3: `T037 -> T038 -> T039 -> T040`
- Block 4: `T041 -> T042`

## Definition of Done
- Player can walk to the back bar, buy all listed items, and see cash/vitals update in HUD.
- Vitals decay over real time at configured intervals.
- Foosball winner receives `$10.00` reward.
- Multiplayer state remains authoritative and validated through protocol/tests.
