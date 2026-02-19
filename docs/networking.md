# Networking Model (Foosball v1)

## Transport
- Protocol: WebSocket.
- Serialization: JSON for v1 (binary can be evaluated later).
- Envelope fields for all messages:
  - `type`: message identifier
  - `v`: protocol version
  - `ts`: client or server timestamp (ms)
  - `payload`: typed body

## Session Lifecycle
- Connect: client opens WebSocket and requests session.
- Join: player creates or joins room.
- Ready: room enters game start flow when required players are ready.
- Match: server sim loop runs and broadcasts snapshots.
- Reconnect: previous slot reclaimed if within grace window.

## Core Message Categories
- Connection:
  - `hello`
  - `hello_ack`
  - `ping`
  - `pong`
- Lobby/room:
  - `create_room`
  - `join_room`
  - `leave_room`
  - `set_ready`
  - `room_state`
- Gameplay:
  - `player_input`
  - `snapshot`
  - `match_event` (goal, reset, finish)
  - `error`

## Tick and Rates
- Server simulation tick: 60 Hz fixed timestep.
- Client input send rate: 30 Hz.
- Server snapshot broadcast: 20 Hz.
- Client interpolation delay target: 100 ms buffer.

## Input Contract
- Every `player_input` includes:
  - `seq`: client sequence number (monotonic)
  - `rodId`: targeted rod
  - `slide`: normalized axis input
  - `spin`: normalized axis input
  - `buttons`: optional action flags
- Server rules:
  - reject out-of-order or invalid values
  - clamp ranges
  - apply rate limits

## Snapshot Contract
- Every `snapshot` includes:
  - `serverTick`
  - `lastProcessedSeqByPlayer`
  - `matchPhase`
  - `score`
  - entity transforms and velocities needed for render
- Client behavior:
  - interpolate remote entities
  - reconcile local visuals against authoritative state
  - do not mutate authoritative score/state

## Reliability and Safety
- Heartbeat timeout disconnect detection.
- Reconnect grace: 20 seconds.
- Per-connection message rate cap.
- Runtime payload validation for every inbound message.

## Testing Requirements
- Schema tests for every message type.
- Server integration test for room lifecycle.
- Multiplayer test for complete 1v1 match flow.
- Latency simulation test for interpolation stability.
- Soak-test harness for long-running multiplayer stability (`docs/qa-runbook.md`).
