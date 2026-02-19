# Architecture Overview

## Monorepo Layout
- `apps/web`: React client, Three.js rendering with `@react-three/fiber`, local prediction/interpolation, UI.
- `apps/server`: Node TypeScript WebSocket server, authoritative room and game simulation.
- `packages/protocol`: shared socket message schemas and type-safe payload contracts.
- `packages/shared`: constants, enums, utility types, shared helpers.
- `packages/game-core`: reusable interfaces for game loop, room instance, and lifecycle.
- `packages/game-foosball`: Foosball-specific state machine, rules, and simulation config.
- `docs`: specs, ADRs, and operational runbooks.

## Design Principles
- Authoritative server for game-critical state.
- Shared contracts to prevent client/server drift.
- Clear package boundaries to keep future game additions cheap.
- Fixed timestep simulation for determinism and predictable behavior.

## Runtime Model
- One WebSocket connection per client session.
- Room manager assigns players/spectators and starts matches.
- Game instance tick loop runs on server.
- Snapshot broadcaster pushes state to subscribed room clients.

## Foosball Data Ownership
- Server-owned:
  - physics entities (ball and rods)
  - score and match phase
  - goal detection and resets
  - join/leave/reconnect authority
- Client-owned:
  - local input capture
  - rendering/interpolation
  - HUD and UX state derived from authoritative snapshots

## Extensibility Strategy
- Register games via `GameRegistry` in `packages/game-core`.
- Each game package implements a common interface:
  - `createInitialState`
  - `applyInput`
  - `tick`
  - `serializeSnapshot`
  - `handleLifecycleEvent`
- Bar scene interaction layer chooses which game instance to join.

## Initial ADR List
- `ADR-001`: Server-authoritative simulation.
- `ADR-002`: Protocol runtime validation requirement.
- `ADR-003`: Fixed simulation tick (60 Hz) and snapshot rate (20 Hz).
- `ADR-004`: Foosball MVP scope freeze (1v1 only, no persistence).

