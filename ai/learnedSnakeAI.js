"use strict";

class LearnedSnakeAI extends HamiltonianAI {
    initialize() {
        super.initialize();
        this.values = this.config.values ?? LEARNED_SNAKE_VALUES;
        this.reset();
    }

    reset() {
        this.previewBoard = null;
        this.path = [];
    }

    getCycle() {
        return [];
    }

    getPath(board = this.config.snapshot) {
        if (!board || board.done || !board.snake.length) {
            return [];
        }
        if (board === this.previewBoard) {
            return this.path;
        }

        this.previewBoard = board;
        this.path = [board.snake[0]];
        let preview = board;
        for (let step = 0; step < 8; step++) {
            const decision = this.bestCandidate(this.candidates(preview));
            if (!decision) {
                break;
            }
            const move = transitionSnakeMove(preview, decision.direction);
            preview = move.state;
            this.path.push(preview.snake[0]);
            // The real board may spawn a new apple after this move.
            if (move.reason !== "moved") {
                break;
            }
        }
        return this.path;
    }

    getNextDirection() {
        return this.bestCandidate(this.candidates(this.config.snapshot))?.direction ?? null;
    }

    candidates(board) {
        if (!board?.food || board.done) {
            return [];
        }

        const head = board.snake[0];
        const indexOf = cell => this.positionToIndex.get(positionKey(cell.x, cell.y));
        const size = this.cycle.length;
        const headIndex = indexOf(head);
        const forward = cell => (indexOf(cell) - headIndex + size) % size;
        const foodDistance = forward(board.food);
        const tailDistance = forward(board.snake.at(-1));
        const reserve = Math.floor(size * 0.04);
        const fullness = Math.min(3, Math.floor(4 * board.snake.length / size));
        const distance = manhattanDistance(head, board.food);
        const candidates = [];

        for (const nextHead of getNeighbors(head)) {
            const advance = forward(nextHead);
            // A shortcut stays on the forward arc toward the food and cannot jump over the tail.
            // A jump back to the cycle predecessor would make the next cycle step a reversal.
            if (!(advance > 0 && advance < size - 1 && advance <= foodDistance && advance <= tailDistance)) {
                continue;
            }
            // Retain some forward room after a shortcut so the next pickup has room to replan.
            if (advance > 1 && tailDistance - advance < reserve) {
                continue;
            }
            const direction = getDirection(head, nextHead);
            if (!transitionSnakeMove(board, direction).moved) {
                continue;
            }
            const remaining = manhattanDistance(nextHead, board.food);
            const jump = advance === 1 ? 0 : advance < size / 8 ? 1 : 2;
            const room = tailDistance - advance < size / 8 ? 0 : 1;
            const key = [fullness, Math.min(3, Math.floor(distance / 3)), remaining - distance, jump, room].join(":");
            const prior = 0.6 * Math.log2(advance) + 0.4 * (distance - remaining);
            candidates.push({ direction, head: nextHead, key, prior });
        }
        return candidates;
    }

    value({ key, prior }) {
        return prior + Math.max(-0.6, Math.min(0.6, this.values[key] ?? 0));
    }

    bestCandidate(candidates) {
        let best;
        for (const candidate of candidates) {
            if (!best || this.value(candidate) > this.value(best)) {
                best = candidate;
            }
        }
        return best;
    }
}
