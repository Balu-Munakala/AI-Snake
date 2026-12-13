"use strict";

class GameManager {
    constructor(options = {}) {
        this.game = options.game || null;

        this.restartDelay = Number.isFinite(options.restartDelay)
            ? options.restartDelay
            : 1000;
        this.victoryRestartDelay = options.victoryRestartDelay ?? this.restartDelay;

        this.autoRestart = options.autoRestart !== false;

        this.stats = {
            gamesPlayed: 0,
            gamesWon: 0,
            gamesLost: 0,
            gamesAbandoned: 0,

            currentScore: 0,
            bestScore: 0,

            currentSnakeLength: 0,
            bestSnakeLength: 0,

            currentFoodEaten: 0,
            totalFoodEaten: 0,

            currentGameTime: 0,
            totalPlayTime: 0,
            bestGameTime: 0,

            startedAt: null
        };

        this.currentGameNumber = 0;
        this.restartTimeoutId = null;
        this.running = false;

        this.listeners = {
            gameStart: [],
            gameEnd: [],
            statsUpdate: []
        };
    }

    /*
     * ---------------------------------------------------------
     * INITIALIZATION
     * ---------------------------------------------------------
     */

    initialize(game) {
        if (game) {
            this.game = game;
        }

        this.validateGame();

        this.running = false;
        this.currentGameNumber = 0;

        this.resetStats();

        console.log("GameManager initialized.");
    }

    validateGame() {
        if (!this.game) {
            throw new Error(
                "GameManager requires a reference to the Snake game."
            );
        }

        if (!Array.isArray(this.game.snake)) {
            throw new Error(
                "GameManager expected game.snake to be an array."
            );
        }
    }

    /*
     * ---------------------------------------------------------
     * GAME LIFECYCLE
     * ---------------------------------------------------------
     */

    startGame() {
        if (this.running) {
            return;
        }

        this.clearRestartTimer();

        this.currentGameNumber += 1;

        this.stats.gamesPlayed += 1;

        this.stats.currentScore = 0;
        this.stats.currentFoodEaten = 0;
        this.stats.currentSnakeLength = this.getSnakeLength();
        this.stats.currentGameTime = 0;

        this.stats.startedAt = performance.now();

        this.running = true;

        this.emit("gameStart", this.getSnapshot());

        this.emitStats();

        console.log(
            `Game #${this.currentGameNumber} started.`
        );
    }

    endGame(won = false) {
        if (!this.finalizeRun(won)) {
            return;
        }

        if (this.autoRestart) {
            this.scheduleRestart(won ? this.victoryRestartDelay : this.restartDelay);
        }
    }

    finalizeRun(won) {
        if (!this.running) {
            return false;
        }

        this.freezeActiveTime();
        this.updateCurrentGameStats();
        this.stats.totalPlayTime += this.stats.currentGameTime;
        this.stats.totalFoodEaten += this.stats.currentFoodEaten;
        this.running = false;

        if (won === null) {
            this.stats.gamesAbandoned += 1;
        } else {
            this.stats[won ? "gamesWon" : "gamesLost"] += 1;
            this.updateBestStats();
        }

        this.emit("gameEnd", {
            won,
            abandoned: won === null,
            gameNumber: this.currentGameNumber,
            stats: this.getSnapshot()
        });

        this.emitStats();
        return true;
    }

    scheduleRestart(delay = this.restartDelay) {
        this.clearRestartTimer();

        this.restartTimeoutId = setTimeout(() => {
            this.restartTimeoutId = null;

            if (!this.game) {
                return;
            }

            this.restartGame();
        }, delay);
    }

    restartGame() {
        if (!this.game) {
            return;
        }

        /*
         * The actual Snake game is responsible for resetting
         * its own snake, food, direction, score, etc.
         */
        if (typeof this.game.reset === "function") {
            this.game.reset();
        }

        if (typeof this.game.start === "function") {
            this.game.start();
        }
    }

    stop() {
        this.clearRestartTimer();
        this.finalizeRun(null);
    }

    pause() {
        this.freezeActiveTime();
    }

    resume() {
        if (this.running && this.stats.startedAt === null) {
            this.stats.startedAt = performance.now();
        }
    }

    freezeActiveTime() {
        if (this.stats.startedAt !== null) {
            this.stats.currentGameTime = this.getCurrentGameTime();
            this.stats.startedAt = null;
        }
    }

    /*
     * ---------------------------------------------------------
     * STATISTICS
     * ---------------------------------------------------------
     */

    update() {
        if (!this.running) {
            return;
        }

        this.updateCurrentGameStats();

        this.emitStats();
    }

    updateCurrentGameStats() {
        this.stats.currentScore = this.getScore();

        this.stats.currentFoodEaten =
            this.getScore();

        this.stats.currentSnakeLength =
            this.getSnakeLength();
    }

    updateBestStats() {
        if (
            this.stats.currentScore >
            this.stats.bestScore
        ) {
            this.stats.bestScore =
                this.stats.currentScore;
        }

        if (
            this.stats.currentSnakeLength >
            this.stats.bestSnakeLength
        ) {
            this.stats.bestSnakeLength =
                this.stats.currentSnakeLength;
        }

        if (
            this.stats.currentGameTime >
            this.stats.bestGameTime
        ) {
            this.stats.bestGameTime =
                this.stats.currentGameTime;
        }
    }

