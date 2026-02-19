# Pool Lobby + 8-Ball MVP (Paused)

Created: February 19, 2026  
Status: Paused for later execution

## Goal

Add a second in-bar game area for traditional 8-ball pool beside foosball, using the same multiplayer room/lobby architecture and the same match reward payout (`MATCH_WIN_REWARD_CENTS`).

## Scope

- Add an in-world pool lobby circle near the foosball area.
- Add multiplayer pool rooms (create/join/list/ready/leave), same UX pattern as foosball.
- Build authoritative 2-player 8-ball gameplay with turn logic and fouls.
- Use same reward behavior as foosball on match finish.
- Keep pool visuals bar-appropriate and simple (no soccer/stadium assets).

## Non-Goals (MVP)

- No trick-shot systems.
- No spin/english control.
- No advanced spectator camera tools.
- No tournaments, betting, or ranked ladders.

## 8-Ball Rule Set (MVP)

1. 2 players, one rack per match.
2. Break starts with full rack (15 object balls + cue ball), 8-ball centered.
3. Table is open after break until first legally pocketed object ball.
4. First legally pocketed object ball assigns shooter group (solids/stripes).
5. Shooter keeps turn when legally pocketing own-group ball and no foul occurs.
6. Foul results in opponent turn with ball-in-hand.
7. Shooter can attempt 8-ball only after clearing assigned group.
8. Win by legally pocketing 8-ball.
9. Lose on:
   - pocketing 8-ball early
   - scratching while pocketing 8-ball

## Technical Approach

### Shared/Protocol

- Introduce `POOL_GAME_ID` and widen `GameId` union.
- Keep current room lifecycle messages (`create_room`, `join_room`, `list_rooms`, `set_ready`, `leave_room`) and make them multi-game-safe.
- Add pool command/snapshot/event messages:
  - Client: `pool_shot`, `pool_place_cue_ball`
  - Server: `pool_snapshot`, `pool_match_event`

### Game Runtime

- New package: `packages/game-pool`
- Core state:
  - balls (id, type, position, velocity, pocketed)
  - turn owner
  - group assignment per player
  - ball-in-hand flag
  - phase (`waiting`, `aiming`, `balls_in_motion`, `turn_resolve`, `finished`)
- Deterministic 2D simulation:
  - ball-ball collisions
  - rail collisions
  - pocket detection
  - friction/settle threshold

### Server

- Runtime factory by `room.gameId`:
  - foosball -> existing runtime
  - pool -> `createPoolGame()`
- Tick loop branches by room game type and emits game-appropriate snapshots/events.
- On `pool_match_event: match_finished`, call same winner reward path used by foosball.

### Web

- Add pool table geometry + lobby zone in `BarWorld`.
- Add pool room overlay patterned after foosball overlay.
- Add pool in-match fixed camera.
- Add pool input hook (`usePoolControls`) for aim/power/shoot and cue-ball placement.
- Add lightweight pool HUD (turn/group/balls remaining).

## Executable Task Plan

Note: Numbering uses `P8-xxx` to avoid conflicts with existing `T0xx` task history.

### Phase A - Multi-game foundation

#### P8-001 Shared game IDs
- Add `POOL_GAME_ID` and widen `GameId` in `packages/shared/src/index.ts`.
- Acceptance:
  - shared typecheck/tests pass.
  - existing foosball constants unchanged.

#### P8-002 Protocol expansion
- Update protocol schemas to support pool game id in room messages.
- Add new pool-specific message schemas.
- Acceptance:
  - protocol parser tests include valid/invalid pool messages.
  - backward compatibility for foosball messages.

#### P8-003 Socket type plumbing (web)
- Add pool message types to web socket type map/handlers.
- Acceptance:
  - `apps/web` typecheck passes with both foosball and pool message unions.

### Phase B - Pool simulation package

#### P8-004 Create `packages/game-pool`
- Scaffold package with runtime class + exports + tests.
- Acceptance:
  - package builds and unit tests run.

#### P8-005 Physics core
- Implement deterministic tick integration and collision handling.
- Acceptance:
  - deterministic replay test passes for identical input streams.

#### P8-006 Turn + foul resolver
- Implement legal shot validation, group assignment, turn switching, ball-in-hand.
- Acceptance:
  - tests cover: open table assignment, foul -> ball-in-hand, legal continue-turn.

#### P8-007 8-ball win/loss logic
- Implement legal/illegal 8-ball outcomes and terminal event emission.
- Acceptance:
  - tests cover early 8-ball loss, legal 8-ball win, scratch-on-8 loss.

### Phase C - Server integration

#### P8-008 Runtime factory by room game type
- Replace single-game runtime assumptions in server loop.
- Acceptance:
  - mixed room types can coexist.
  - foosball path remains unchanged.

#### P8-009 Pool command handlers
- Handle `pool_shot` and `pool_place_cue_ball` with room/player validation.
- Acceptance:
  - invalid room/player requests return protocol `error`.

#### P8-010 Reward parity
- Trigger existing `MATCH_WIN_REWARD_CENTS` payout on pool match finish.
- Acceptance:
  - server integration test confirms winner receives reward and loser does not.

### Phase D - In-world pool lobby + match view

#### P8-011 Pool table + interaction ring
- Add physical/visual pool table beside foosball.
- Add `nearPool` detection in player controller.
- Acceptance:
  - entering ring opens pool room overlay.

#### P8-012 Pool room overlay
- Implement create/join/list/ready/leave panel mirroring foosball interaction model.
- Acceptance:
  - open rooms list appears for pool only.

#### P8-013 Pool match mode
- Fixed camera on pool table during active pool match.
- Hide non-essential scene elements for performance.
- Acceptance:
  - consistent camera and stable frame rate during pool play.

### Phase E - Pool controls + HUD

#### P8-014 Player controls
- Add aiming, power, shoot, and ball-in-hand placement UX.
- Acceptance:
  - local controls produce authoritative server state updates for both players.

#### P8-015 Pool HUD
- Show player names, turn, group assignment, and balls remaining.
- Acceptance:
  - both clients render synchronized turn/group state.

### Phase F - Validation and polish

#### P8-016 Test completion
- Add protocol/server/web regression coverage for pool flows.
- Acceptance:
  - `pnpm --filter @hack/protocol test`
  - `pnpm --filter @hack/server test`
  - `pnpm --filter @hack/web typecheck && lint && build`

#### P8-017 Performance pass
- Ensure bar/game de-render and tick behavior remain performant with a second game type.
- Acceptance:
  - no major regressions in movement smoothness or socket update cadence.

## Recommended Resume Order

1. `P8-001 -> P8-003`
2. `P8-004 -> P8-007`
3. `P8-008 -> P8-010`
4. `P8-011 -> P8-013`
5. `P8-014 -> P8-017`

