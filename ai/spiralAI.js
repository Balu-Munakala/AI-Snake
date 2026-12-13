"use strict";

function buildSpiralCycle(width, height) {
    const connections = new Set();
    let previous;
    function visit(x, y) {
        if (previous) {
            const direction = previous.y === y ? "right" : "below";
            connections.add(`${Math.min(previous.x, x)}:${Math.min(previous.y, y)}:${direction}`);
        }
        previous = { x, y };
    }

    let left = 0, top = 0, right = width / 2 - 1, bottom = height / 2 - 1;
    while (left <= right && top <= bottom) {
        for (let x = left; x <= right; x++) visit(x, top);
        top++;
        for (let y = top; y <= bottom; y++) visit(right, y);
        right--;
        if (top <= bottom) {
            for (let x = right; x >= left; x--) visit(x, bottom);
            bottom--;
        }
        if (left <= right) {
            for (let y = bottom; y >= top; y--) visit(left, y);
            left++;
        }
    }

    return buildTileLoop(width, height,
        (x, y) => connections.has(`${x}:${y}:right`),
        (x, y) => connections.has(`${x}:${y}:below`));
}

class SpiralAI extends FixedSweepAI {
    buildSweepCycle() {
        return buildSpiralCycle(this.width, this.height);
    }
}
