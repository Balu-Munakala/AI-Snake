# Target architecture

Proposed incremental architecture; filenames are illustrative until approved.

```mermaid
flowchart TD
 UI[UI / Input] --> C[GameController]
 C --> L[GameLoop]
 C --> A[AIController]
 C --> E[SnakeEnvironment]
 A --> R[AIRegistry]
 R --> S[AI strategies]
 E --> G[Pure game rules]
 S --> G
 C --> V[CanvasRenderer]
 C --> M[GameManager / metrics]
```

## Boundaries
- Domain: board state and pure transition rules; no browser APIs or AI dependencies.
- AI: registry, strategies, compatibility checks and decision policy; receives detached state.
- Application: controller coordinates tick, lifecycle, switching and events. Loop is scheduling only.
- Presentation: DOM, canvas, input and overlays; receives snapshots and diagnostics.
- Infrastructure: clock, RNG, high-score storage and scheduler adapters; injectable for tests.

## Tick flow
Controller reads snapshot -> applies pending switch transaction -> asks strategy -> validates decision -> environment steps once -> records metrics -> publishes snapshot and diagnostics -> renderer/UI update. Terminal result stops loop and finalizes run before optional restart.

## Implemented board boundary

`SnakeEnvironment` owns the live board. The browser holds a detached board view and gives AI a separate snapshot for each decision. The pure transition in `game/gameRules.js` reports movement, collision, rejection, growth, and victory. Both live play and Safe BFS call it. The environment alone spawns new food after a non-terminal growth move. Environment dimensions must be integers of at least two, and an injected random source must return a number in `[0, 1)`.

## Implemented strategy switching

`AIController` prepares a strategy before making it active. Running switches commit at a tick boundary, paused switches commit between moves, and ready or terminal selections apply on the next reset. A new Hamiltonian run starts with its body aligned to the cycle at the usual head cell. Missing moves, invalid directions, reversals, and exceptions pause the current run with a visible reason. A direction that hits a wall or body ends the run as a collision. No decision failure falls back to the prior move.

## Migration
Retain current ai/ and game/ directories initially. Extract gameRules.js, aiController.js, gameLoop.js and rendering/canvasRenderer.js as needed. Introduce gameController.js when lifecycle extraction is justified. Keep game/game.js as composition root. Add tests/ and package.json when test/module setup is approved. Avoid duplicate engine or factory layers: registry already creates strategies. Use direct callbacks initially; introduce event bus only if multiple independent subscribers warrant it.
