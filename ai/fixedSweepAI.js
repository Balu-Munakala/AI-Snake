"use strict";

class FixedSweepAI extends CellTreeAI {
    initialize() {
        super.initialize();
        this.baseCycle = this.buildSweepCycle();
        this.reset();
        this.validateCycle();
    }

    getCycle() {
        return this.cycle.map(cell => ({ ...cell }));
    }

    getShortcutLimit(size) {
        return size / 2;
    }

    acceptShortcutPlan() {
        return true;
    }

    shouldPlanShortcut() {
        return true;
    }

    getNextDirection() {
        const board = this.config.snapshot;
        if (!board?.food || board.done) return null;
        const head = board.snake[0];
        const size = this.cycle.length;
        const indexOf = cell => this.positionToIndex.get(positionKey(cell.x, cell.y));
        const index = indexOf(head);
        const successor = this.cycle[(index + 1) % size];
        if (board.snake.length >= this.getShortcutLimit(size)) {
            return getDirection(head, successor);
        }

        const forward = cell => (indexOf(cell) - index + size) % size;
        let food = board.food;
        for (const candidate of board.foods ?? []) {
            if (forward(candidate) < forward(food)) food = candidate;
        }

        const key = positionKey(food.x, food.y);
        if (key !== this.foodKey || this.path.length < 2 || !sameCell(head, this.path[0])) {
            this.foodKey = key;
            const distance = forward(food);
            const path = this.shouldPlanShortcut(board, food, distance)
                ? this.plan({ ...board, food }).path : [];
            this.path = path.length && this.acceptShortcutPlan(board, path, food, distance) ? path : [];
        }
        const next = this.path[1] ?? successor;
        this.path = this.path.slice(1);
        return getDirection(head, next);
    }
}
