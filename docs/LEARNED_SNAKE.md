# Learned shortcuts

**Goal:** Fill the board while reaching food in fewer moves than a plain Hamiltonian circuit. The policy can skip parts of the circuit whenever the shortcut preserves the route through the remaining board.

## How it plays

The learned strategy starts with a cycle-aligned body. Each turn it considers adjacent cells and calls the live move rules to filter out collisions and reversals. It can skip ahead on the cycle only if the move stays on the forward arc toward the food and does not jump over the tail. A shortcut also leaves at least 4% of the cycle ahead of the head before the tail, giving the next food pickup room for another shortcut. The normal cycle step remains available when that space runs low. Every move makes forward cycle progress toward the food, including moves that briefly increase its Manhattan distance. A compatible midgame switch uses the same checks.

The policy ranks eligible moves with a prior that favors skipping more cycle cells and closing the Manhattan distance to food. A bounded Q-value adjusts the ranking among similar choices. The learned features include board occupancy, distance to food, how a move changes that distance, whether it skips many cycle cells, and how much room it leaves before the tail. The game loads the trained values locally and runs inference in JavaScript.

## How to train and evaluate

```powershell
node training/trainSnake.cjs --episodes 6 --size 20 --evaluation 3 --write
node benchmarks/snake.cjs --strategy learned --seed 300000 --trials 3
node benchmarks/snake.cjs --strategy hamiltonian --seed 300000 --trials 3
```

Training uses seeds 1–6 with seeded exploration. Each step costs 0.035 reward, each food adds 1, and a win adds 2 more. The trainer evaluates the exported values on seeds 300000–300002 with exploration off. It also evaluates the same safety rules with an empty Q-table to isolate what training contributes. The output includes moves and food by occupancy, the longest gap between pickups, and board completions. Moves below 25% occupancy count as short, and moves from 50% occupancy onward count as long.

The trainer reports results before writing the browser model. Omit `--write` to try training settings without changing the shipped policy.

## First exported model

| Policy | Clears on fresh 20×20 seeds | Mean moves per clear |
|---|---:|---:|
| Learned shortcuts | 3/3 | 35,297 |
| Same shortcut rules with an empty Q-table | 3/3 | 34,943 |
| Plain Hamiltonian | 3/3 | 38,597 |

The learned run averaged 37.7 moves per food pickup below 25% occupancy and 120.9 moves per pickup at 50% occupancy or higher. The longest gap between food pickups was 387 moves. Safe shortcuts cut total moves by about 8.5% against plain Hamiltonian in this sample. The empty Q-table was slightly faster overall, so this evaluation does not show a speed advantage from training yet. These are headless results from three seeds. Browser playback and viewer experience have yet to be checked.
