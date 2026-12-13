# Snake Circuit

A responsive Snake game with React screens, a Canvas board, and a JavaScript game engine.

React mounts the screens before the game controller starts. The existing controller handles live game controls and Canvas updates. The frontend, tests and benchmarks share the runtime script list.

## Run

Run `npm ci` and `npm run dev` on Node.js 22, then open the local address printed by Vite. For Vercel, use `npm run build` and serve the `dist` directory.

## Android

Install Android Studio, JDK 21 and Android SDK Platform 35. Run `npm run android:sync`, then open the `android` project in Android Studio to build a debug APK. The app bundles the same frontend and game assets as the web build.

## Tests

Run `node --test` from the repository root using Node.js 22. The suite loads the classic browser scripts with a simulated DOM and clock.

## Run statistics

Games Played counts runs started. Win Rate uses completed runs. Restarting or leaving an unfinished run records it as abandoned. Total Play Time includes active time from completed and abandoned runs and the current run, with pauses excluded. The statistics snapshot exposes completed and abandoned counts as `gamesCompleted` and `gamesAbandoned`.

## Benchmarks

Run `node benchmarks/snake.cjs` for the strict benchmark. It runs each strategy on a 20×20 board with five seeds and a limit of 100,000 moves per run. Run `node benchmarks/snake.cjs --mode assisted` to measure runs with a labeled legal-move fallback. Use `--trials`, `--seed`, `--size`, `--max-moves`, or `--strategy` to change the workload, and `--json` to include per-run results and strategy or fallback segments.

See the [benchmark report](docs/BENCHMARKS.md) for results and the measurement method.

## Learned strategy

Select **Adaptive shortcuts** from the strategy menu. It uses a Q-table to rank cycle-safe shortcuts to food. See [Learned shortcuts](docs/LEARNED_SNAKE.md) for the training command and evaluation method.

Select **Cell tree** to try routes built from joined 2×2 tiles. It checks whether a new route fits the current snake before switching. See [Cell-tree planner](docs/CELL_TREE.md) for the design and benchmark.

## Board sweeps and start settings

Choose a board size of 12×12, 16×16, 20×20, or 24×24 and a food mode of Single (1), Medium (3), or More (8) before starting. Restart and auto-restart reuse that setup. **Spiral sweep** takes shortcuts that preserve the order of its board-covering cycle until half the board is occupied, then follows the spiral cycle. See the [spiral benchmark](docs/BENCHMARKS.md#spiral-sweep) for results by food mode.

**Lane sweep** uses alternating horizontal rows and a return lane along the left edge. From half occupancy to 75%, it only takes proven routes to food within two moves that save at least a board width of travel. It follows the cycle exactly from 75% onward.

**Section sweep** covers four sections with alternating horizontal and vertical runs. **Split sweep** uses two broad sections with perpendicular lanes. Both use safe early shortcuts and lock onto their full-board route at half occupancy. Select either on the start screen so the initial body is aligned with the route.

## Controls

- Choose a board style before starting. The selected palette stays active across restarts.
- A win keeps the completed board visible with the food count, elapsed play time, and board size for eight seconds before auto-restart.

- The directional pad flashes when the snake turns. The gear next to Back opens run stats, strategy and speed settings, and the path toggle.
- A running game applies a strategy change before its next move. While paused, a compatible change takes effect immediately and the game stays paused. After game over, the selection applies to the next run. Hamiltonian rejects bodies that are out of order on its cycle.
- A* finds a shortest route on its search grid, which treats the body as fixed except for the vacating tail. Safe BFS checks adjacent food first, simulates growth and an escape, and searches moving-body routes when the usual food route is blocked. It avoids repeating complete board states between pickups and pauses with a reason if it runs out of recovery moves.

- Arrow keys or WASD: steer (the first direction starts the game)
- Space: pause/resume
- Enter or R: restart
- Speed: use the menu or press minus and plus to step through playback speeds. Press 0 for normal speed.
- Sound starts automatically and clicks on turns. See the [audio file guide](sounds/README.md).

Set `VITE_YOUTUBE_CHANNEL_URL` before building to make the Subscribe prompt link to your channel. Builds without a channel URL show the prompt as text.
- On small screens: use the directional buttons

## Notes

The best score is saved when browser storage is available; the game remains functional when it is not. The public `window.snakeGame.setDirection("UP")` interface is the intended handoff point for a future AI controller.
