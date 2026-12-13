"use strict";

/**
 * Safe BFS AI for Snake.
 *
 * Strategy:
 *
 * Take adjacent food with a simulated escape, then look for a verified food
 * route. If ordinary BFS cannot find one, periodically search with a moving
 * body. Survival moves avoid complete board states visited since the last meal.
 *
 * Unlike normal BFS, Safe BFS considers
 * what happens after reaching the food.
 */
class SafeBFSAI extends AIInterface {

    constructor(config) {

        if (!config) {
            throw new Error(
                "Safe BFS AI requires a game configuration."
            );
        }
        super(config);

        this.width = 0;
        this.height = 0;

        this.path = [];
        this.nextDirection = null;

        this.searchNodes = 0;

        this.initialized = false;
    }





    initialize() {

        this.width =
            this.getBoardWidth();

        this.height =
            this.getBoardHeight();

        this.validateBoard();

        this.reset();
        this.initialized = true;
    }

    getNextDirection() {
        if (!this.initialized) this.initialize();
        this.path = [];
        this.nextDirection = null;
        this.searchNodes = 0;
        this.decisionMessage = null;

        const head = this.getSnakeHead();
        const food = this.getFood();
        if (!head || !food || sameCell(head, food)) return null;

        const snake = this.snake;
        const board = this.config.snapshot ?? {
            width: this.width, height: this.height, snake, food,
            direction: (snake.length > 1 ? getDirection(snake[1], head) : null) ?? "RIGHT",
            score: 0, done: false, won: false
        };
        const foodKey = `${board.score}:${positionKey(food.x, food.y)}`;
        if (this.foodKey !== foodKey) {
            this.visitedBoards.clear();
            this.plannedFoodPath = null;
            this.foodKey = foodKey;
        }
        this.visitedBoards.add(this.boardKey(board));

        // A safe pickup takes precedence even if we're already following another route.
        for (const target of board.foods ?? [food]) {
            const bite = this.simulateMove(board, target);
            if (bite.moved && (bite.state.won || this.hasFoodEscape(bite.state))) {
                return this.choosePath([head, target]);
            }
        }

        if (this.plannedFoodPath && sameCell(this.plannedFoodPath[0], head)) {
            return this.choosePath(this.plannedFoodPath);
        }

        let path = this.findSafeFoodPath(board);
        const triedMovingBody = !path && this.visitedBoards.size % 4 === 1;
        if (triedMovingBody) {
            path = this.searchMovingBody(board, food);
        }
        if (path) return this.choosePath(path);

        this.plannedFoodPath = null;
        const fallback = this.visitedBoards.size < 2048 ? this.findBestSurvivalMove(board) : null;
        if (fallback) return this.choosePath(fallback);
        if (!triedMovingBody) {
            const recovery = this.searchMovingBody(board, food);
            if (recovery) return this.choosePath(recovery);
        }
        this.decisionMessage = "Safe BFS found no safe food route or new survival route within its search budget.";
        return null;
    }

    choosePath(path) {
        this.path = path;
        this.nextDirection = getDirection(path[0], path[1]);
        this.plannedFoodPath = path.length > 2 ? path.slice(1) : null;
        return this.nextDirection;
    }

    boardKey(board) {
        return board.direction + ":" + board.snake.map(cell => cell.y * board.width + cell.x).join(",");
    }

    findSafeFoodPath(board) {
        const [head] = board.snake;
        let best = null;
        for (const neighbor of getNeighbors(head)) {
            const first = this.simulateMove(board, neighbor);
            // Adjacent food was checked already, including the moving-body escape.
            if (!first.moved || sameCell(neighbor, board.food)) continue;

            const nextBoard = first.state;
            const path = this.findPath(nextBoard.snake, neighbor, board.food, true,
                next => this.simulateMove(nextBoard, next).moved);
            if (!path || (best && path.length + 1 >= best.length)) continue;

            const complete = [head, ...path];
            const afterFood = this.simulatePath(board, complete, this.visitedBoards);
            if (afterFood && (afterFood.won || this.findTailPath(afterFood))) best = complete;
        }
        return best;
    }

    hasFoodEscape(board) {
        return Boolean(this.findTailPath(board) || this.searchMovingBody(board, board.snake.at(-1), true));
    }