    resetStats() {
        this.stats = {
            gamesPlayed: 0,
            gamesWon: 0,
            gamesLost: 0,
            gamesAbandoned: 0,

            currentScore: 0,
            bestScore: 0,

            currentSnakeLength: 0,
            bestSnakeLength: 0,

            currentFoodEaten: 0,
            totalFoodEaten: 0,

            currentGameTime: 0,
            totalPlayTime: 0,
            bestGameTime: 0,

            startedAt: null
        };
    }

    /*
     * ---------------------------------------------------------
     * GAME DATA
     * ---------------------------------------------------------
     */

    getScore() {
        if (
            this.game &&
            Number.isFinite(this.game.score)
        ) {
            return this.game.score;
        }

        return 0;
    }

    getSnakeLength() {
        if (
            this.game &&
            Array.isArray(this.game.snake)
        ) {
            return this.game.snake.length;
        }

        return 0;
    }

    getCurrentGameTime() {
        if (this.stats.startedAt === null) {
            return this.stats.currentGameTime;
        }

        return this.stats.currentGameTime + performance.now() - this.stats.startedAt;
    }

    getTotalPlayTime() {
        return this.stats.totalPlayTime + (this.running ? this.getCurrentGameTime() : 0);
    }

    /*
     * ---------------------------------------------------------
     * GAME NUMBER
     * ---------------------------------------------------------
     */

    getGameNumber() {
        return this.currentGameNumber;
    }

    /*
     * ---------------------------------------------------------
     * WIN RATE
     * ---------------------------------------------------------
     */

    getWinRate() {
        const gamesCompleted = this.stats.gamesWon + this.stats.gamesLost;
        if (gamesCompleted === 0) {
            return 0;
        }

        return (
            this.stats.gamesWon /
            gamesCompleted
        ) * 100;
    }

    /*
     * ---------------------------------------------------------
     * SNAPSHOT
     * ---------------------------------------------------------
     */

    getSnapshot() {
        return {
            gameNumber: this.currentGameNumber,

            running: this.running,

            gamesPlayed:
                this.stats.gamesPlayed,

            gamesWon:
                this.stats.gamesWon,

            gamesLost:
                this.stats.gamesLost,

            gamesCompleted:
                this.stats.gamesWon + this.stats.gamesLost,

            gamesAbandoned:
                this.stats.gamesAbandoned,

            winRate:
                this.getWinRate(),

            currentScore:
                this.stats.currentScore,

            bestScore:
                this.stats.bestScore,

            currentSnakeLength:
                this.stats.currentSnakeLength,

            bestSnakeLength:
                this.stats.bestSnakeLength,

            currentFoodEaten:
                this.stats.currentFoodEaten,

            totalFoodEaten:
                this.stats.totalFoodEaten,

            currentGameTime:
                this.getCurrentGameTime(),

            totalPlayTime:
                this.getTotalPlayTime(),

            bestGameTime:
                this.stats.bestGameTime
        };
    }

    /*
     * ---------------------------------------------------------
     * EVENTS
     * ---------------------------------------------------------
     */

    on(eventName, callback) {
        if (!this.listeners[eventName]) {
            throw new Error(
                `Unknown GameManager event: ${eventName}`
            );
        }

        if (typeof callback !== "function") {
            throw new Error(
                "GameManager event listener must be a function."
            );
        }

        this.listeners[eventName].push(callback);

        return () => {
            this.off(eventName, callback);
        };
    }

    off(eventName, callback) {
        if (!this.listeners[eventName]) {
            return;
        }

        this.listeners[eventName] =
            this.listeners[eventName].filter(
                listener => listener !== callback
            );
    }

    emit(eventName, data) {
        const listeners =
            this.listeners[eventName];

        if (!listeners) {
            return;
        }

        for (const listener of listeners) {
            try {
                listener(data);
            } catch (error) {
                console.error(
                    `GameManager listener error (${eventName}):`,
                    error
                );
            }
        }
    }

    emitStats() {
        this.emit(
            "statsUpdate",
            this.getSnapshot()
        );
    }

    /*
     * ---------------------------------------------------------
     * TIMER
     * ---------------------------------------------------------
     */

    clearRestartTimer() {
        if (this.restartTimeoutId !== null) {
            clearTimeout(this.restartTimeoutId);

            this.restartTimeoutId = null;
        }
    }

    /*
     * ---------------------------------------------------------
     * CONFIGURATION
     * ---------------------------------------------------------
     */

    setAutoRestart(enabled) {
        this.autoRestart = Boolean(enabled);

        if (!this.autoRestart) {
            this.clearRestartTimer();
        }
    }

    isAutoRestartEnabled() {
        return this.autoRestart;
    }

    /*
     * ---------------------------------------------------------
     * RESET EVERYTHING
     * ---------------------------------------------------------
     */

    reset() {
        this.clearRestartTimer();

        this.running = false;

        this.currentGameNumber = 0;

        this.resetStats();

        this.emitStats();

        console.log(
            "GameManager statistics reset."
        );
    }
}
