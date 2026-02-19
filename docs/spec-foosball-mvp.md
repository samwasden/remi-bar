# Foosball MVP Spec

## Scope
- Build one playable game in the bar world: Foosball.
- Support real-time multiplayer over WebSockets.
- Use server-authoritative game simulation.
- Keep v1 intentionally narrow to avoid rework.

## Product Goals
- Two players can join a table and play a complete match.
- Match logic is fair and consistent across clients.
- Visual updates remain smooth under normal home network conditions.
- Architecture supports adding more bar games later.

## In Scope (v1)
- 1v1 Foosball only.
- First-to-5 goals wins.
- Walk-up join flow from the bar scene.
- Spectators allowed (read-only).
- Goal scoring, kickoff reset, victory state.
- Basic reconnect window.

## Out of Scope (v1)
- Accounts/authentication.
- Matchmaking/ranked play.
- Persistent progression/stats.
- 2v2 mode.
- Voice chat.
- Cross-server region routing.

## Core Gameplay Rules
- Teams: Home vs Away.
- Win condition: first team to 5 goals.
- After each goal: 2-second pause, then kickoff reset.
- Disconnect grace: 20 seconds before forfeit.
- Rod controls: slide and spin, with server-side limits.

## Multiplayer Rules
- Client sends input commands only.
- Server owns authoritative physics and score.
- Server snapshots include current score, match phase, and entity state.
- Client renders with interpolation and applies corrections when needed.

## UI Requirements (minimum)
- Lobby/join panel for Foosball table.
- In-match HUD:
  - score
  - match phase (waiting, countdown, live, goal pause, finished)
  - player names
  - basic connection quality indicator (ping)

## Non-Functional Requirements
- Tick stability: fixed server simulation loop.
- Input validation: clamp values and rate-limit message spam.
- Protocol safety: runtime schema validation for all socket payloads.
- Testability: headless simulation tests for scoring and match flow.

## MVP Definition of Done
- Two players on separate browsers can complete a full match.
- Goals and score are consistent and server-authoritative.
- Reconnect within grace period preserves the player slot.
- 30-minute local soak test completes without crashes.

