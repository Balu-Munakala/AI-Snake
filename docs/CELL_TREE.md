# Cell-tree planner

Select **Cell tree** from the strategy menu. It uses a Hamiltonian route as a safety invariant and can change that route as new food appears.

The planner groups the board into 2×2 tiles and joins their perimeters along a spanning tree. Each join replaces two facing perimeter edges with two crossing edges. The resulting cycle visits every board cell. For each new food, the planner tries a horizontal tree and a vertical tree with their trunks aligned with the food, in both directions. A replacement must preserve the order of the existing body on the cycle and allow a legal next step. Otherwise, the current cycle remains available.

To find a direct route, the planner searches forward from the head through legal grid neighbors in cycle order. It takes the fewest moves within the arc that ends at the food or the current tail, whichever comes first. Shortcuts retain a small safety margin before the tail. The strategy replans after eating or reaching the end of its planned route. The search uses the current tail as a conservative bound, so it can miss faster routes that become available several moves later.

This is a prototype based on the 2×2 cell-tree idea. It tries two food-oriented tree shapes, so the choices narrow on a crowded board. Midgame activation uses the existing cycle-compatibility checks.

## Reproduce

```powershell
node benchmarks/snake.cjs --strategy cell-tree --seed 300000 --trials 3
node benchmarks/snake.cjs --strategy learned --seed 300000 --trials 3
node --test
```

The 95th-percentile food gap counts moves between successful pickups. The late-game column includes pickups made at 50% occupancy or higher, using the board immediately before the pickup.

## 20×20 comparison

Both strategies used seeds 300000–300002 and the strict benchmark with no external fallback.

| Strategy | Board clears | Mean moves per clear | P95 food gap (moves) | P95 late food gap (moves) |
|---|---:|---:|---:|---:|
| Cell tree | 3/3 | 33,075 | 279 | 317 |
| Learned shortcuts | 3/3 | 35,297 | 333 | 354 |

Cell tree used 6.3% fewer moves and reduced the late-game food gap at the 95th percentile by 37 moves. This is a small headless sample. Browser playback and viewer experience are unverified.
