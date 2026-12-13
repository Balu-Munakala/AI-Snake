# Strategy benchmark

## Section and Split sweeps

Section sweep joins four groups of 2×2 tiles, with each group sweeping across its own horizontal or vertical lanes. Split sweep uses two wider groups with perpendicular lanes. Both preserve a closed full-board cycle and lock onto it at half occupancy. On 24×24, the full Section and Split cycles contain 92 and 70 turns respectively. The simpler Lane and Spiral cycles each contain 48 turns.

The revised Lane sweep can still shortcut at 50–75% occupancy when it can reach food within two moves and save at least one board width of travel. The earlier Lane sweep locked at 50%. All strategies below cleared three out of three 20×20 runs per mode on seeds 11–13.

| Strategy | More mean moves | More P95 late food gap | Medium mean moves | Medium P95 late food gap |
|---|---:|---:|---:|---:|
| Earlier Lane sweep | 3,355 | 24 | 7,656 | 60 |
| Revised Lane sweep | 3,804 | 32 | 9,441 | 129 |
| Section sweep | 3,417 | 25 | 7,931 | 63 |
| Split sweep | 3,300 | 26 | 7,872 | 60 |

The late Lane shortcuts reach individual food pickups earlier when accepted. They increased total moves in this small sample. Split sweep had the lowest overall move count in More mode and a more varied shape than the Lane route. Reproduce with `node benchmarks/snake.cjs --strategy split-sweep --seed 11 --trials 3 --food 8`.

## Lane sweep

Lane sweep uses alternating horizontal lanes with the first column reserved as a return lane. Each shortcut moves forward on the cycle, stops at or before the first food in cycle order, and leaves space before the tail. From half occupancy onward it follows the cycle exactly. The safety invariant applies to runs that start aligned to the cycle or pass the existing compatibility check when switching.

Both sweeps cleared all three 20×20 trials in each mode using seeds 11–13.

| Food mode | Lane mean moves | Spiral mean moves | Lane P95 late food gap | Spiral P95 late food gap |
|---|---:|---:|---:|---:|
| Single (1) | 21,965 | 27,277 | 143 | 149 |
| Medium (3) | 7,656 | 11,287 | 60 | 55 |
| More (8) | 3,355 | 4,932 | 24 | 21 |

Reproduce with `node benchmarks/snake.cjs --strategy lane-sweep --seed 11 --trials 3 --food 8`. Substitute `spiral` for the comparison and 1 or 3 for the other modes. These are headless results from a small sample.

## Spiral sweep

The spiral is an original double spiral built by joining the perimeters of 2×2 tiles visited from the outside inward. The closed path visits every cell. From a compatible body, the strategy can take cycle-order-preserving shortcuts early. At half occupancy it follows the cycle exactly. Food modes refill empty cells up to the selected count, including when fewer empty cells remain than the mode normally supplies.

On 20×20 with seeds 1 and 2, every run reached 397 food. All results are headless.

| Food mode | Clears | Mean moves | P95 late food gap |
|---|---:|---:|---:|
| Single (1) | 2/2 | 27,864.5 | 142 |
| Medium (3) | 2/2 | 11,242 | 61 |
| More (8) | 2/2 | 4,761 | 22 |