    searchMovingBody(board, goal, escape = false) {
        // Keep near-goal states at each depth. The cap protects the browser tick budget.
        const depthLimit = 28;
        const visited = new Set([this.boardKey(board)]);
        let layer = [{ state: board, parent: null }];
        for (let depth = 0; depth < depthLimit && layer.length; depth++) {
            const nextLayer = [];
            for (const node of layer) {
                this.searchNodes++;
                for (const head of getNeighbors(node.state.snake[0])) {
                    const distance = manhattanDistance(head, goal);
                    if (distance >= depthLimit - depth) continue;
                    const result = this.simulateMove(node.state, head);
                    if (!result.moved) continue;
                    const next = { state: result.state, parent: node, distance };
                    if (distance === 0 || (!escape && result.state.score > board.score)) {
                        if (result.state.won || this.findTailPath(result.state)) {
                            const path = [];
                            for (let step = next; step; step = step.parent) path.push(step.state.snake[0]);
                            return path.reverse();
                        }
                        continue;
                    }
                    const key = this.boardKey(result.state);
                    if (visited.has(key) || (!escape && this.visitedBoards.has(key))) continue;
                    visited.add(key);
                    nextLayer.push(next);
                }
            }
            nextLayer.sort((a, b) => a.distance - b.distance);
            layer = nextLayer.slice(0, 8);
        }
        return null;
    }

    findBestSurvivalMove(board) {
        const [head] = board.snake;
        const candidates = [];
        for (const neighbor of getNeighbors(head)) {
            const result = this.simulateMove(board, neighbor);
            // Growth that failed the escape test is never used as a survival move.
            if (!result.moved || result.state.score > board.score ||
                this.visitedBoards.has(this.boardKey(result.state))) continue;

            candidates.push({
                path: [head, neighbor],
                canReachTail: Boolean(this.findTailPath(result.state)),
                growthOptions: this.countGrowthOptions(result.state),
                entersTail: sameCell(neighbor, board.snake.at(-1)),
                reachableArea: this.calculateReachableArea(result.state.snake, neighbor),
                distanceToFood: manhattanDistance(neighbor, board.food)
            });
        }

        candidates.sort((a, b) => Number(b.canReachTail) - Number(a.canReachTail)
            || b.growthOptions - a.growthOptions || Number(a.entersTail) - Number(b.entersTail)
            || b.reachableArea - a.reachableArea || a.distanceToFood - b.distanceToFood);
        return candidates[0]?.path ?? null;
    }

    countGrowthOptions(board) {
        const tail = board.snake.at(-1);
        let options = 0;
        for (const next of getNeighbors(board.snake[0])) {
            // Simulate a pickup here so the real transition keeps the tail in place.
            const growth = this.simulateMove({ ...board, food: next, foods: undefined }, next);
            if (!growth.moved) continue;
            if (growth.state.won || getNeighbors(next).some(exit =>
                !sameCell(exit, tail) && this.simulateMove(growth.state, exit).moved)) {
                options++;
            }
        }
        return options;
    }

    findTailPath(board) {
        const path = this.findPath(
            board.snake,
            board.snake[0],
            board.snake.at(-1),
            true,
            next => this.simulateMove(board, next).moved
        );
        if (!path || path.length < 2) return null;
        const escaped = this.simulatePath(board, path);
        if (!escaped) return null;
        const canContinue = escaped.won || getNeighbors(escaped.snake[0]).some(
            next => this.simulateMove(escaped, next).moved
        );
        return canContinue ? path : null;
    }

    simulateMove(board, nextHead) {
        const head = board.snake[0];
        const direction = head && nextHead ? getDirection(head, nextHead) : null;
        return transitionSnakeMove(board, direction);
    }

    simulatePath(board, path, avoid = null) {
        let state = board;
        for (let index = 1; index < path.length; index++) {
            const result = this.simulateMove(state, path[index]);
            if (!result.moved) {
                return null;
            }
            if (avoid) {
                const grew = result.state.score > board.score;
                if (grew ? index < path.length - 1 : avoid.has(this.boardKey(result.state))) {
                    return null;
                }
            }
            state = result.state;
        }
        return state;
    }

