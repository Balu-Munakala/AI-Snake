"use strict";

class LaneSweepAI extends FixedSweepAI {
    getShortcutLimit(size) {
        return Math.ceil(size * 0.75);
    }

    shouldPlanShortcut(board, food, cycleDistance) {
        return board.snake.length < this.cycle.length / 2 ||
            (cycleDistance > board.width && manhattanDistance(board.snake[0], food) <= 2);
    }

    acceptShortcutPlan(board, path, food, cycleDistance) {
        if (board.snake.length < this.cycle.length / 2) return true;
        // In the crowded phase, only leave the lane for nearby food and skip at least a lane's worth of moves.
        const moves = path.length - 1;
        return moves <= 2 && cycleDistance - moves >= board.width && sameCell(path.at(-1), food);
    }

    buildSweepCycle() {
        // Sweep horizontal lanes. The first column stays open as the return lane.
        const cycle = [{ x: 0, y: 0 }];
        for (let y = 0; y < this.height; y++) {
            for (let lane = 1; lane < this.width; lane++) {
                const x = y % 2 === 0 ? lane : this.width - lane;
                cycle.push({ x, y });
            }
        }
        for (let y = this.height - 1; y > 0; y--) {
            cycle.push({ x: 0, y });
        }
        return cycle;
    }
}
