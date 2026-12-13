"use strict";

// Merge the perimeters of 2×2 tiles along a spanning tree.
function buildCellTreeCycle(width, height, horizontal, trunk) {
    return buildTileLoop(width, height,
        (x, y) => horizontal || y === trunk,
        (x, y) => !horizontal || x === trunk);
}

function buildTileLoop(width, height, joinsRight, joinsBelow) {
    const across = width / 2;
    const down = height / 2;
    const edges = Array.from({ length: width * height }, () => new Set());
    const link = (a, b) => { edges[a].add(b); edges[b].add(a); };
    const unlink = (a, b) => { edges[a].delete(b); edges[b].delete(a); };

    for (let y = 0; y < down; y++) {
        for (let x = 0; x < across; x++) {
            const corner = 2 * y * width + 2 * x;
            link(corner, corner + 1);
            link(corner + 1, corner + width + 1);
            link(corner + width + 1, corner + width);
            link(corner + width, corner);
        }
    }

    for (let y = 0; y < down; y++) {
        for (let x = 0; x < across; x++) {
            const corner = 2 * y * width + 2 * x;
            // Parallel branches join along one perpendicular trunk.
            if (x < across - 1 && joinsRight(x, y)) {
                unlink(corner + 1, corner + width + 1);
                unlink(corner + 2, corner + width + 2);
                link(corner + 1, corner + 2);
                link(corner + width + 1, corner + width + 2);
            }
            if (y < down - 1 && joinsBelow(x, y)) {
                unlink(corner + width, corner + width + 1);
                unlink(corner + 2 * width, corner + 2 * width + 1);
                link(corner + width, corner + 2 * width);
                link(corner + width + 1, corner + 2 * width + 1);
            }
        }
    }

    const cycle = [];
    let previous = -1;
    let current = 0;
    do {
        cycle.push({ x: current % width, y: Math.floor(current / width) });
        const next = [...edges[current]].find(neighbor => neighbor !== previous);
        previous = current;
        current = next;
    } while (current !== 0);
    return cycle;
}

class CellTreeAI extends HamiltonianAI {
    initialize() {
        super.initialize();
        this.baseCycle = this.cycle;
        this.reset();
    }

    reset() {
        this.setCycle(this.baseCycle);
        this.foodKey = null;
        this.path = [];
    }

    setCycle(cycle) {
        this.cycle = cycle;
        this.positionToIndex = new Map(cycle.map((cell, index) => [positionKey(cell.x, cell.y), index]));
    }

    getCycle() {
        return [];
    }

    getPath() {
        return this.path;
    }

    getNextDirection() {
        const board = this.config.snapshot;
        if (!board?.food || board.done) {
            this.path = [];
            return null;
        }

        const key = positionKey(board.food.x, board.food.y);
        if (key !== this.foodKey) {
            this.foodKey = key;
            this.chooseCycle(board);
        }
        if (this.path.length < 2 || !sameCell(this.path[0], board.snake[0])) {
            this.path = this.plan(board).path;
        }
        const first = this.path[1];
        const direction = first ? getDirection(board.snake[0], first) : null;
        this.path = this.path.slice(1);
        return direction;
    }

    chooseCycle(board) {
        let bestCycle = this.cycle;
        let best = this.plan(board);
        for (const horizontal of [true, false]) {
            const coordinate = horizontal ? board.food.x : board.food.y;
            const cycle = buildCellTreeCycle(board.width, board.height, horizontal, Math.floor(coordinate / 2));
            for (const route of [cycle, [...cycle].reverse()]) {
                this.setCycle(route);
                if (this.getActivationError(board)) continue;
                const plan = this.plan(board);
                if (plan.cost < best.cost) {
                    best = plan;
                    bestCycle = route;
                }
            }
        }
        this.setCycle(bestCycle);
        this.path = best.path;
    }

    plan(board) {
        const length = this.cycle.length;
        const head = board.snake[0];
        const headIndex = this.positionToIndex.get(positionKey(head.x, head.y));
        const forward = cell => (this.positionToIndex.get(positionKey(cell.x, cell.y)) - headIndex + length) % length;
        const food = forward(board.food);
        const tail = forward(board.snake.at(-1));
        // A vacating tail is the last cell that can be planned against this snapshot.
        const target = Math.min(food, tail);
        const reserve = Math.floor(length * 0.04);
        const steps = Array(target + 1).fill(Infinity);
        const parent = Array(target + 1).fill(-1);
        steps[0] = 0;

        for (let index = 0; index < target; index++) {
            if (!Number.isFinite(steps[index])) continue;
            const cell = this.cycle[(headIndex + index) % length];
            for (const next of getNeighbors(cell)) {
                const advance = forward(next);
                if (!(advance > index && advance <= target) || steps[index] + 1 >= steps[advance]) continue;
                if (advance > index + 1 && tail - advance < reserve) continue;
                if (index === 0 && !transitionSnakeMove(board, getDirection(head, next)).moved) continue;
                steps[advance] = steps[index] + 1;
                parent[advance] = index;
            }
        }

        const path = [];
        for (let index = target; index >= 0; index = parent[index]) {
            path.push(this.cycle[(headIndex + index) % length]);
        }
        if (path.length < 2) {
            const next = this.cycle[(headIndex + 1) % length];
            return { path: [head, next], cost: food };
        }
        // Estimate the remaining distance at cycle pace if food lies beyond today's tail.
        return { path: path.reverse(), cost: steps[target] + food - target };
    }
}
