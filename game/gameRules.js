"use strict";

const SNAKE_DIRECTIONS = Object.freeze({
    UP: Object.freeze({ x: 0, y: -1 }),
    DOWN: Object.freeze({ x: 0, y: 1 }),
    LEFT: Object.freeze({ x: -1, y: 0 }),
    RIGHT: Object.freeze({ x: 1, y: 0 })
});

function isSnakeDirection(direction) {
    return typeof direction === "string" && Object.hasOwn(SNAKE_DIRECTIONS, direction);
}

function isReverseSnakeDirection(current, next) {
    const a = SNAKE_DIRECTIONS[current];
    const b = SNAKE_DIRECTIONS[next];
    return a.x + b.x === 0 && a.y + b.y === 0;
}

// Simulate one move without mutating the board or spawning random food.
function transitionSnakeMove(board, direction) {
    if (board.done) {
        return { state: board, reward: 0, reason: "already-ended" };
    }
    if (!board.snake.length) {
        return { state: board, reward: -1, reason: "not-started" };
    }
    if (!isSnakeDirection(direction)) {
        return { state: board, reward: -1, reason: "invalid-direction" };
    }
    if (isReverseSnakeDirection(board.direction, direction)) {
        return { state: board, reward: -1, reason: "reversal" };
    }

    const { x, y } = board.snake[0];
    const vector = SNAKE_DIRECTIONS[direction];
    const head = { x: x + vector.x, y: y + vector.y };
    const foods = board.foods ?? (board.food ? [board.food] : []);
    const ate = foods.some(food => sameCell(head, food));
    const body = ate ? board.snake : board.snake.slice(0, -1);
    const hitsWall = !isInsideBoard(head, board.width, board.height);
    const hitsBody = body.some(segment => sameCell(segment, head));

    if (hitsWall || hitsBody) {
        return {
            state: { ...board, direction, done: true },
            reward: -1,
            reason: hitsWall ? "wall" : "body"
        };
    }

    const snake = [head, ...body];
    const won = ate && snake.length === board.width * board.height;
    const remaining = ate ? foods.filter(food => !sameCell(head, food)) : foods;
    return {
        state: {
            ...board,
            snake,
            direction,
            food: remaining[0] ?? null,
            ...(board.foods ? { foods: remaining } : {}),
            score: board.score + Number(ate),
            done: won,
            won
        },
        reward: won ? 10 : ate ? 1 : -0.01,
        moved: true,
        reason: won ? "victory" : ate ? "ate" : "moved"
    };
}
