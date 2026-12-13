"use strict";

const SNAKE_BOARD_THEMES = Object.freeze({
    arcade: { label: "Arcade green", board: "#101719", grid: "#1b2728", body: "#84ce68",
        outline: "#274e3b", head: "#d8ff92", tail: "#69b98b", eyes: "#18291f", food: "#ff876e" },
    ocean: { label: "Deep ocean", board: "#0b1426", grid: "#1b304a", body: "#46bdeb",
        outline: "#184f72", head: "#c3f6ff", tail: "#5d8cdc", eyes: "#10213d", food: "#ffae61" },
    sunset: { label: "Desert sunset", board: "#23151b", grid: "#3b2531", body: "#f18a54",
        outline: "#793b38", head: "#ffe0a2", tail: "#d16c80", eyes: "#3f202b", food: "#69efdb" },
    violet: { label: "Electric violet", board: "#181326", grid: "#302548", body: "#ad86f8",
        outline: "#4c367d", head: "#ede0ff", tail: "#8374d7", eyes: "#231638", food: "#f7df6c" }
});

function renderSnakeBoard(ctx, board, size, cellSize, overlay, palette = SNAKE_BOARD_THEMES.arcade) {
    if (!size) {
        return;
    }

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = palette.board;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";

    for (let index = 1; index < board.width; index++) {
        const position = Math.round(index * cellSize) + 0.5;
        ctx.beginPath();
        ctx.moveTo(position, 0);
        ctx.lineTo(position, size);
        ctx.moveTo(0, position);
        ctx.lineTo(size, position);
        ctx.stroke();
    }

    if (overlay?.cells.length > 1) {
        drawSnakeRoute(ctx, overlay, cellSize);
    }

    for (const food of board.foods ?? (board.food ? [board.food] : [])) {
        drawSnakeFood(ctx, food, cellSize, palette);
    }

    drawSnake(ctx, board.snake, cellSize, palette);
}

function drawSnakeRoute(ctx, { cells, closed, style }, cellSize) {
    const defaultStyle = closed
        ? { strokeStyle: "rgba(155, 214, 255, 0.35)", lineWidth: 1.5 }
        : { strokeStyle: "rgba(255, 214, 102, 0.8)", lineWidth: 2.5 };
    ctx.save();
    ctx.strokeStyle = (style ?? defaultStyle).strokeStyle;
    ctx.lineWidth = (style ?? defaultStyle).lineWidth;
    if (!closed) {
        ctx.setLineDash([cellSize * 0.25, cellSize * 0.2]);
    }
    ctx.beginPath();
    const first = cells[0];
    ctx.moveTo((first.x + 0.5) * cellSize, (first.y + 0.5) * cellSize);
    for (let index = 1; index < cells.length; index++) {
        const cell = cells[index];
        ctx.lineTo((cell.x + 0.5) * cellSize, (cell.y + 0.5) * cellSize);
    }
    if (closed) {
        ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
}

function drawSnake(ctx, snake, size, palette = SNAKE_BOARD_THEMES.arcade) {
    const [head, neck] = snake;
    if (!head) {
        return;
    }

    if (snake.length > 2) {
        ctx.beginPath();
        ctx.moveTo((head.x + 0.5) * size, (head.y + 0.5) * size);
        for (let index = 1; index < snake.length - 1; index++) {
            const { x, y } = snake[index];
            ctx.lineTo((x + 0.5) * size, (y + 0.5) * size);
        }
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = size * 0.72;
        ctx.strokeStyle = palette.outline;
        ctx.stroke();
        ctx.lineWidth = size * 0.58;
        ctx.strokeStyle = palette.body;
        ctx.stroke();
    }

    if (neck) {
        drawSnakeTail(ctx, snake.at(-1), snake.at(-2), size, palette);
    }
    drawSnakeHead(ctx, head, neck, size, palette);
}

function drawSnakeHead(ctx, head, neck, size, palette) {
    const dx = neck ? head.x - neck.x : 1;
    const dy = neck ? head.y - neck.y : 0;
    const x = (head.x + 0.5) * size;
    const y = (head.y + 0.5) * size;
    const angle = Math.atan2(dy, dx);

    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.43, size * 0.38, angle, 0, 2 * Math.PI);
    ctx.fillStyle = palette.head;
    ctx.fill();
    ctx.lineWidth = size * 0.075;
    ctx.strokeStyle = palette.outline;
    ctx.stroke();

    ctx.fillStyle = palette.eyes;
    for (const side of [-1, 1]) {
        const ahead = size * 0.17;
        const across = side * size * 0.17;
        ctx.beginPath();
        ctx.arc(x + dx * ahead - dy * across, y + dy * ahead + dx * across,
            size * 0.07, 0, 2 * Math.PI);
        ctx.fill();
    }
}

function drawSnakeTail(ctx, tip, base, size, palette) {
    const dx = tip.x - base.x;
    const dy = tip.y - base.y;
    const x = (base.x + 0.5) * size;
    const y = (base.y + 0.5) * size;
    const width = size * 0.26;

    ctx.beginPath();
    ctx.moveTo(x - dy * width, y + dx * width);
    ctx.quadraticCurveTo(x + dx * size - dy * width, y + dy * size + dx * width,
        x + dx * size * 1.14, y + dy * size * 1.14);
    ctx.quadraticCurveTo(x + dx * size + dy * width, y + dy * size - dx * width,
        x + dy * width, y - dx * width);
    ctx.closePath();
    ctx.lineWidth = size * 0.065;
    ctx.strokeStyle = palette.outline;
    ctx.stroke();
    ctx.fillStyle = palette.tail;
    ctx.fill();
}

function drawSnakeFood(ctx, cell, size, palette) {
    const x = (cell.x + 0.5) * size;
    const y = (cell.y + 0.5) * size;
    const radius = size * 0.32;
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius, y);
    ctx.lineTo(x, y + radius);
    ctx.lineTo(x - radius, y);
    ctx.lineTo(x, y - radius);
    ctx.fillStyle = palette.food;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y - radius * 0.28, size * 0.07, 0, 2 * Math.PI);
    ctx.fillStyle = "#ffe1c3";
    ctx.fill();
}
