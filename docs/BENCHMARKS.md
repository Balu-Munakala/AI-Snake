# Strategy benchmark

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
