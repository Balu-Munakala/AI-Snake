# Minimal Snake

A dependency-free, responsive Snake game built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Run

Open `index.html` in a modern browser. No installation or server is required.

## Tests

Run `node --test` from the repository root using Node.js 22. The suite loads the classic browser scripts with a simulated DOM and clock.

## Run statistics

Games Played counts runs started. Win Rate uses completed runs. Restarting or leaving an unfinished run records it as abandoned. Total Play Time includes active time from completed and abandoned runs and the current run, with pauses excluded. The statistics snapshot exposes completed and abandoned counts as `gamesCompleted` and `gamesAbandoned`.

## Benchmarks

Run `node benchmarks/snake.cjs` for the strict benchmark. It runs each strategy on a 20×20 board with five seeds and a limit of 100,000 moves per run. Run `node benchmarks/snake.cjs --mode assisted` to measure runs with a labeled legal-move fallback. Use `--trials`, `--seed`, `--size`, `--max-moves`, or `--strategy` to change the workload, and `--json` to include per-run results and strategy or fallback segments.

See the [benchmark report](docs/BENCHMARKS.md) for results and the measurement method.

## Learned strategy

Select **Learned shortcuts** from the strategy menu. It uses a Q-table to rank cycle-safe shortcuts to food. See [Learned shortcuts](docs/LEARNED_SNAKE.md) for the training command and evaluation method.

## Controls

- The directional pad lights up as the snake moves. Use the gear next to Back to reveal the AI details, strategy selector, and path toggle.
- A running game applies a strategy change before its next move. While paused, a compatible change takes effect immediately and the game stays paused. After game over, the selection applies to the next run. Hamiltonian rejects bodies that are out of order on its cycle.
- A* finds a shortest route on its search grid, which treats the body as fixed except for the vacating tail. Safe BFS simulates its food and tail routes and can choose a survival move when it finds no safe food route. Both strategies replan as the board changes.

- Arrow keys or WASD: steer (the first direction starts the game)
- Space: pause/resume
- Enter or R: restart
- On small screens: use the directional buttons

## Notes

The best score is saved when browser storage is available; the game remains functional when it is not. The public `window.snakeGame.setDirection("UP")` interface is the intended handoff point for a future AI controller.
