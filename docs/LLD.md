# Static code review

Basis: previously inspected main branch source of Balu-Munakala/AI-Snake. Line numbers may drift. No browser execution or automated test results are claimed. Reconfirm against local checkout.

| Priority | File / location | Finding and action |
|---|---|---|
| P0 | game/game.js:1652–1703 | Strategy change creates AI then calls resetGame; replace with transactional switch preserving run. |
| P0 | game/game.js:472–500, 629–654 | Null/exception/rejected direction can leave stale pendingDirection; introduce explicit decision outcomes and policy. |
| P0 | game/game.js:1639–1649 | Back resets board and clears restart timer but does not stop manager; finalize abandoned run before reset. |
| P0 | game/gameManager.js:210–224 | Suspected repeated elapsed-time accumulation; inspect getTotalPlayTime and test with fake clock before fixing. Pause accounting also needs verification. |
| P1 | game/game.js:431–445 | RAF scheduled after update even if game ended; guard lifecycle after update. |
| P1 | game/game.js:629–654 | Board state mirrored from environment; eliminate competing mutable ownership. |
| P1 | game/game.js:329–333; ai/hamiltonianAI.js | Reset clears internal cycle while controller keeps copied cycle; avoid duplicate ownership and needless initialization. |
| P1 | ai/hamiltonianAI.js:getNextDirection | Following a valid cycle is not sufficient for arbitrary midgame body arrangement; validate compatibility. |
| P1 | ai/safeBfsAI.js:482–605 | Local simulation duplicates rules and lacks explicit reversal/adjacency checks; share pure transition logic. Tail reachability is heuristic, not proof of eventual victory. |
| P1 | ai/bfsAI.js:90–149; ai/dfsAI.js | Static obstacles limit search completeness; no-path and moving-body behavior need tests. DFS looping is a previously reported symptom, not a reproduced bug. |
| P2 | game/game.js:931–954,1254–1324 | DFS omitted from path length UI; rendering metadata keyed by algorithm; generalize diagnostics. |
| P2 | game/game.js (1852 lines at review) | UI, rules orchestration, input, rendering, persistence and lifecycle mixed; extract incrementally. |
| P2 | repository | No tracked automated tests identified in earlier review; add regression suite and update README. |

## Preserve
Existing AIInterface, AIRegistry, SnakeEnvironment, indexed BFS queue, Hamiltonian cycle validation, Safe BFS simulation approach, canvas and UI. Do not rewrite working algorithms just to rename classes.
