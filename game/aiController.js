"use strict";

class AIController {
    constructor(registry) {
        this.registry = registry;
        this.activeId = null;
        this.strategy = null;
        this.pendingId = null;
        this.cycle = [];
        this.decisionBoard = null;
    }

    request(id) {
        if (!this.registry.hasStrategy(id)) {
            return { error: "Unknown strategy." };
        }
        this.pendingId = id === this.activeId ? null : id;
        return {};
    }

    applyPending(board, newRun = false) {
        if (this.pendingId === null) {
            return null;
        }

        const id = this.pendingId;
        this.pendingId = null;
        try {
            const snapshot = structuredClone(board);
            const candidate = this.registry.create(id, this.createConfig(structuredClone(snapshot)));
            candidate.initialize();
            const activationBoard = newRun
                ? candidate.getInitialBoard?.(snapshot) ?? snapshot
                : snapshot;
            const error = candidate.getActivationError?.(activationBoard);
            if (error) {
                return { id, error };
            }
            const cycle = candidate.getCycle?.() ?? [];
            this.strategy = candidate;
            this.activeId = id;
            this.cycle = cycle;
            return { id };
        } catch (error) {
            return { id, error: error instanceof Error ? error.message : String(error) };
        }
    }

    createConfig(board) {
        // Strategies read one detached snapshot for the duration of a decision.
        const controller = this;
        return {
            boardWidth: board.width,
            boardHeight: board.height,
            get snapshot() { return controller.decisionBoard ?? board; },
            get snake() { return this.snapshot.snake; },
            get food() { return this.snapshot.food; }
        };
    }

    decide(board) {
        try {
            this.decisionBoard = structuredClone(board);
            const direction = this.strategy.getNextDirection();
            if (direction == null) {
                const hasLegalMove = Object.keys(SNAKE_DIRECTIONS).some(
                    action => transitionSnakeMove(board, action).moved
                );
                if (!hasLegalMove) {
                    return { kind: "no-legal-move", message: "No legal move is available." };
                }
                return {
                    kind: "no-path",
                    message: this.strategy.getDecisionInfo?.()?.message ?? (this.cycle.length
                        ? "The strategy found no move. A legal move is available."
                        : "No route to food found. A legal move is available.")
                };
            }
            const { reason, moved } = transitionSnakeMove(board, direction);
            if (moved) {
                return { kind: "move", direction };
            }
            if (reason === "body" || reason === "wall") {
                return { kind: "collision", direction, reason };
            }
            return { kind: "invalid", message: `The strategy returned an invalid move (${reason}).` };
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            return { kind: "error", message: `The strategy failed: ${detail}` };
        } finally {
            this.decisionBoard = null;
        }
    }
}
