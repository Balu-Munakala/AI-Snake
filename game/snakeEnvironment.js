"use strict";

class SnakeEnvironment {
    constructor(config = {}) {
        this.width = config.width ?? 20;
        this.height = config.height ?? 20;
        if (![this.width, this.height].every(size => Number.isInteger(size) && size >= 2)) {
            throw new RangeError("Snake board dimensions must be integers of at least 2.");
        }
        this.random = config.random ?? Math.random;
        this.foodCount = config.foodCount ?? 1;
        if (!Number.isInteger(this.foodCount) || this.foodCount < 1) {
            throw new RangeError("Food count must be a positive integer.");
        }
        this.snake = [];
        this.food = null;
        this.foods = [];
        this.direction = "RIGHT";
        this.score = 0;
        this.done = false;
        this.won = false;
    }

    getInitialBoard() {
        const x = Math.max(2, Math.floor(this.width / 2));
        const y = Math.floor(this.height / 2);
        const snake = this.width === 2
            ? [{ x: 1, y }, { x: 0, y }, { x: 0, y: y - 1 }]
            : [{ x, y }, { x: x - 1, y }, { x: x - 2, y }];
        return { width: this.width, height: this.height, snake, food: null,
            direction: "RIGHT", score: 0, done: false, won: false };
    }

    reset(board = this.getInitialBoard()) {
        const foods = this.refillFood(board.snake);
        Object.assign(this, board, { food: foods[0] ?? null, foods });
        return this.getState();
    }

    getState() {
        return {
            width: this.width,
            height: this.height,
            snake: this.snake.map(segment => ({ ...segment })),
            food: this.food ? { ...this.food } : null,
            ...(this.foodCount > 1 ? { foods: this.foods.map(cell => ({ ...cell })) } : {}),
            direction: this.direction,
            score: this.score,
            done: this.done,
            won: this.won
        };
    }

    step(action) {
        const board = this.getState();
        const { state, reward, reason, moved = false } = transitionSnakeMove(board, action);
        if (reason === "ate") {
            const foods = this.refillFood(state.snake, state.foods);
            state.food = foods[0] ?? null;
            if (this.foodCount > 1) state.foods = foods;
        }
        if (state !== board) {
            Object.assign(this, state);
        }
        return { state: this.getState(), reward, reason, moved, done: this.done, won: this.won };
    }

    refillFood(snake, existing = []) {
        const occupied = new Set(snake.map(({ x, y }) => positionKey(x, y)));
        for (const { x, y } of existing) occupied.add(positionKey(x, y));
        const freeCells = [];
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (!occupied.has(positionKey(x, y))) {
                    freeCells.push({ x, y });
                }
            }
        }

        const foods = [...existing];
        while (foods.length < this.foodCount && freeCells.length) {
            const sample = this.random();
            if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
                throw new RangeError("Snake random source must return a number in [0, 1).");
            }
            foods.push(freeCells.splice(Math.floor(sample * freeCells.length), 1)[0]);
        }
        return foods;
    }
}
