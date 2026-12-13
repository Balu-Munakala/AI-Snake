"use strict";

(() => {
    /* =========================================================
       CONFIG
    ========================================================= */

    const GRID_SIZE = 20;
    const TICK_MS = 105;
    const PLAYBACK_SPEEDS = [0.5, 1, 1.5, 2, 4];
    const VICTORY_RESTART_MS = 8000;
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
        victoryStats: $("victory-stats"),
        victoryScore: $("victory-score"),
        victoryTime: $("victory-time"),
        victoryBoard: $("victory-board"),
        start: $("start-button"),
        pause: $("pause-button"),
        speed: $("playback-speed"),
        liveStats: $("live-stats"),
        pathButton: $("path-button"),
        directionPad: $("direction-pad"),
        aiDetails: $("ai-details"),
        aiDetailsButton: $("ai-details-button"),

        // Start screen
        startPanel: $("start-panel"),
        startAiButton: $("start-ai-button"),
        startBoardSize: $("start-board-size"),
        startFoodCount: $("start-food-count"),
        startStrategy: $("start-strategy"),
        startBoardTheme: $("start-board-theme"),
        boardFrame: $("board-frame"),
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
        boardTheme: "arcade",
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
        playbackSpeed: 1,

        boardSize: 0,
        cellSize: 0,

        aiEnabled: true,
        aiController: null,
        get aiStrategy() { return this.aiController?.activeId; },
        get ai() { return this.aiController?.strategy; },
        get aiCycle() { return this.aiController?.cycle ?? []; },
        strategyMessage: "",
        decisionFailure: null,
        showAiPath: false,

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
        game.cellSize = game.boardSize / game.board.width;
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
        void prepareMoveSounds();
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
        if (now - game.lastTick >= TICK_MS / game.playbackSpeed) {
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
            cells: game.ai?.getPath?.(game.board) ?? [],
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
        const previousDirection = game.board.direction;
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
        const turned = result.moved && state.direction !== previousDirection;
        if (result.won) {
            stopMoveSound();
            playCue([523.25, 659.25, 783.99, 1046.5], 0.095, 0.17);
        } else if (result.reason === "ate") {
            stopMoveSound();
            playCue([659.25, 880], 0.035, 0.065);
        } else if (turned) {
            playMoveSound(state.direction);
        }

        if (result.done) {
            endGame(result.won, result.reason);
            return;
        }

        if (turned) {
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

        game.gameManager?.endGame(won);
        updateUI(
            won ? "Board cleared!" : "Game over",
            won
                ? `Auto-restart after ${VICTORY_RESTART_MS / 1000} seconds`
                : reason === "wall"
                    ? "The snake hit the wall."
                    : "The snake hit its own body."
        );

        render();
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
        game.cellSize = size / game.board.width;

        render();
    }


    /* =========================================================
       UI
    ========================================================= */

    const moveSounds = new Map();
    let soundContext;
    let activeSound;
    let soundLoading;

    function stopMoveSound() {
        if (activeSound) {
            activeSound.stop();
            activeSound = null;
        }
    }

    function playMoveSound(direction) {
        const buffer = moveSounds.get(direction);
        if (!buffer || soundContext.state !== "running") {
            return;
        }
        stopMoveSound();
        const source = soundContext.createBufferSource();
        const gain = soundContext.createGain();
        gain.gain.value = 0.25;
        source.buffer = buffer;
        source.connect(gain).connect(soundContext.destination);
        source.onended = () => {
            source.disconnect();
            gain.disconnect();
            if (activeSound === source) activeSound = null;
        };
        activeSound = source;
        source.start();
    }

    function playCue(notes, spacing, duration) {
        if (soundContext?.state !== "running") {
            return;
        }

        const now = soundContext.currentTime;
        notes.forEach((frequency, index) => {
            const start = now + index * spacing;
            const oscillator = soundContext.createOscillator();
            const gain = soundContext.createGain();
            oscillator.type = "triangle";
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.12, start + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
            oscillator.connect(gain).connect(soundContext.destination);
            oscillator.onended = () => {
                oscillator.disconnect();
                gain.disconnect();
            };
            oscillator.start(start);
            oscillator.stop(start + duration);
        });
    }

    async function prepareMoveSounds() {
        if (!window.AudioContext) {
            return;
        }
        try {
            soundContext ??= new window.AudioContext();
            if (soundContext.state === "suspended") await soundContext.resume();
            soundLoading ??= Promise.all(Object.entries({ UP: "w", LEFT: "a", DOWN: "s", RIGHT: "d" }).map(
                async ([direction, key]) => {
                    if (moveSounds.has(direction)) return;
                    try {
                        const response = await fetch(`sounds/${key}.wav`);
                        if (!response.ok) return;
                        const buffer = await soundContext.decodeAudioData(await response.arrayBuffer());
                        moveSounds.set(direction, buffer);
                    } catch {
                        // A missing or invalid clip leaves this direction silent.
                    }
                }
            ));
        } catch {
            // Playback can be unavailable until the next browser gesture.
        }
    }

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
        if (!ui.aiDetails.classList.contains("is-hidden") ||
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        pressedDirectionKey = ui.directionPad.querySelector(`[data-direction="${direction}"]`);
        pressedDirectionKey.classList.add("is-pressed");
        directionPulse = pressedDirectionKey.animate([
            { transform: "translateY(3px) scale(0.94)", boxShadow: "0 0 18px var(--snake)" },
            { transform: "translateY(1px)", boxShadow: "0 0 5px var(--snake-glow)" }
        ], { duration: 100 });
        directionPulse.onfinish = clearDirectionPad;
    }

    function updateUI(title, detail) {
        if (game.state !== STATE.RUNNING) {
            clearDirectionPad();
        }

        ui.score.textContent = String(game.score);
        ui.highScore.textContent = String(game.highScore);

        ui.status.textContent = game.state.replace("_", " ");

        const messages = {
            [STATE.READY]: [
                "Ready",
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
        const victory = game.state === STATE.GAME_OVER && game.board.won;
        ui.message.classList.toggle("is-victory", victory);
        ui.victoryStats.classList.toggle("is-hidden", !victory);
        if (victory) {
            ui.victoryScore.textContent = String(game.score);
            ui.victoryTime.textContent = formatTime(game.gameManager?.getSnapshot().currentGameTime ?? 0);
            ui.victoryBoard.textContent = `${game.board.width} × ${game.board.height}`;
        }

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
                ? "Start game"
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
        renderSnakeBoard(ctx, game.board, game.boardSize, game.cellSize, overlay,
            SNAKE_BOARD_THEMES[game.boardTheme]);
    }

    function setPlaybackSpeed(speed) {
        if (PLAYBACK_SPEEDS.includes(speed)) {
            game.playbackSpeed = speed;
        }
        ui.speed.value = String(game.playbackSpeed);
    }

    function onKeyDown(event) {
        const key = event.key;

        if (!event.ctrlKey && !event.metaKey && !event.altKey &&
            !event.target?.closest?.("select") && !ui.gameScreen.classList.contains("is-hidden") &&
            ["-", "=", "+", "0"].includes(key)) {
            event.preventDefault();
            const index = PLAYBACK_SPEEDS.indexOf(game.playbackSpeed);
            const nextIndex = Math.max(0, Math.min(PLAYBACK_SPEEDS.length - 1, index + (key === "-" ? -1 : 1)));
            setPlaybackSpeed(key === "0" ? 1 : PLAYBACK_SPEEDS[nextIndex]);
            return;
        }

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
            if (game.state === STATE.READY && !ui.startPanel.classList.contains("is-hidden")) {
                beginNewGame(true);
            } else {
                restartGame();
            }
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
            width: game.board.width,
            height: game.board.height,
            foods: (game.board.foods ?? (game.board.food ? [game.board.food] : [])).map(cell => ({ ...cell })),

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

    function beginNewGame(useStartSettings = false) {
        if (
            game.state === STATE.RUNNING ||
            game.state === STATE.PAUSED
        ) {
            return;
        }

        if (useStartSettings) {
            if (Object.hasOwn(SNAKE_BOARD_THEMES, ui.startBoardTheme.value)) {
                game.boardTheme = ui.startBoardTheme.value;
                ui.boardFrame.setAttribute("data-board-theme", game.boardTheme);
            }
            const size = Number(ui.startBoardSize.value) || GRID_SIZE;
            const foodCount = Number(ui.startFoodCount.value) || 1;
            const strategy = ui.startStrategy.value || game.aiController.pendingId || game.aiStrategy;
            if (size !== game.board.width || foodCount !== game.environment.foodCount) {
                game.environment = new SnakeEnvironment({ width: size, height: size, foodCount });
                game.aiController = new AIController(AIRegistry);
            }
            game.aiController.request(strategy);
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
        () => beginNewGame(true)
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

    ui.speed.addEventListener("change", () => {
        setPlaybackSpeed(Number(ui.speed.value));
        canvas.focus();
    });

    ui.aiDetailsButton.addEventListener("click", () => {
        const showDetails = ui.aiDetails.classList.toggle("is-hidden") === false;
        if (showDetails) {
            game.showAiPath = false;
            ui.pathButton.textContent = "Show path";
            updateAiDecisionUI();
        }
        ui.directionPad.classList.toggle("is-hidden", showDetails);
        ui.liveStats.classList.toggle("is-hidden", !showDetails);
        ui.aiDetailsButton.setAttribute("aria-expanded", String(showDetails));
        const label = showDetails ? "Hide strategy details" : "Show strategy details";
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
                    ? "Hide path"
                    : "Show path";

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
        function optionFor(id, label) {
            const option = document.createElement("option");
            option.value = id;
            option.textContent = label;
            return option;
        }
        const options = () => AIRegistry.getStrategies().map(id => optionFor(id, AIRegistry.getLabel(id)));
        ui.aiStrategySelect.replaceChildren(...options());
        ui.startStrategy.replaceChildren(optionFor("", "Current strategy"), ...options());
        ui.startBoardTheme.replaceChildren(...Object.entries(SNAKE_BOARD_THEMES)
            .map(([id, palette]) => optionFor(id, palette.label)));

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
            victoryRestartDelay: VICTORY_RESTART_MS,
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