Reproduce with `node benchmarks/snake.cjs --strategy spiral --trials 2 --food 8`. Change the final value to 1 or 3 for the other modes. The construction uses the same tile-perimeter idea described by John Tapsell. [Hamiltonian cycle construction](https://johnflux.com/2015/05/02/nokia-6110-part-3-algorithms/)

## Original benchmark

The strict benchmark used a 20×20 board, five trials per strategy with seeds 1–5, and a limit of 100,000 moves per trial. Each run used the game's normal spawn for its strategy, including Hamiltonian's aligned body. The same seeds reproduce the random draws. The food cells can differ as strategies grow into different parts of the board.

## Strict results

| Strategy | Wins | Mean food | Mean moves | Mean decision (ms) | P95 decision (ms) | Endings |
|---|---:|---:|---:|---:|---:|---|
| Hamiltonian | 5/5 | 397.0 | 39,717.8 | 0.1690 | 0.5236 | 5 victories |
| BFS | 0/5 | 56.0 | 833.0 | 0.5519 | 1.2789 | 5 no-path |
| Safe BFS | 0/5 | 147.4 | 5,916.6 | 2.3594 | 7.2176 | 5 repeated states |
| DFS | 0/5 | 48.2 | 739.0 | 0.3416 | 1.1364 | 5 no-path |
| A* | 0/5 | 58.0 | 903.6 | 0.2045 | 0.6678 | 5 no-path |

Each no-path ending had at least one legal move available. A repeated state means the snake returned to the same ordered body and direction before eating again. Food is constant between pickups. The benchmark ends at that point because these strategies and the fallback make deterministic decisions from a board state.

## Safe BFS recovery

The strict table above records the original Safe BFS. The revised strategy caches verified food routes and takes adjacent food first when it can simulate a post-growth escape. When a search using the current body cannot find a route, it can simulate the moving body for up to 28 moves, keeping up to eight states per depth. It refuses to use an unverified bite as a survival move and avoids board states already visited since the last pickup. If it cannot verify a food route or find a new recovery move within its budget, it pauses through the existing AI controller.

Regression tests include an adjacent food pickup whose escape only opens as the body moves, a legal bite that would trap the head, and seed 3 on a 6×6 board, where the previous strategy repeated at score 31 and the revised strategy clears with 33. The planner is bounded and does not prove global optimality or guarantee a board clear.

On the original five 20×20 seeds, that revision averaged **361.2 food**, up from **147.4**. No trial repeated a board. Four trials paused with no safe route within the search budget, at scores 349, 373, 387, and 391. One had no legal move at score 306. No 20×20 trial cleared the board.

The subsequent growth-room change ranks recovery moves by how many exits can tolerate a hypothetical pickup while the tail stays put. It still prefers a verified continuation toward the tail and takes real adjacent food whenever its post-growth escape check succeeds. In a five-seed 8×8 check, it cleared 3/5 boards, compared with 2/5 before the change, and average food rose from 59.0 to 60.2. Run `node benchmarks/snake.cjs --strategy safe-bfs --size 8 --trials 5 --max-moves 4096` to reproduce the latest 8×8 result.

On seed 1 of the 20×20 board, the growth-room change reached 391 food before pausing, compared with 306 before this change. This was a single headless run. Reproduce it with `node benchmarks/snake.cjs --strategy safe-bfs --seed 1 --trials 1`.

## Assisted results

The same settings were used for BFS, DFS, and A*. When the strategy saw no path, the runner selected the first legal move in the order up, down, left, right, then asked the strategy again on the next tick. All five runs per strategy used the fallback at least once. Hamiltonian and Safe BFS never reached a fallback trigger in the strict sample, so they were omitted from this rerun.

| Strategy | Wins | Mean food | Mean moves | Fallback moves | Mean decision (ms) | P95 decision (ms) | Endings |
|---|---:|---:|---:|---:|---:|---:|---|
| BFS | 0/5 | 69.0 | 1,146.2 | 270 | 0.2972 | 0.7580 | 5 no legal move |
| DFS | 0/5 | 55.8 | 927.6 | 226 | 0.2151 | 0.8137 | 5 no legal move |
| A* | 0/5 | 69.4 | 1,136.0 | 294 | 0.2446 | 0.7408 | 5 no legal move |

## Reproduce

```powershell
node benchmarks/snake.cjs
node benchmarks/snake.cjs --mode assisted --strategy a-star
node benchmarks/snake.cjs --strategy a-star --json
```

The runner loads the game scripts, including the live strategy controller and movement rules, without starting the browser interface. Moves count successful board transitions. Decision latency includes snapshot cloning, strategy execution, and move validation. It also includes fallback selection in assisted runs. Timing excludes the environment step, food spawning, drawing, and browser scheduling.

Latency was measured with Node.js 22.14.0 on the development machine and pooled across decisions. The five seeds give a small comparison sample. Exact outcomes are seeded, while latency varies with the machine and runtime load.