    /**
     * BFS pathfinding.
     */
    findPath(
        snakeState,
        start,
        target,
        allowTail,
        canStartWith
    ) {

        const queue = [];

        let queueIndex = 0;

        const visited =
            new Set();

        const parent =
            new Map();

        const blocked =
            new Set();


        /*
         * Mark snake body as blocked.
         */
        for (
            const segment
            of snakeState
        ) {

            blocked.add(
                positionKey(
                    segment.x,
                    segment.y
                )
            );
        }


        /*
         * Head is always searchable.
         */
        blocked.delete(
            positionKey(
                start.x,
                start.y
            )
        );


        /*
         * Tail can be entered because it normally
         * moves away during the next movement.
         */
        if (
            allowTail &&
            snakeState.length > 0
        ) {

            const tail =
                snakeState[
                    snakeState.length - 1
                ];

            blocked.delete(
                positionKey(
                    tail.x,
                    tail.y
                )
            );
        }


        const startKey =
            positionKey(
                start.x,
                start.y
            );

        const targetKey =
            positionKey(
                target.x,
                target.y
            );


        queue.push(start);

        visited.add(startKey);

        parent.set(
            startKey,
            null
        );


        while (
            queueIndex <
            queue.length
        ) {

            const current =
                queue[queueIndex];

            queueIndex += 1;

            this.searchNodes += 1;


            const currentKey =
                positionKey(
                    current.x,
                    current.y
                );


            if (
                currentKey ===
                targetKey
            ) {

                return this.reconstructPath(
                    parent,
                    targetKey,
                    start
                );
            }


            const neighbors =
                getNeighbors(
                    current
                );


            for (
                const neighbor
                of neighbors
            ) {

                if (
                    !isInsideBoard(
                        neighbor, this.width, this.height
                    )
                ) {
                    continue;
                }


                const neighborKey =
                    positionKey(
                        neighbor.x,
                        neighbor.y
                    );


                if (
                    visited.has(
                        neighborKey
                    )
                ) {
                    continue;
                }


                if (
                    blocked.has(
                        neighborKey
                    )
                ) {
                    continue;
                }

                if (currentKey === startKey && canStartWith && !canStartWith(neighbor)) {
                    continue;
                }

                visited.add(
                    neighborKey
                );


                parent.set(
                    neighborKey,
                    currentKey
                );


                queue.push(
                    neighbor
                );
            }
        }


        return null;
    }


    /**
     * Calculate how many cells can be reached
     * from the current head.
     */
    calculateReachableArea(
        snakeState,
        start
    ) {

        const blocked =
            new Set();


        /*
         * Keep tail available because it
         * will normally move.
         */
        for (
            let i = 0;
            i < snakeState.length - 1;
            i++
        ) {

            const segment =
                snakeState[i];

            blocked.add(
                positionKey(
                    segment.x,
                    segment.y
                )
            );
        }


        const startKey =
            positionKey(
                start.x,
                start.y
            );


        const queue = [
            start
        ];

        const visited =
            new Set([
                startKey
            ]);


        let index = 0;


        while (
            index < queue.length
        ) {

            const current =
                queue[index];

            index += 1;


            const neighbors =
                getNeighbors(
                    current
                );


            for (
                const neighbor
                of neighbors
            ) {

                if (
                    !isInsideBoard(
                        neighbor, this.width, this.height
                    )
                ) {
                    continue;
                }


                const key =
                    positionKey(
                        neighbor.x,
                        neighbor.y
                    );


                if (
                    visited.has(key)
                ) {
                    continue;
                }


                if (
                    blocked.has(key)
                ) {
                    continue;
                }


                visited.add(key);

                queue.push(
                    neighbor
                );
            }
        }


        return visited.size;
    }


    /**
     * Reconstruct BFS path.
     */
    reconstructPath(
        parent,
        targetKey,
        start
    ) {

        const reversedPath = [];

        let currentKey =
            targetKey;


        while (
            currentKey !== null
        ) {

            const [x, y] =
                currentKey
                    .split(",")
                    .map(Number);


            reversedPath.push({
                x,
                y
            });


            currentKey =
                parent.get(
                    currentKey
                );
        }


        reversedPath.reverse();


        if (
            reversedPath.length === 0 ||
            !sameCell(
                reversedPath[0],
                start
            )
        ) {
            return null;
        }


        return reversedPath;
    }


