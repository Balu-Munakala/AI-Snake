"use strict";

(() => {
    /* =========================================================
       CONFIG
    ========================================================= */

    const GRID_SIZE = 20;
    const TICK_MS = 105;
    const STORAGE_KEY = "minimal-snake-high-score-v1";


    /* =========================================================
       GAME CONSTANTS
    ========================================================= */

    const STATE = Object.freeze({
        READY: "READY",
        RUNNING: "RUNNING",
        PAUSED: "PAUSED",
        GAME_OVER: "GAME_OVER"
    });

    const KEY_TO_DIRECTION = Object.freeze({
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",

        w: "UP",
        W: "UP",

        s: "DOWN",
        S: "DOWN",

        a: "LEFT",
        A: "LEFT",

        d: "RIGHT",
        D: "RIGHT"
    });


    /* =========================================================
       DOM
    ========================================================= */

    const $ = id => document.getElementById(id);

    const canvas = $("game-canvas");
    const ctx = canvas?.getContext("2d");

    const ui = {
        score: $("score"),
        highScore: $("high-score"),
        status: $("status"),
        message: $("game-message"),
        messageTitle: $("message-title"),
        messageDetail: $("message-detail"),
        start: $("start-button"),
        pause: $("pause-button"),
        pathButton: $("path-button"),
        directionPad: $("direction-pad"),
        aiDetails: $("ai-details"),
        aiDetailsButton: $("ai-details-button"),

        // Start screen
        startPanel: $("start-panel"),
        startAiButton: $("start-ai-button"),
        viewStatsButton: $("view-stats-button"),
        startGames: $("start-games"),
        startBestScore: $("start-best-score"),
        startWinRate: $("start-win-rate"),

        // Game screen
        gameScreen: $("game-screen"),
        liveGameNumber: $("live-game-number"),
        liveScore: $("live-score"),
        liveLength: $("live-length"),
        liveTime: $("live-time"),

        aiStrategySelect: $("ai-strategy-select"),
        aiStrategyStatus: $("ai-strategy-status"),
        aiHead: $("ai-head"),
        aiFood: $("ai-food"),
        aiCurrentDirection: $("ai-current-direction"),
        aiNextDirection: $("ai-next-direction"),
        aiCyclePosition: $("ai-cycle-position"),
        aiRouteLabel: $("ai-route-label"),

        backButton: $("back-button"),

        // Statistics screen
        statsScreen: $("stats-screen"),
        statsBackButton: $("stats-back-button"),
        statsGamesPlayed: $("stats-games-played"),
        statsGamesWon: $("stats-games-won"),
        statsGamesLost: $("stats-games-lost"),
        statsWinRate: $("stats-win-rate"),
        statsCurrentScore: $("stats-current-score"),
        statsBestScore: $("stats-best-score"),
        statsCurrentLength: $("stats-current-length"),
        statsBestLength: $("stats-best-length"),
        statsFoodEaten: $("stats-food-eaten"),
        statsCurrentTime: $("stats-current-time"),
        statsTotalTime: $("stats-total-time"),
        statsBestTime: $("stats-best-time")
    };

    if (
        !canvas ||
        !ctx ||
        Object.values(ui).some(element => !element)
    ) {
        console.error(
            "Snake game initialization failed: required DOM elements are missing."
        );
        return;
    }


    /* =========================================================
       GAME STATE
    ========================================================= */

    const game = {
        state: STATE.READY,

        board: null,
        pendingDirection: "RIGHT",

        get snake() {
            return this.board.snake;
        },

        get score() {
            return this.board.score;
        },

        highScore: loadHighScore(),

        loopId: null,
        lastTick: 0,

        boardSize: 0,
        cellSize: 0,

        aiEnabled: true,
        aiController: null,
        get aiStrategy() { return this.aiController?.activeId; },
        get ai() { return this.aiController?.strategy; },
        get aiCycle() { return this.aiController?.cycle ?? []; },
        strategyMessage: "",
        decisionFailure: null,
        showAiPath: true,

        aiDecision: {
            nextDirection: null,
        },

        gameManager: null,

        environment: null,

        /*
         * GameManager uses these two methods.
         * They are assigned after the functions are declared.
         */
        reset: null,
        start: null
    };


    /* =========================================================
       STORAGE
    ========================================================= */

    function loadHighScore() {
        try {
            return Math.max(
                0,
                Number.parseInt(
                    localStorage.getItem(STORAGE_KEY),
                    10
                ) || 0
            );
        } catch {
            return 0;
        }
    }

    function saveHighScore() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                String(game.highScore)
            );
        } catch {
            // localStorage may be unavailable.
        }
    }


    /* =========================================================
       HELPERS
    ========================================================= */

    // function sameCell(a, b) {
    //     return a.x === b.x && a.y === b.y;
    // }

    // function isInsideBoard(cell) {
    //     return (
    //         cell.x >= 0 &&
    //         cell.x < GRID_SIZE &&
    //         cell.y >= 0 &&
    //         cell.y < GRID_SIZE
    //     );
    // }

    // function isOccupied(cell) {
    //     return game.snake.some(segment =>
    //         sameCell(segment, cell)
    //     );
    // }


    /* =========================================================
       FOOD
    ========================================================= */

    // function createFood() {
    //     const freeCells = [];

    //     for (let y = 0; y < GRID_SIZE; y++) {
    //         for (let x = 0; x < GRID_SIZE; x++) {
    //             const cell = { x, y };

    //             if (!isOccupied(cell)) {
    //                 freeCells.push(cell);
    //             }
    //         }
    //     }

    //     if (freeCells.length === 0) {
    //         return null;
    //     }

    //     return freeCells[
    //         Math.floor(Math.random() * freeCells.length)
    //     ];
    // }


    /* =========================================================
       INPUT
    ========================================================= */

    function requestDirection(direction) {
        if (!isSnakeDirection(direction)) {
            return false;
        }

        if (
            game.state === STATE.RUNNING &&
            isReverseSnakeDirection(game.board.direction, direction)
        ) {
            return false;
        }

        game.pendingDirection = direction;

        /*
         * If AI is disabled, first manual input
         * can start a READY game.
         */
        if (
            game.state === STATE.READY &&
            !game.aiEnabled
        ) {
            startGame();
        }

        return true;
    }


    /* =========================================================
       RESET
    ========================================================= */

    function resetGame() {
        stopLoop();
        game.gameManager?.stop();

        game.state = STATE.READY;

        // game.snake = [
        //     { x: 10, y: 10 },
        //     { x: 9, y: 10 },
        //     { x: 8, y: 10 }
        // ];

        // game.direction = "RIGHT";
        // game.pendingDirection = "RIGHT";

        // game.aiDecision.nextDirection = null;

        // game.food = createFood();

        const initialBoard = game.environment.getInitialBoard();
        applyStrategySwitch(initialBoard, true);
        if (!game.ai) {
            throw new Error(game.strategyMessage || "No AI strategy is available.");
        }
        game.ai.reset();
        game.board = game.environment.reset(game.ai.getInitialBoard?.(initialBoard) ?? initialBoard);
        game.pendingDirection = game.board.direction;
        game.decisionFailure = null;

        game.aiDecision.nextDirection = null;

        updateUI();
        render();
    }


    /* =========================================================
       START
    ========================================================= */

    function startGame() {
        if (game.state === STATE.GAME_OVER ||
            (game.state === STATE.READY && game.aiController.pendingId !== null)) {
            resetGame();
        }

        if (
            game.state !== STATE.READY &&
            game.state !== STATE.PAUSED
        ) {
            return;
        }

        const resuming = game.state === STATE.PAUSED;
        game.decisionFailure = null;
        game.state = STATE.RUNNING;
        game.lastTick = performance.now();

        if (resuming) {
            game.gameManager?.resume();
        } else {
            game.gameManager?.startGame();
        }

        startLoop();

        updateUI();
        render();
    }


    /* =========================================================
       MANAGED RESTART
    ========================================================= */

    function restartGame() {
        /*
         * GameManager is the owner of restarts.
         */
        if (game.gameManager) {
            game.gameManager.restartGame();
            return;
        }

        /*
         * Fallback for debugging if GameManager
         * has not been initialized.
         */
        resetGame();
        startGame();
    }


    /* =========================================================
       PAUSE
    ========================================================= */

    function togglePause() {
        if (game.state === STATE.RUNNING) {
            game.state = STATE.PAUSED;

            stopLoop();
            game.gameManager?.pause();
            applyStrategySwitch(game.board);

            updateUI();
            render();

            return;
        }

        if (game.state === STATE.PAUSED) {
            startGame();
        }
    }


    /* =========================================================
       GAME LOOP
    ========================================================= */

    function startLoop() {
        /*
         * Guarantee that there is only one RAF loop.
         */
        stopLoop();

        game.loopId = requestAnimationFrame(loop);
    }

    function stopLoop() {
        if (game.loopId !== null) {
            cancelAnimationFrame(game.loopId);
            game.loopId = null;
        }
    }

    function loop(now) {
        if (game.state !== STATE.RUNNING) {
            game.loopId = null;
            return;
        }

        const frameId = game.loopId;
        if (now - game.lastTick >= TICK_MS) {
            game.lastTick = now;
            update();
        }

        if (game.state !== STATE.RUNNING || game.loopId !== frameId) {
            return;
        }

        render();

        game.loopId = requestAnimationFrame(loop);
    }


    /* =========================================================
       AI
    ========================================================= */

    function reportStrategy(status) {
        game.strategyMessage = status;
        ui.aiStrategyStatus.textContent = status;
        ui.aiStrategyStatus.classList.toggle("is-hidden", !status);
    }

    function applyStrategySwitch(board, newRun = false) {
        const result = game.aiController.applyPending(board, newRun);
        if (!result) {
            return;
        }

        ui.aiStrategySelect.value = game.aiStrategy ?? "";
        if (result.error) {
            reportStrategy(`${AIRegistry.getLabel(result.id)}: ${result.error}`);
            return;
        }
        game.aiDecision.nextDirection = null;
        game.decisionFailure = null;
        reportStrategy("");
    }

    function getStrategyOverlay() {
        if (game.aiCycle.length) {
            return { cells: game.aiCycle, closed: true };
        }
        return {
            cells: game.ai?.getPath?.() ?? [],
            closed: false,
            style: AIRegistry.getPathStyle(game.aiStrategy)
        };
    }

    /* =========================================================
       GAME UPDATE
    ========================================================= */

    // function update() {
    //     /*
    //      * Let AI choose the next direction.
    //      */
    //     updateAI();

    //     /*
    //      * Apply direction.
    //      */
    //     game.direction = game.pendingDirection;

    //     const vector = DIRECTIONS[game.direction];

    //     const nextHead = {
    //         x: game.snake[0].x + vector.x,
    //         y: game.snake[0].y + vector.y
    //     };

    //     /*
    //      * Determine whether food will be eaten.
    //      */
    //     const willEat =
    //         game.food &&
    //         sameCell(nextHead, game.food);

    //     /*
    //      * If not eating, the tail moves away.
    //      * Therefore the current tail is allowed.
    //      */
    //     const bodyToCheck = willEat
    //         ? game.snake
    //         : game.snake.slice(0, -1);

    //     /*
    //      * Collision detection.
    //      */
    //     const hitsWall = !isInsideBoard(nextHead, GRID_SIZE, GRID_SIZE);

    //     const hitsBody = bodyToCheck.some(segment =>
    //         sameCell(segment, nextHead)
    //     );

    //     if (hitsWall || hitsBody) {
    //         endGame(false);
    //         return;
    //     }

    //     /*
    //      * Add new head.
    //      */
    //     game.snake.unshift(nextHead);

    //     if (willEat) {
    //         /*
    //          * Food consumed.
    //          */
    //         game.score++;

    //         game.highScore = Math.max(
    //             game.highScore,
    //             game.score
    //         );

    //         saveHighScore();

    //         /*
    //          * Generate next food.
    //          */
    //         game.food = createFood();

    //         /*
    //          * No free cells = board completely filled.
    //          */
    //         if (!game.food) {
    //             endGame(true);
    //             return;
    //         }
    //     } else {
    //         /*
    //          * Normal movement.
    //          */
    //         game.snake.pop();
    //     }

    //     updateUI();

    //     /*
    //      * Update GameManager statistics.
    //      */
    //     if (game.gameManager) {
    //         game.gameManager.update();
    //     }
    // }

    function update() {
        applyStrategySwitch(game.board);
        let direction = game.pendingDirection;
        if (game.aiEnabled) {
            const decision = game.aiController.decide(game.board);
            if (decision.kind !== "move" && decision.kind !== "collision") {
                game.aiDecision.nextDirection = null;
                game.decisionFailure = decision;
                togglePause();
                return;
            }
            direction = decision.direction;
            game.aiDecision.nextDirection = direction;
        }

        /*
        * Let the environment execute the action.
        */
        const result =
            game.environment.step(
                direction
            );

        /*
        * Synchronize game controller state
        * with environment state.
        */
        const state = result.state;

        game.board = state;
        game.pendingDirection = state.direction;

        /*
        * Update high score.
        */
        if (game.score > game.highScore) {
            game.highScore = game.score;
            saveHighScore();
        }

        /*
        * Environment decides whether
        * the game has ended.
        */
        if (result.done) {
            endGame(result.won, result.reason);
            return;
        }

        if (result.moved) {
            flashDirection(state.direction);
        }

        /*
        * Update UI.
        */
        updateUI();

        /*
        * Update GameManager statistics.
        */
        if (game.gameManager) {
            game.gameManager.update();
        }
    }


    /* =========================================================
       END GAME
    ========================================================= */

    function endGame(won, reason) {
        if (game.state === STATE.GAME_OVER) {
            return;
        }

        game.state = STATE.GAME_OVER;

        stopLoop();

        updateUI(
            won ? "Board cleared!" : "Game over",
            won
                ? "The AI filled every cell."
                : reason === "wall"
                    ? "The AI hit the wall."
                    : "The AI hit its own body."
        );

        render();

        /*
         * GameManager handles:
         * - statistics
         * - game number
         * - automatic restart
         */
        if (game.gameManager) {
            game.gameManager.endGame(won);
        }
    }


    /* =========================================================
       CANVAS
    ========================================================= */

    function resizeCanvas() {
        const size = Math.max(1, canvas.clientWidth);

        const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        canvas.width = size * pixelRatio;
        canvas.height = size * pixelRatio;

        ctx.setTransform(
            pixelRatio,
            0,
            0,
            pixelRatio,
            0,
            0
        );

        game.boardSize = size;
        game.cellSize = size / GRID_SIZE;

        render();
    }


    /* =========================================================
       UI
    ========================================================= */

    let pressedDirectionKey = null;
    let directionPulse = null;

    function clearDirectionPad() {
        directionPulse?.cancel();
        pressedDirectionKey?.classList.remove("is-pressed");
        directionPulse = null;
        pressedDirectionKey = null;
    }

    function flashDirection(direction) {
        clearDirectionPad();
        if (!ui.aiDetails.classList.contains("is-hidden")) {
            return;
        }

        pressedDirectionKey = ui.directionPad.querySelector(`[data-direction="${direction}"]`);
        pressedDirectionKey.classList.add("is-pressed");
        if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            directionPulse = pressedDirectionKey.animate?.(
                [
                    { boxShadow: "0 0 20px var(--snake)" },
                    { boxShadow: "0 0 12px var(--snake-glow)" }
                ],
                { duration: TICK_MS }
            );
        }
    }

    function updateUI(title, detail) {
        if (game.state !== STATE.RUNNING) {
            clearDirectionPad();
        }

        ui.score.textContent = String(game.score);
        ui.highScore.textContent = String(game.highScore);

        ui.status.textContent = game.aiEnabled
            ? `AI • ${game.state.replace("_", " ")}`
            : game.state.replace("_", " ");

        const messages = {
            [STATE.READY]: [
                "AI Ready",
                "The snake will play automatically."
            ],

            [STATE.PAUSED]: [
                "Paused",
                game.decisionFailure?.message ?? "Press Space or Resume to continue."
            ],

            [STATE.GAME_OVER]: [
                title || "Game over",
                detail || "Press Enter, R, or Restart to play again."
            ]
        };

        const message = messages[game.state];

        ui.message.classList.toggle(
            "is-hidden",
            !message
        );

        if (message) {
            ui.messageTitle.textContent = message[0];
            ui.messageDetail.textContent = message[1];
        }

        ui.start.textContent =
            game.state === STATE.READY
                ? "Start AI"
                : "Restart game";

        ui.pause.disabled =
            game.state !== STATE.RUNNING &&
            game.state !== STATE.PAUSED;

        ui.pause.textContent =
            game.state === STATE.PAUSED
                ? "Resume"
                : "Pause";
        updateStatsUI();
        updateAiDecisionUI();
    }

    function formatTime(milliseconds) {
        const totalSeconds = Math.max(
            0,
            Math.floor(milliseconds / 1000)
        );

        const hours = Math.floor(
            totalSeconds / 3600
        );

        const minutes = Math.floor(
            (totalSeconds % 3600) / 60
        );

        const seconds =
            totalSeconds % 60;

        if (hours > 0) {
            return `${hours}h ${minutes}m ${seconds}s`;
        }

        if (minutes > 0) {
            return `${minutes}m ${seconds}s`;
        }

        return `${seconds}s`;
    }

    function updateStatsUI() {
        if (!game.gameManager) {
            return;
        }

        const stats =
            game.gameManager.getSnapshot();

        // -----------------------------
        // Start screen
        // -----------------------------

        ui.startGames.textContent =
            stats.gamesPlayed;

        ui.startBestScore.textContent =
            stats.bestScore;

        ui.startWinRate.textContent =
            `${stats.winRate.toFixed(1)}%`;


        // -----------------------------
        // Live game statistics
        // -----------------------------

        ui.liveGameNumber.textContent =
            stats.gameNumber;

        ui.liveScore.textContent =
            stats.currentScore;

        ui.liveLength.textContent =
            stats.currentSnakeLength;

        ui.liveTime.textContent =
            formatTime(
                stats.currentGameTime
            );


        // -----------------------------
        // Full statistics
        // -----------------------------

        ui.statsGamesPlayed.textContent =
            stats.gamesPlayed;

        ui.statsGamesWon.textContent =
            stats.gamesWon;

        ui.statsGamesLost.textContent =
            stats.gamesLost;

        ui.statsWinRate.textContent =
            `${stats.winRate.toFixed(1)}%`;

        ui.statsCurrentScore.textContent =
            stats.currentScore;

        ui.statsBestScore.textContent =
            stats.bestScore;

        ui.statsCurrentLength.textContent =
            stats.currentSnakeLength;

        ui.statsBestLength.textContent =
            stats.bestSnakeLength;

        ui.statsFoodEaten.textContent =
            stats.totalFoodEaten;

        ui.statsCurrentTime.textContent =
            formatTime(
                stats.currentGameTime
            );

        ui.statsTotalTime.textContent =
            formatTime(
                stats.totalPlayTime
            );

        ui.statsBestTime.textContent =
            formatTime(
                stats.bestGameTime
            );
    }

    function updateAiDecisionUI() {
        const [head] = game.snake;
        if (!head) {
            return;
        }

        const { cells, closed } = getStrategyOverlay();
        ui.aiRouteLabel.textContent = closed ? "Cycle position" : "Path length";
        const cycleIndex = closed ? cells.findIndex(cell => sameCell(cell, head)) : -1;
        const steps = Math.max(0, cells.length - 1);
        ui.aiCyclePosition.textContent = closed
            ? cycleIndex < 0 ? "--" : `${cycleIndex + 1} / ${cells.length}`
            : steps === 0 ? "--" : `${steps} ${steps === 1 ? "move" : "moves"}`;

        const food = game.board.food;
        ui.aiHead.textContent = `(${head.x}, ${head.y})`;
        ui.aiFood.textContent = food ? `(${food.x}, ${food.y})` : "None";
        ui.aiCurrentDirection.textContent = game.board.direction;
        ui.aiNextDirection.textContent = game.aiDecision.nextDirection || "--";
    }

    function showStartScreen() {
        ui.startPanel.classList.remove(
            "is-hidden"
        );

        ui.gameScreen.classList.add(
            "is-hidden"
        );

        ui.statsScreen.classList.add(
            "is-hidden"
        );

        updateStatsUI();
    }


    function showGameScreen() {
        ui.startPanel.classList.add(
            "is-hidden"
        );

        ui.gameScreen.classList.remove(
            "is-hidden"
        );

        ui.statsScreen.classList.add(
            "is-hidden"
        );

        updateStatsUI();
        resizeCanvas();
    }


    function showStatsScreen() {
        ui.startPanel.classList.add(
            "is-hidden"
        );

        ui.gameScreen.classList.add(
            "is-hidden"
        );

        ui.statsScreen.classList.remove(
            "is-hidden"
        );

        updateStatsUI();
    }


    /* =========================================================
       RENDER
    ========================================================= */

    // const AI_RENDERERS = {
    //     hamiltonian: drawHamiltonianPath,
    //     bfs: drawBfsPath,
    //     "safe-bfs": drawSafeBfsPath
    // };

    function render() {
        const showOverlay = game.showAiPath && !ui.aiDetails.classList.contains("is-hidden");
        const overlay = showOverlay ? getStrategyOverlay() : null;
        renderSnakeBoard(ctx, game.board, game.boardSize, game.cellSize, overlay);
    }

    function onKeyDown(event) {
        const key = event.key;

        if (event.target?.closest?.("button, select")) {
            return;
        }

        /*
         * Browser refresh shortcut.
         */
        if (
            (event.ctrlKey || event.metaKey) &&
            key.toLowerCase() === "r"
        ) {
            /*
             * Do not interfere with browser refresh.
             */
            return;
        }

        /*
         * Direction.
         */
        const direction =
            KEY_TO_DIRECTION[key];

        if (direction) {
            event.preventDefault();

            if (!game.aiEnabled) {
                requestDirection(direction);
            }

            return;
        }

        /*
         * Pause.
         */
        if (event.code === "Space") {
            event.preventDefault();
            togglePause();
            return;
        }

        /*
         * Restart.
         */
        if (
            key === "Enter" ||
            key.toLowerCase() === "r"
        ) {
            event.preventDefault();
            restartGame();
        }
    }


    /* =========================================================
       TOUCH
    ========================================================= */

    let touchStart = null;

    function onTouchStart(event) {
        const touch = event.changedTouches[0];

        if (!touch) {
            return;
        }

        touchStart = {
            x: touch.clientX,
            y: touch.clientY
        };
    }

    function onTouchMove(event) {
        event.preventDefault();
    }

    function onTouchEnd(event) {
        if (!touchStart || game.aiEnabled) {
            touchStart = null;
            return;
        }

        const touch = event.changedTouches[0];

        if (!touch) {
            touchStart = null;
            return;
        }

        const dx =
            touch.clientX - touchStart.x;

        const dy =
            touch.clientY - touchStart.y;

        touchStart = null;

        if (
            Math.max(
                Math.abs(dx),
                Math.abs(dy)
            ) < 24
        ) {
            return;
        }

        const direction =
            Math.abs(dx) > Math.abs(dy)
                ? dx > 0
                    ? "RIGHT"
                    : "LEFT"
                : dy > 0
                    ? "DOWN"
                    : "UP";

        requestDirection(direction);
    }


    /* =========================================================
       PUBLIC API
    ========================================================= */

    /*
     * These are intentionally simple.
     * GameManager can use them without knowing
     * anything about Snake internals.
     */
    game.reset = resetGame;
    game.start = startGame;

    window.snakeGame = Object.freeze({
        setDirection: requestDirection,

        reset: resetGame,

        start: startGame,

        pause: togglePause,

        restart: restartGame,

        getState: () => game.state,

        getAIStatus: () => ({
            active: game.aiStrategy,
            pending: game.aiController?.pendingId ?? null,
            message: game.strategyMessage,
            failure: game.decisionFailure?.kind ?? null
        }),

        getGameState: () => ({
            state: game.state,

            snake: game.snake.map(segment => ({
                x: segment.x,
                y: segment.y
            })),

            food: game.board.food
                ? {
                    x: game.board.food.x,
                    y: game.board.food.y
                }
                : null,

            direction: game.board.direction,

            pendingDirection:
                game.pendingDirection,

            score: game.score,

            highScore:
                game.highScore
        }),
        getStats: () => {
            if (!game.gameManager) {
                return null;
            }

            return game.gameManager.getSnapshot();
        }
    });


    /* =========================================================
       EVENTS
    ========================================================= */

    window.addEventListener(
        "keydown",
        onKeyDown,
        {
            passive: false,
            capture: true
        }
    );

    canvas.addEventListener(
        "touchstart",
        onTouchStart,
        {
            passive: true
        }
    );

    canvas.addEventListener(
        "touchmove",
        onTouchMove,
        {
            passive: false
        }
    );

    canvas.addEventListener(
        "touchend",
        onTouchEnd,
        {
            passive: true
        }
    );

    function beginNewGame() {
        if (
            game.state === STATE.RUNNING ||
            game.state === STATE.PAUSED
        ) {
            return;
        }

        resetGame();
        startGame();

        canvas.focus();
    }

    ui.start.addEventListener(
        "click",
        () => {
            if (game.state === STATE.READY) {
                beginNewGame();
            } else {
                restartGame();
            }
        }
    );

    ui.startAiButton.addEventListener(
        "click",
        beginNewGame
    );

    ui.viewStatsButton.addEventListener(
        "click",
        () => {
            showStatsScreen();
        }
    );

    ui.statsBackButton.addEventListener(
        "click",
        () => {
            showStartScreen();
        }
    );

    ui.pause.addEventListener(
        "click",
        () => {
            togglePause();
            canvas.focus();
        }
    );

    ui.aiDetailsButton.addEventListener("click", () => {
        const showDetails = ui.aiDetails.classList.toggle("is-hidden") === false;
        ui.directionPad.classList.toggle("is-hidden", showDetails);
        ui.aiDetailsButton.setAttribute("aria-expanded", String(showDetails));
        const label = showDetails ? "Hide AI details" : "Show AI details";
        ui.aiDetailsButton.setAttribute("aria-label", label);
        ui.aiDetailsButton.title = label;
        clearDirectionPad();
        render();
    });

    ui.pathButton.addEventListener(
        "click",
        () => {
            game.showAiPath =
                !game.showAiPath;

            ui.pathButton.textContent =
                game.showAiPath
                    ? "Hide AI Path"
                    : "Show AI Path";

            render();

            canvas.focus();
        }
    );

    ui.backButton.addEventListener(
        "click",
        () => {
            resetGame();
            showStartScreen();
        }
    );

    ui.aiStrategySelect.addEventListener("change", () => {
        const id = ui.aiStrategySelect.value;
        const { error } = game.aiController.request(id);
        ui.aiStrategySelect.value = game.aiStrategy;
        if (error) {
            reportStrategy(error);
        } else if (game.aiController.pendingId === null) {
            reportStrategy("");
        } else if (game.state === STATE.PAUSED) {
            applyStrategySwitch(game.board);
            updateUI();
            render();
        } else {
            const boundary = game.state === STATE.RUNNING ? "the next tick" : "the next run";
            reportStrategy(`${AIRegistry.getLabel(id)} queued for ${boundary}.`);
        }
    });

    window.addEventListener(
        "resize",
        resizeCanvas,
        {
            passive: true
        }
    );

    window.addEventListener(
        "beforeunload",
        () => {
            stopLoop();
        }
    );


    /* =========================================================
       INITIALIZATION
    ========================================================= */

    function initialize() {
        game.environment = new SnakeEnvironment({ width: GRID_SIZE, height: GRID_SIZE });
        game.board = game.environment.getState();
        game.aiController = new AIController(AIRegistry);
        game.aiController.request("hamiltonian");
        ui.aiStrategySelect.replaceChildren(...AIRegistry.getStrategies().map(id => {
            const option = document.createElement("option");
            option.value = id;
            option.textContent = AIRegistry.getLabel(id);
            return option;
        }));

        /*
         * GameManager must already be loaded.
         */
        if (typeof GameManager !== "function") {
            throw new Error(
                "GameManager is not loaded. Check index.html."
            );
        }

        /*
         * IMPORTANT:
         *
         * We pass the internal game object because
         * GameManager needs:
         *
         * game.reset()
         * game.start()
         * game.score
         * game.snake
         */
        game.gameManager = new GameManager({
            game: game,
            restartDelay: 1000,
            autoRestart: true
        });

        game.gameManager.initialize(game);

        game.gameManager.on(
            "gameStart",
            () => {
                showGameScreen();
                updateStatsUI();
            }
        );

        game.gameManager.on(
            "gameEnd",
            () => {
                updateStatsUI();
            }
        );

        game.gameManager.on(
            "statsUpdate",
            () => {
                updateStatsUI();
            }
        );

        /*
        * Create initial game.
        */
        resetGame();

        requestAnimationFrame(() => {
            resizeCanvas();
            render();
        });

        /*
        * Show start screen.
        */
        showStartScreen();
    }


    /* =========================================================
       BOOT
    ========================================================= */

    try {
        initialize();
    } catch (error) {
        console.error(
            "Snake game initialization failed:",
            error
        );

        game.state = STATE.GAME_OVER;

        ui.message.classList.remove("is-hidden");

        ui.messageTitle.textContent =
            "Initialization error";

        ui.messageDetail.textContent =
            "Check the browser console.";

        ui.start.disabled = true;
        ui.pause.disabled = true;
    }

})();
