"use strict";

class AStarAI extends AIInterface {
    initialize() {
        this.reset();
    }

    reset() {
        this.path = [];
        this.searchNodes = 0;
    }

    getNextDirection() {
        this.reset();
        const head = this.snake?.[0];
        const food = this.food;
        if (!head || !food || sameCell(head, food)) {
            return null;
        }

        const direction = this.snake.length > 1 ? getDirection(this.snake[1], head) : null;
        const board = this.config.snapshot ?? {
            width: this.boardWidth,
            height: this.boardHeight,
            snake: this.snake,
            food,
            direction: this.config.direction ?? direction ?? "RIGHT",
            score: 0,
            done: false,
            won: false
        };
        this.path = this.findPath(board, head, food);
        return this.path.length > 1 ? getDirection(head, this.path[1]) : null;
    }

    findPath(board, head, food) {
        // Treat the body as fixed for search, with the vacating tail available.
        const blocked = new Set(board.snake.slice(1, -1).map(cell => positionKey(cell.x, cell.y)));
        const startKey = positionKey(head.x, head.y);
        const open = new Map([[startKey, {
            cell: head, cost: 0, estimate: manhattanDistance(head, food), parent: null
        }]]);
        const closed = new Set();

        while (open.size) {
            let bestKey;
            let best;
            for (const [key, node] of open) {
                if (!best || node.cost + node.estimate < best.cost + best.estimate) {
                    bestKey = key;
                    best = node;
                }
            }

            open.delete(bestKey);
            closed.add(bestKey);
            this.searchNodes++;
            if (sameCell(best.cell, food)) {
                const route = [];
                for (let node = best; node; node = node.parent) {
                    route.push(node.cell);
                }
                return route.reverse();
            }

            for (const cell of getNeighbors(best.cell)) {
                const key = positionKey(cell.x, cell.y);
                if (!isInsideBoard(cell, board.width, board.height) || blocked.has(key) || closed.has(key)) {
                    continue;
                }
                if (bestKey === startKey &&
                    !transitionSnakeMove(board, getDirection(head, cell)).moved) {
                    continue;
                }

                const cost = best.cost + 1;
                if (cost < (open.get(key)?.cost ?? Infinity)) {
                    open.set(key, { cell, cost, estimate: manhattanDistance(cell, food), parent: best });
                }
            }
        }

        return [];
    }

    getPath() {
        return this.path?.map(cell => ({ ...cell })) ?? [];
    }

    getSearchNodes() {
        return this.searchNodes ?? 0;
    }
}