    /**
     * Get neighboring cells.
     */
    // getNeighbors(cell) {

    //     return [
    //         {
    //             x: cell.x + 1,
    //             y: cell.y
    //         },

    //         {
    //             x: cell.x - 1,
    //             y: cell.y
    //         },

    //         {
    //             x: cell.x,
    //             y: cell.y + 1
    //         },

    //         {
    //             x: cell.x,
    //             y: cell.y - 1
    //         }
    //     ];
    // }


    /**
     * Convert two adjacent cells
     * into a direction.
     */
    // getDirection(
    //     from,
    //     to
    // ) {

    //     const dx =
    //         to.x - from.x;

    //     const dy =
    //         to.y - from.y;


    //     if (
    //         dx === 1 &&
    //         dy === 0
    //     ) {
    //         return "RIGHT";
    //     }


    //     if (
    //         dx === -1 &&
    //         dy === 0
    //     ) {
    //         return "LEFT";
    //     }


    //     if (
    //         dx === 0 &&
    //         dy === 1
    //     ) {
    //         return "DOWN";
    //     }


    //     if (
    //         dx === 0 &&
    //         dy === -1
    //     ) {
    //         return "UP";
    //     }


    //     return null;
    // }


    /**
     * Get snake head.
     */
    getSnakeHead() {

        if (
            !Array.isArray(
                this.snake
            ) ||
            this.snake.length === 0
        ) {
            return null;
        }


        return {
            x: this.snake[0].x,
            y: this.snake[0].y
        };
    }


    /**
     * Get food.
     */
    getFood() {

        if (!this.food) {
            return null;
        }


        return {
            x: this.food.x,
            y: this.food.y
        };
    }


    /**
     * Get board width.
     */
    getBoardWidth() {

        if (
            Number.isInteger(
                this.boardWidth
            )
        ) {
            return this.boardWidth;
        }


        return 20;
    }


    /**
     * Get board height.
     */
    getBoardHeight() {

        if (
            Number.isInteger(
                this.boardHeight
            )
        ) {
            return this.boardHeight;
        }


        return 20;
    }


    /**
     * Validate board.
     */
    validateBoard() {

        if (
            !Number.isInteger(
                this.width
            ) ||
            this.width <= 0
        ) {
            throw new Error(
                `Invalid board width: ${this.width}`
            );
        }


        if (
            !Number.isInteger(
                this.height
            ) ||
            this.height <= 0
        ) {
            throw new Error(
                `Invalid board height: ${this.height}`
            );
        }
    }


    /**
     * Check board boundaries.
     */
    // isInsideBoard(cell) {

    //     return (
    //         cell.x >= 0 &&
    //         cell.x < this.width &&
    //         cell.y >= 0 &&
    //         cell.y < this.height
    //     );
    // }


    /**
     * Compare cells.
     */
    // sameCell(a, b) {

    //     return (
    //         a.x === b.x &&
    //         a.y === b.y
    //     );
    // }


    /**
     * Manhattan distance.
     */
    // manhattanDistance(
    //     a,
    //     b
    // ) {

    //     return (
    //         Math.abs(a.x - b.x) +
    //         Math.abs(a.y - b.y)
    //     );
    // }


    /**
     * Cell key.
     */
    // positionKey(
    //     x,
    //     y
    // ) {

    //     return `${x},${y}`;
    // }


    /**
     * Return current Safe BFS path.
     */
    getPath() {

        return this.path.map(
            cell => ({
                x: cell.x,
                y: cell.y
            })
        );
    }


    /**
     * Strategy name.
     */
    getName() {

        return "Safe BFS";
    }


    /**
     * Search statistics.
     */
    getSearchNodes() {

        return this.searchNodes;
    }

    getDecisionInfo() {
        return { message: this.decisionMessage };
    }


    /**
     * Reset AI state.
     */
    reset() {

        this.path = [];
        this.nextDirection = null;
        this.searchNodes = 0;
        this.visitedBoards = new Set();
        this.plannedFoodPath = null;
        this.foodKey = null;
        this.decisionMessage = null;
    }
}
