# Requirements

Status: proposed baseline for owner approval.

| ID | Requirement | Acceptance criteria |
|---|---|---|
| F01 | Preserve existing four strategies | Hamiltonian, BFS, DFS and Safe BFS remain selectable |
| F02 | Runtime switching | No reset or movement solely due to switching; score, body, food, run ID and elapsed time preserved |
| F03 | Safe activation | Incompatible or failed initialization retains previous strategy; reason visible |
| F04 | Lifecycle | Start, pause, resume, restart, back and auto-restart have explicit transitions; no duplicate loops |
| F05 | Move rules | Walls, body, reversal, vacating tail, growth and full-board victory handled consistently |
| F06 | Visualization | Generic path/cycle overlay and strategy diagnostics; toggle independent of game rules |
| F07 | Statistics | Accurate started/completed/abandoned counts, active time, food and per-strategy attribution |
| F08 | Error handling | Invalid, missing or thrown decisions handled by explicit policy; no stale move reuse |
| F09 | Benchmarking (later) | Seeded trials, headless simulation, raw versus assisted results, score/win rate/ticks/latency |
| F10 | Extensibility (later) | Add A*, human input, hybrid or RL adapters without changing game rules |

## Non-functional
Static browser deployment; mobile-friendly canvas; deterministic tests; no DOM dependency in core or strategies; no unnecessary framework; clear errors and documented interfaces. Target existing 20x20 board and 105ms tick initially. Measure decision latency before setting performance thresholds.

## Policy decisions requiring approval
Default proposed: strict mode reports strategy failure without silently assisting; livestream mode may use a labeled legal-move fallback. Incompatible Hamiltonian switches are rejected initially; deferred alignment is a later feature. Restart/back mark unfinished runs abandoned. Paused switches preserve pause. Game-over switches configure the next run without rewriting the completed result.
