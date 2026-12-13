const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => readFileSync(path.join(root, file), 'utf8');
const html = ['ScoreHeader', 'StartScreen', 'GameScreen', 'StatisticsScreen']
    .map(name => read(`frontend/${name}.jsx`).replaceAll('className=', 'class=')).join('\n');
const scripts = JSON.parse(read('frontend/game-scripts.json'))
    .map(file => new vm.Script(read(file), { filename: file }));
const noop = () => {};

const domain = vm.createContext();
for (const file of ['ai/core/gridUtils.js', 'game/gameRules.js', 'game/snakeEnvironment.js',
    'ai/core/aiInterface.js', 'ai/bfsAI.js', 'ai/dfsAI.js', 'ai/safeBfsAI.js', 'ai/aStarAI.js']) {
    new vm.Script(read(file), { filename: file }).runInContext(domain);
}
const { SnakeEnvironment, BFSAI, DFSAI, SafeBFSAI, AStarAI } =
    vm.runInContext('({ SnakeEnvironment, BFSAI, DFSAI, SafeBFSAI, AStarAI })', domain);
const cell = (x, y) => ({ x, y });
const position = ({ x, y }) => [x, y];

test('reset creates a detached snapshot of the initial snake and food', () => {
    const environment = new SnakeEnvironment({ random: () => 0 });
    const state = environment.reset();
    assert.deepEqual(position(state.snake[0]), [10, 10]);
    assert.deepEqual(position(state.food), [0, 0]);
    state.snake[0].x = 0;
    state.food.x = 1;
    assert.equal(environment.getState().snake[0].x, 10);
    assert.equal(environment.getState().food.x, 0);
});

test('invalid actions and reversals leave the board unchanged', () => {
    const environment = new SnakeEnvironment({ random: () => 0 });
    const initial = environment.reset();
    for (const action of ['invalid', 'LEFT']) {
        const result = environment.step(action);
        assert.equal(result.reward, -1);
        assert.equal(result.done, false);
        assert.deepEqual(result.state, initial);
    }
});

test('a regular move may enter the cell the tail vacates', () => {
    const environment = new SnakeEnvironment();
    environment.reset();
    environment.snake = [cell(1, 1), cell(1, 2), cell(2, 2), cell(2, 1)];
    environment.food = cell(0, 0);
    environment.direction = 'UP';
    const result = environment.step('RIGHT');
    assert.equal(result.done, false);
    assert.equal(result.state.snake.length, 4);
    assert.deepEqual(position(result.state.snake[0]), [2, 1]);
    assert.deepEqual(position(result.state.snake[3]), [2, 2]);
});

test('food increments score, retains the tail and respawns on a free cell', () => {
    const environment = new SnakeEnvironment({ random: () => 0 });
    environment.reset();
    environment.food = cell(11, 10);
    const result = environment.step('RIGHT');
    assert.equal(result.reward, 1);
    assert.equal(result.state.score, 1);
    assert.equal(result.state.snake.length, 4);
    assert.deepEqual(position(result.state.snake[3]), [8, 10]);
    assert.deepEqual(position(result.state.food), [0, 0]);
});

test('wall and body collisions end the game without moving the head', () => {
    const environment = new SnakeEnvironment();
    for (const [snake, direction] of [
        [[cell(0, 0), cell(0, 1), cell(0, 2)], 'UP'],
        [[cell(1, 1), cell(1, 2), cell(0, 2), cell(0, 1), cell(0, 0)], 'LEFT']
    ]) {
        environment.reset();
        environment.snake = snake;
        environment.food = cell(10, 0);
        environment.direction = 'UP';
        const result = environment.step(direction);
        assert.equal(result.done, true);
        assert.equal(result.won, false);
        assert.deepEqual(position(result.state.snake[0]), position(snake[0]));
    }
});

test('the last food wins and subsequent steps leave the terminal state intact', () => {
    const environment = new SnakeEnvironment({ width: 2, height: 2 });
    environment.snake = [cell(0, 0), cell(0, 1), cell(1, 1)];
    environment.food = cell(1, 0);
    environment.direction = 'UP';
    const result = environment.step('RIGHT');
    assert.equal(result.won, true);
    assert.equal(result.done, true);
    assert.equal(result.reward, 10);
    assert.equal(result.state.food, null);
    assert.equal(result.state.snake.length, 4);
    assert.deepEqual(environment.step('DOWN').state, result.state);
});

test('Safe BFS simulation and live play agree on moves, collisions, growth and victory', () => {
    const loop = [cell(1, 1), cell(1, 2), cell(2, 2), cell(2, 1), cell(2, 0)];
    const cases = [
        { snake: loop.slice(0, 4), food: cell(0, 0), direction: 'RIGHT', target: cell(2, 1), reason: 'moved' },
        { snake: loop, food: cell(0, 0), direction: 'RIGHT', target: cell(2, 1), reason: 'body' },
        { snake: loop, food: cell(1, 0), direction: 'UP', target: cell(1, 0), reason: 'ate' },
        { snake: loop, food: cell(0, 0), direction: 'DOWN', target: cell(1, 2), reason: 'reversal' },
        { snake: [cell(0, 1), cell(0, 2)], food: cell(1, 1), direction: 'LEFT', target: cell(-1, 1), reason: 'wall' },
        { snake: [cell(0, 0), cell(0, 1), cell(1, 1)], food: cell(1, 0), direction: 'RIGHT',
            target: cell(1, 0), width: 2, height: 2, reason: 'victory' },
        { snake: loop, food: cell(0, 0), direction: null, target: cell(3, 1), reason: 'invalid-direction' }
    ];

    for (const { snake, food, direction, target, width = 4, height = 4, reason } of cases) {
        const environment = new SnakeEnvironment({ width, height, random: () => 0 });
        Object.assign(environment, { snake, food, direction: 'UP' });
        const snapshot = environment.getState();
        const original = JSON.stringify(snapshot);
        const ai = new SafeBFSAI({ snapshot, snake, food, boardWidth: width, boardHeight: height });
        const simulated = ai.simulateMove(snapshot, target);
        const live = environment.step(direction);
        assert.equal(simulated.reason, reason);
        assert.equal(live.reason, reason);
        assert.equal(simulated.reward, live.reward);
        const comparison = { ...live.state };
        if (reason === 'ate') {
            assert.ok(comparison.food);
            comparison.food = null;
        }
        assert.deepEqual(structuredClone(simulated.state), structuredClone(comparison));
        assert.equal(JSON.stringify(snapshot), original);
    }
});

test('Safe BFS selects the final food without requiring an escape route', () => {
    const environment = new SnakeEnvironment({ width: 2, height: 2, random: () => 0 });
    const snapshot = environment.reset();
    const ai = new SafeBFSAI({ snapshot, ...snapshot, boardWidth: 2, boardHeight: 2 });
    assert.equal(ai.getNextDirection(), 'UP');
    assert.equal(environment.step('UP').won, true);
});

test('Safe BFS eats adjacent food when the moving body opens an escape', () => {
    const environment = new SnakeEnvironment({ width: 5, height: 5, random: () => 0 });
    environment.snake = [
        cell(1, 2), cell(0, 2), cell(0, 3), cell(1, 3), cell(2, 3), cell(3, 3),
        cell(3, 2), cell(4, 2), cell(4, 3), cell(4, 4), cell(3, 4), cell(2, 4)
    ];
    environment.food = cell(2, 2);
    const board = environment.getState();
    const safe = new SafeBFSAI(strategyConfig(board));
    safe.initialize();
    const bite = safe.simulateMove(board, board.food);
    assert.equal(safe.findTailPath(bite.state), null);
    assert.equal(safe.getNextDirection(), 'RIGHT');
    assert.equal(environment.step(safe.nextDirection).reason, 'ate');
});

test('Safe BFS declines a legal bite that would immediately trap the head', () => {
    const environment = new SnakeEnvironment({ width: 4, height: 4 });
    environment.snake = [cell(1, 0), cell(1, 1), cell(0, 1), cell(0, 2)];
    environment.direction = 'UP';
    environment.food = cell(0, 0);
    const board = environment.getState();
    const safe = new SafeBFSAI(strategyConfig(board));
    assert.equal(safe.simulateMove(board, board.food).reason, 'ate');
    assert.equal(safe.getNextDirection(), 'RIGHT');
});

test('Safe BFS leaves room for growth instead of taking a tighter tail-following move', () => {
    const environment = new SnakeEnvironment({ width: 5, height: 5 });
    environment.snake = [cell(0, 2), cell(1, 2), cell(1, 1), cell(0, 1)];
    environment.direction = 'LEFT';
    environment.food = cell(2, 1);
    const board = environment.getState();
    const safe = new SafeBFSAI(strategyConfig(board));
    safe.initialize();

    const tailMove = safe.simulateMove(board, cell(0, 1));
    const openMove = safe.simulateMove(board, cell(0, 3));
    assert.ok(safe.findTailPath(tailMove.state));
    assert.ok(safe.findTailPath(openMove.state));
    assert.equal(safe.countGrowthOptions(tailMove.state), 1);
    assert.equal(safe.countGrowthOptions(openMove.state), 2);
    assert.deepEqual(position(safe.findBestSurvivalMove(board)[1]), [0, 3]);
});

function strategyConfig(board) {
    return { ...board, snapshot: board, boardWidth: board.width, boardHeight: board.height };
}

test('BFS and DFS miss a food route through a tail that Safe BFS can follow', () => {
    const environment = new SnakeEnvironment({ width: 4, height: 4, random: () => 0 });
    environment.snake = [
        cell(1, 0), cell(0, 0), cell(0, 1), cell(0, 2), cell(1, 2),
        cell(1, 1), cell(2, 1), cell(3, 1), cell(3, 0), cell(2, 0)
    ];
    environment.food = cell(2, 2);
    const board = environment.getState();
    const config = strategyConfig(board);
    assert.equal(new BFSAI(config).getNextDirection(), null);
    assert.equal(new DFSAI(config).getNextDirection(), null);
    const safe = new SafeBFSAI(config);
    assert.equal(safe.getNextDirection(), 'RIGHT');
    assert.deepEqual(position(environment.step('RIGHT').state.snake[0]), position(board.snake.at(-1)));
});

test('Safe BFS tail following can take a detour when the direct step is a reversal', () => {
    const environment = new SnakeEnvironment({ width: 2, height: 2 });
    environment.snake = [cell(0, 0), cell(0, 1)];
    environment.direction = 'UP';
    const board = environment.getState();
    const safe = new SafeBFSAI(strategyConfig(board));
    safe.initialize();
    const path = safe.findTailPath(board);
    assert.deepEqual(Array.from(path, position), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    assert.ok(safe.simulatePath(board, path));
});

test('DFS replans to food without repeating the board on a fixed fixture', () => {
    const environment = new SnakeEnvironment({ width: 4, height: 4, random: () => 0 });
    environment.reset();
    let board = environment.getState();
    const dfs = new DFSAI({
        boardWidth: board.width,
        boardHeight: board.height,
        get snake() { return board.snake; },
        get food() { return board.food; }
    });
    const seen = new Set();
    for (let step = 0; step < 16 && board.score === 0; step++) {
        const key = JSON.stringify(board);
        assert.equal(seen.has(key), false);
        seen.add(key);
        const result = environment.step(dfs.getNextDirection());
        assert.equal(result.moved, true);
        board = result.state;
    }
    assert.equal(board.score, 1);
});

test('A* plans a shortest route through a vacating tail and reports when trapped', () => {
    const environment = new SnakeEnvironment({ width: 3, height: 3, random: () => 0 });
    environment.snake = [cell(0, 0), cell(0, 1), cell(1, 1), cell(1, 0)];
    environment.direction = 'UP';
    environment.food = cell(2, 0);
    const aStar = new AStarAI(strategyConfig(environment.getState()));
    assert.equal(aStar.getNextDirection(), 'RIGHT');
    assert.deepEqual(Array.from(aStar.getPath(), position), [[0, 0], [1, 0], [2, 0]]);
    assert.ok(aStar.getSearchNodes() >= aStar.getPath().length);
    assert.equal(environment.step('RIGHT').reason, 'moved');
    assert.equal(environment.step('RIGHT').reason, 'ate');

    environment.snake = [cell(0, 0), cell(0, 1), cell(1, 1), cell(1, 0), cell(2, 0)];
    environment.direction = 'UP';
    environment.food = cell(2, 2);
    const trapped = new AStarAI(strategyConfig(environment.getState()));
    assert.equal(trapped.getNextDirection(), null);
    assert.equal(trapped.getPath().length, 0);
});

test('reset places a valid snake on a small board and rejects invalid configuration', () => {
    assert.throws(() => new SnakeEnvironment({ width: 1 }), { name: 'RangeError' });
    const environment = new SnakeEnvironment({ width: 4, height: 3, random: () => 0 });
    assert.equal(environment.step('RIGHT').reason, 'not-started');
    const state = environment.reset();
    assert.deepEqual(position(state.snake[0]), [2, 1]);
    environment.food = cell(3, 1);
    environment.random = () => 1;
    const before = environment.getState();
    assert.throws(() => environment.step('RIGHT'), { name: 'RangeError' });
    assert.deepEqual(environment.getState(), before);
});

function bootGame({ AudioContext, fetch, reducedMotion = true } = {}) {
    let now = 0;
    let nextId = 0;
    const frames = new Map();
    const timers = new Map();
    const canvasRoutes = [];
    const canvasFillColors = [];
    let drawingOverlay = false;
    const canvasContext = new Proxy({
        fillRect() {
            canvasFillColors.push(this.fillStyle);
        },
        save() {
            drawingOverlay = true;
            canvasRoutes.push('open');
        },
        closePath() {
            if (drawingOverlay) canvasRoutes[canvasRoutes.length - 1] = 'closed';
        },
        restore() {
            drawingOverlay = false;
        }
    }, { get: (context, name) => context[name] ?? noop });
    const elements = new Map();

    function element(classes = '') {
        const names = new Set(classes.split(/\s+/));
        const listeners = new Map();
        return {
            classList: {
                add: name => names.add(name),
                remove: name => names.delete(name),
                contains: name => names.has(name),
                toggle(name, force = !names.has(name)) {
                    if (force) names.add(name);
                    else names.delete(name);
                    return force;
                }
            },
            clientWidth: 480,
            replaceChildren(...children) { this.children = children; },
            attributes: {},
            setAttribute(name, value) {
                this.attributes[name] = String(value);
            },
            getContext: () => canvasContext,
            focus: noop,
            addEventListener: (name, listener) => listeners.set(name, listener),
            click: () => listeners.get('click')(),
            change(value) {
                this.value = value;
                listeners.get('change')();
            }
        };
    }

    for (const [tag, id] of html.matchAll(/<[\w-]+[^>]*\bid="([^"]+)"[^>]*>/g)) {
        elements.set(id, element(tag.match(/\bclass="([^"]+)"/)?.[1]));
    }
    const padKeys = new Map(Array.from(html.matchAll(/data-direction="([^"]+)"/g),
        ([, direction]) => [direction, element()]));
    const pulses = [];
    for (const [direction, key] of padKeys) {
        key.animate = () => {
            const pulse = { direction, cancel: noop };
            pulses.push(pulse);
            return pulse;
        };
    }
    elements.get('direction-pad').querySelector = selector =>
        padKeys.get(selector.match(/"([^"]+)"/)?.[1]);

    const windowListeners = new Map();
    const window = {
        AudioContext,
        addEventListener: (name, listener) => windowListeners.set(name, listener),
        matchMedia: () => ({ matches: reducedMotion })
    };
    const context = vm.createContext({
        window,
        fetch,
        structuredClone,
        document: { getElementById: id => elements.get(id), createElement: () => element() },
        localStorage: { getItem: () => null, setItem: noop },
        console: { log: noop, error: console.error },
        performance: { now: () => now },
        requestAnimationFrame(callback) {
            frames.set(++nextId, callback);
            return nextId;
        },
        cancelAnimationFrame: id => frames.delete(id),
        setTimeout(callback, delay) {
            timers.set(++nextId, { callback, due: now + delay });
            return nextId;
        },
        clearTimeout: id => timers.delete(id)
    });
    vm.runInContext('Math.random = () => 0', context);
    for (const script of scripts) script.runInContext(context);

    function advance(milliseconds) {
        now += milliseconds;
        for (const [id, timer] of timers) {
            if (timer.due <= now) {
                timers.delete(id);
                timer.callback();
            }
        }
    }

    function frame(milliseconds = 110) {
        advance(milliseconds);
        for (const [id, callback] of [...frames]) {
            if (frames.delete(id)) callback(now);
        }
    }

    function forceWallCollision() {
        vm.runInContext('HamiltonianAI.prototype.getNextDirection = () => "UP"', context);
        for (let tick = 0; tick < 11; tick++) frame();
        assert.equal(window.snakeGame.getState(), 'GAME_OVER');
    }

    frame(0);
    return { api: window.snakeGame, context, element: id => elements.get(id), click: id => elements.get(id).click(),
        pressKey: key => windowListeners.get('keydown')({ key, preventDefault: noop }),
        selectStrategy: value => elements.get('ai-strategy-select').change(value),
        advance, frame, frames, timers, canvasRoutes, canvasFillColors, forceWallCollision, pulses, padKeys };
}

function bootGameWithCueRecorder() {
    const notes = [];
    class AudioContext {
        state = 'running';
        currentTime = 0;
        createGain() {
            return { connect: noop, gain: {
                setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop
            } };
        }
        createOscillator() {
            return {
                frequency: {},
                connect: gain => gain,
                start() { notes.push(this.frequency.value); },
                stop: noop
            };
        }
    }
    return { game: bootGame({ AudioContext }), notes };
}

test('a food pickup plays the short cue during a running game', () => {
    const { game, notes } = bootGameWithCueRecorder();
    vm.runInContext(`
        SnakeEnvironment.prototype.refillFood = function (snake) {
            return [{ x: snake[0].x + 1, y: snake[0].y }];
        };
    `, game.context);
    game.element('start-strategy').value = 'bfs';
    game.click('start-ai-button');
    assert.deepEqual(notes, []);
    game.frame();
    assert.equal(game.api.getGameState().score, 1);
    assert.equal(game.api.getState(), 'RUNNING');
    assert.equal(notes.length, 2);
});

test('a victory plays its own cue and holds the final board until its longer restart delay', () => {
    const { game, notes } = bootGameWithCueRecorder();
    vm.runInContext(`
        const initial = SnakeEnvironment.prototype.getInitialBoard;
        SnakeEnvironment.prototype.getInitialBoard = function () {
            const board = initial.call(this);
            const ai = new HamiltonianAI({ boardWidth: this.width, boardHeight: this.height });
            ai.initialize();
            const snake = ai.getCycle().slice(0, -1).reverse();
            return { ...board, snake, score: snake.length - 3,
                direction: getDirection(snake[1], snake[0]) };
        };
    `, game.context);
    game.element('start-board-size').value = '12';
    game.element('start-board-theme').value = 'ocean';
    game.click('start-ai-button');
    assert.equal(game.canvasFillColors.at(-1), '#0b1426');
    assert.equal(game.element('board-frame').attributes['data-board-theme'], 'ocean');
    game.frame();
    assert.equal(game.api.getState(), 'GAME_OVER');
    assert.equal(game.api.getGameState().snake.length, 144);
    assert.equal(game.element('game-message').classList.contains('is-victory'), true);
    assert.equal(game.element('victory-score').textContent, '141');
    assert.equal(game.element('victory-board').textContent, '12 × 12');
    assert.equal(game.api.getStats().gamesWon, 1);
    assert.equal(notes.length, 4);
    assert.equal(game.timers.size, 1);
    game.advance(7999);
    assert.equal(game.api.getState(), 'GAME_OVER');
    game.advance(1);
    assert.equal(game.api.getState(), 'RUNNING');
    assert.equal(game.element('victory-stats').classList.contains('is-hidden'), true);
    assert.equal(game.canvasFillColors.at(-1), '#0b1426');
    assert.equal(notes.length, 4);
});

const strategies = ['hamiltonian', 'bfs', 'dfs', 'safe-bfs', 'a-star', 'learned', 'cell-tree'];

test('cell-tree perimeters form adjacent full-board cycles for both trunk orientations', () => {
    const game = bootGame();
    vm.runInContext(`
        for (const [width, height] of [[2, 2], [4, 6], [20, 20]]) {
            const strategy = new CellTreeAI({ boardWidth: width, boardHeight: height });
            strategy.initialize();
            for (const horizontal of [true, false]) {
                const trunks = (horizontal ? width : height) / 2;
                for (let trunk = 0; trunk < trunks; trunk++) {
                    strategy.setCycle(buildCellTreeCycle(width, height, horizontal, trunk));
                    strategy.validateCycle();
                }
            }
        }
    `, game.context);
});

test('fixed sweeps cover every selectable board and use the cycle successor after locking', () => {
    const game = bootGame();
    vm.runInContext(`
        for (const [Strategy, width] of [SpiralAI, LaneSweepAI, SectionSweepAI, SplitSweepAI].flatMap(
            strategy => [12, 16, 20, 24].map(size => [strategy, size])
        )) {
            const size = width * width;
            let board;
            const ai = new Strategy({ boardWidth: width, boardHeight: width, get snapshot() { return board; } });
            ai.initialize();
            ai.validateCycle();
            const lock = ai.getShortcutLimit(size);
            const snake = ai.cycle.slice(0, lock).reverse();
            const food = ai.cycle[lock + 1];
            board = { width, height: width, snake, food, foods: [food], done: false, won: false,
                direction: getDirection(snake[1], snake[0]), score: snake.length - 3 };
            const direction = ai.getNextDirection();
            if (direction !== getDirection(snake[0], ai.cycle[lock]) ||
                !transitionSnakeMove(board, direction).moved) {
                throw new Error('Fixed sweep broke its cycle after locking');
            }
        }
    `, game.context);
});

test('lane sweep shortcuts an empty stretch and never skips food on that stretch', () => {
    const game = bootGame();
    const result = vm.runInContext(`
        const snake = [{ x: 5, y: 0 }, { x: 4, y: 0 }, { x: 3, y: 0 }];
        const sideFood = { x: 5, y: 1 };
        const laneFood = { x: 6, y: 0 };
        const board = { width: 12, height: 12, snake, food: sideFood, foods: [sideFood],
            direction: 'RIGHT', score: 0, done: false, won: false };
        const ai = new LaneSweepAI({ boardWidth: 12, boardHeight: 12, snapshot: board });
        ai.initialize();
        const shortcut = ai.getNextDirection();
        board.foods.push(laneFood);
        const takesLaneFood = ai.getNextDirection();
        board.foods.pop();
        const length = ai.cycle.length;
        const headIndex = ai.positionToIndex.get('5,0');
        board.snake = Array.from({ length: length / 2 },
            (_, offset) => ai.cycle[(headIndex - offset + length) % length]);
        const lateShortcut = ai.getNextDirection();
        board.snake = Array.from({ length: ai.getShortcutLimit(length) },
            (_, offset) => ai.cycle[(headIndex - offset + length) % length]);
        const lockedMove = ai.getNextDirection();
        ({ shortcut, takesLaneFood, lateShortcut, lockedMove });
    `, game.context);
    assert.equal(result.shortcut, 'DOWN');
    assert.equal(result.takesLaneFood, 'RIGHT');
    assert.equal(result.lateShortcut, 'DOWN');
    assert.equal(result.lockedMove, 'RIGHT');
});

test('all registered strategies start and move through the browser scripts', () => {
    for (const strategy of strategies) {
        const game = bootGame();
        game.selectStrategy(strategy);
        game.click('start-ai-button');
        const before = position(game.api.getGameState().snake[0]);
        game.frame();
        assert.equal(game.api.getState(), 'RUNNING', strategy);
        assert.notDeepEqual(position(game.api.getGameState().snake[0]), before, strategy);
    }
});

test('the head faces away from the neck and the tail tapers even when they are neighbors', () => {
    const calls = [];
    const context = vm.createContext({
        ctx: new Proxy({}, {
            get: (_, method) => (...args) => calls.push([method, ...args])
        })
    });
    vm.runInContext(read('game/canvasRenderer.js'), context);
    vm.runInContext(`
        drawSnake(ctx, [
            { x: 1, y: 0 }, { x: 1, y: 1 },
            { x: 0, y: 1 }, { x: 0, y: 0 }
        ], 20);
    `, context);
    const head = calls.find(([method]) => method === 'ellipse');
    const taper = calls.find(([method]) => method === 'quadraticCurveTo');
    assert.deepEqual(head.slice(1, 3), [30, 10]);
    assert.equal(head[5], -Math.PI / 2);
    assert.equal(calls.filter(([method]) => method === 'arc').length, 2);
    assert.equal(taper[3], 10);
    assert.ok(taper[4] > 0 && taper[4] < 10);
});

test('strategy selector shows the active entry and DFS reports path length after a queued switch', () => {
    const game = bootGame();
    const selector = game.element('ai-strategy-select');
    assert.deepEqual(selector.children.map(option => option.textContent),
        ['Hamiltonian', 'BFS', 'Safe BFS', 'DFS', 'A*', 'Adaptive shortcuts', 'Cell tree',
            'Spiral sweep', 'Lane sweep', 'Section sweep', 'Split sweep']);
    game.api.start();
    assert.equal(game.element('ai-route-label').textContent, 'Cycle position');
    game.selectStrategy('dfs');
    assert.equal(selector.value, 'hamiltonian');
    assert.match(game.element('ai-strategy-status').textContent, /DFS queued/);
    game.frame();
    assert.equal(selector.value, 'dfs');
    assert.equal(game.element('ai-route-label').textContent, 'Path length');
    assert.match(game.element('ai-cycle-position').textContent, /^[1-9]\d* moves?$/);
    assert.equal(game.element('ai-strategy-status').textContent, '');
});

test('start options configure a new board, food density, and spiral strategy', () => {
    const game = bootGame();
    game.element('start-board-size').value = '12';
    game.element('start-food-count').value = '8';
    game.element('start-strategy').value = 'spiral';
    game.click('start-ai-button');
    const state = game.api.getGameState();
    assert.equal(state.width, 12);
    assert.equal(state.height, 12);
    assert.equal(state.foods.length, 8);
    assert.equal(game.api.getAIStatus().active, 'spiral');
    game.frame();
    assert.equal(game.api.getState(), 'RUNNING');
    game.api.restart();
    assert.equal(game.api.getGameState().foods.length, 8);
    assert.equal(game.api.getGameState().width, 12);
});

test('eating secondary food grows the snake and preserves the other food', () => {
    const environment = new SnakeEnvironment({ width: 4, height: 4, foodCount: 3, random: () => 0 });
    environment.reset();
    environment.food = cell(0, 0);
    environment.foods = [environment.food, cell(3, 2), cell(0, 1)];
    const oldTail = environment.getState().snake.at(-1);
    const result = environment.step('RIGHT');
    assert.equal(result.reason, 'ate');
    assert.equal(result.state.score, 1);
    assert.deepEqual(position(result.state.snake.at(-1)), position(oldTail));
    assert.deepEqual(Array.from(result.state.foods.slice(0, 2), position), [[0, 0], [0, 1]]);
    assert.equal(new Set(Array.from(result.state.foods, food => position(food).join(','))).size, 3);
});

test('automatic clicks and pad flashes happen once per successful turn', async () => {
    const played = [];
    class AudioContext {
        state = 'running';
        destination = {};
        async resume() {}
        async decodeAudioData(clip) { return clip; }
        createGain() { return { gain: {}, connect: noop, disconnect: noop }; }
        createBufferSource() {
            return {
                connect: gain => gain,
                disconnect: noop,
                start() { played.push(this.buffer); },
                stop: noop
            };
        }
    }
    const game = bootGame({
        AudioContext,
        reducedMotion: false,
        fetch: async path => ({ ok: true, arrayBuffer: async () => path })
    });
    game.click('start-ai-button');
    await new Promise(resolve => setImmediate(resolve));
    const initialDirection = game.api.getGameState().direction;
    const turn = initialDirection === 'UP' || initialDirection === 'DOWN' ? 'RIGHT' : 'DOWN';
    vm.runInContext(`HamiltonianAI.prototype.getNextDirection = () => "${initialDirection}"`, game.context);
    game.frame();
    assert.deepEqual(played, []);
    assert.deepEqual(game.pulses, []);
    vm.runInContext(`HamiltonianAI.prototype.getNextDirection = () => "${turn}"`, game.context);
    game.frame();
    const key = { RIGHT: 'd', DOWN: 's' }[turn];
    assert.deepEqual(played, [`sounds/${key}.wav`]);
    assert.equal(game.pulses.length, 1);
    assert.equal(game.pulses[0].direction, turn);
    assert.equal(game.padKeys.get(turn).classList.contains('is-pressed'), true);
    game.pulses[0].onfinish();
    assert.equal(game.padKeys.get(turn).classList.contains('is-pressed'), false);
    game.frame();
    assert.equal(played.length, 1);
    assert.equal(game.pulses.length, 1);
});

test('playback speed changes move timing and hotkeys restore normal speed', () => {
    const game = bootGame();
    game.click('start-ai-button');
    const speed = game.element('playback-speed');
    const head = () => position(game.api.getGameState().snake[0]);
    const initial = head();
    speed.change('0.5');
    game.frame(105);
    assert.deepEqual(head(), initial);
    game.frame(105);
    const next = head();
    assert.notDeepEqual(next, initial);
    game.pressKey('0');
    assert.equal(speed.value, '1');
    game.pressKey('+');
    game.pressKey('+');
    game.pressKey('+');
    assert.equal(speed.value, '4');
    game.frame(27);
    assert.notDeepEqual(head(), next);
    game.pressKey('-');
    assert.equal(speed.value, '2');
    assert.equal(game.frames.size, 1);
    assert.equal(game.api.getStats().gamesPlayed, 1);
});

test('the overlay toggle hides and shows both cycles and open paths', () => {
    const game = bootGame();
    game.api.start();
    assert.deepEqual(game.canvasRoutes, []);
    game.click('ai-details-button');
    assert.deepEqual(game.canvasRoutes, []);
    assert.equal(game.element('live-stats').classList.contains('is-hidden'), false);
    assert.equal(game.element('path-button').textContent, 'Show path');
    game.click('path-button');
    assert.deepEqual(game.canvasRoutes, ['closed']);
    game.selectStrategy('dfs');
    game.frame();
    assert.equal(game.canvasRoutes.at(-1), 'open');
    const visibleCount = game.canvasRoutes.length;
    game.click('path-button');
    game.frame();
    assert.equal(game.canvasRoutes.length, visibleCount);
    game.click('path-button');
    const countBeforeReopen = game.canvasRoutes.length;
    game.click('ai-details-button');
    game.click('ai-details-button');
    assert.equal(game.element('path-button').textContent, 'Show path');
    assert.equal(game.canvasRoutes.length, countBeforeReopen);
});

test('adaptive shortcuts draws a route ahead of the live head', () => {
    const game = bootGame();
    game.element('start-strategy').value = 'learned';
    game.click('start-ai-button');
    game.click('ai-details-button');
    game.click('path-button');
    assert.equal(game.canvasRoutes.at(-1), 'open');
    game.frame();
    assert.equal(game.canvasRoutes.at(-1), 'open');
    assert.match(game.element('ai-cycle-position').textContent, /^\d+ moves?$/);
});

test('no route and no legal move have distinct pause messages', () => {
    for (const trapped of [false, true]) {
        const game = bootGame();
        game.selectStrategy('bfs');
        vm.runInContext(`
            BFSAI.prototype.getNextDirection = () => null;
            if (${trapped}) {
                const initial = SnakeEnvironment.prototype.getInitialBoard;
                SnakeEnvironment.prototype.getInitialBoard = function () {
                    return { ...initial.call(this), direction: 'UP', snake: [
                        { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 },
                        { x: 1, y: 0 }, { x: 2, y: 0 }
                    ] };
                };
            }
        `, game.context);
        game.api.start();
        game.frame();
        assert.equal(game.api.getState(), 'PAUSED');
        assert.equal(game.api.getAIStatus().failure, trapped ? 'no-legal-move' : 'no-path');
        assert.match(game.element('message-detail').textContent,
            trapped ? /No legal move/ : /No route to food found.*legal move is available/);
    }
});

test('all strategy pairs can switch on a compatible paused board without changing the run', () => {
    for (const source of strategies) {
        for (const target of strategies) {
            if (source === target) continue;
            const game = bootGame();
            vm.runInContext(`
                const initialBoard = SnakeEnvironment.prototype.getInitialBoard;
                SnakeEnvironment.prototype.getInitialBoard = function () {
                    const board = initialBoard.call(this);
                    const cycle = new HamiltonianAI({ boardWidth: board.width, boardHeight: board.height });
                    cycle.initialize();
                    return cycle.getInitialBoard(board);
                };
            `, game.context);
            game.selectStrategy(source);
            game.api.reset();
            game.api.start();
            game.api.pause();
            const board = game.api.getGameState();
            const stats = game.api.getStats();
            game.selectStrategy(target);
            assert.equal(game.api.getAIStatus().active, target, `${source} → ${target}`);
            assert.deepEqual(game.api.getGameState(), board);
            assert.deepEqual(game.api.getStats(), stats);
            assert.equal(game.frames.size, 0);
        }
    }
});

test('running switches are deferred until the next tick and the latest request wins', () => {
    const game = bootGame();
    game.api.start();
    game.frame();
    const board = game.api.getGameState();
    const stats = game.api.getStats();
    game.selectStrategy('bfs');
    game.selectStrategy('dfs');
    assert.equal(game.api.getAIStatus().active, 'hamiltonian');
    assert.equal(game.api.getAIStatus().pending, 'dfs');
    assert.deepEqual(game.api.getGameState(), board);
    assert.deepEqual(game.api.getStats(), stats);
    game.frame(10);
    assert.equal(game.api.getAIStatus().active, 'hamiltonian');
    game.frame(100);
    const after = game.api.getGameState();
    assert.equal(game.api.getAIStatus().active, 'dfs');
    assert.equal(game.api.getAIStatus().pending, null);
    assert.deepEqual(position(after.snake[1]), position(board.snake[0]));
    assert.deepEqual(position(after.food), position(board.food));
    assert.equal(after.score, board.score);
    assert.equal(game.api.getState(), 'RUNNING');
    assert.equal(game.api.getStats().gameNumber, stats.gameNumber);
    assert.equal(game.api.getStats().currentGameTime, stats.currentGameTime + 110);
    assert.equal(game.frames.size, 1);
});

test('Hamiltonian rejects an out-of-order body even with a legal first cycle move', () => {
    const game = bootGame();
    game.selectStrategy('bfs');
    game.api.start();
    game.api.pause();
    const board = game.api.getGameState();
    const stats = game.api.getStats();
    assert.equal(vm.runInContext(`
        const snapshot = { ...window.snakeGame.getGameState(),
            width: 20, height: 20, done: false, won: false };
        const candidate = new HamiltonianAI(snapshot);
        candidate.initialize();
        transitionSnakeMove(snapshot, candidate.getNextDirection()).moved;
    `, game.context), true);
    game.selectStrategy('hamiltonian');
    assert.equal(game.api.getAIStatus().active, 'bfs');
    assert.match(game.api.getAIStatus().message, /body.*in order/);
    assert.deepEqual(game.api.getGameState(), board);
    assert.deepEqual(game.api.getStats(), stats);
});

test('a strategy that fails initialization leaves the active strategy and board in place', () => {
    const game = bootGame();
    game.api.start();
    game.api.pause();
    const board = game.api.getGameState();
    vm.runInContext('BFSAI.prototype.initialize = () => { throw new Error("init failed"); };', game.context);
    game.selectStrategy('bfs');
    assert.equal(game.api.getAIStatus().active, 'hamiltonian');
    assert.match(game.api.getAIStatus().message, /init failed/);
    assert.deepEqual(game.api.getGameState(), board);
    game.selectStrategy('constructor');
    assert.match(game.api.getAIStatus().message, /Unknown strategy/);
});

test('a game-over switch configures the next run and preserves the completed result', () => {
    const game = bootGame();
    game.api.start();
    game.forceWallCollision();
    const board = game.api.getGameState();
    const stats = game.api.getStats();
    game.selectStrategy('bfs');
    assert.equal(game.api.getAIStatus().pending, 'bfs');
    assert.deepEqual(game.api.getGameState(), board);
    assert.deepEqual(game.api.getStats(), stats);
    assert.equal(game.timers.size, 1);
    game.advance(1000);
    assert.equal(game.api.getAIStatus().active, 'bfs');
    assert.equal(game.api.getStats().gameNumber, stats.gameNumber + 1);
    assert.equal(game.api.getStats().gamesLost, stats.gamesLost);
});

test('missing, invalid, reversing and thrown decisions pause before any board movement', () => {
    for (const [body, failure] of [
        ['return null;', 'no-path'],
        ['return "constructor";', 'invalid'],
        ['return "DOWN";', 'invalid'],
        ['throw new Error("strategy error");', 'error']
    ]) {
        const game = bootGame();
        game.api.start();
        game.frame();
        const before = game.api.getGameState();
        const run = game.api.getStats().gameNumber;
        vm.runInContext(`HamiltonianAI.prototype.getNextDirection = function () { ${body} };`, game.context);
        game.frame();
        assert.equal(game.api.getAIStatus().failure, failure);
        before.state = 'PAUSED';
        assert.deepEqual(game.api.getGameState(), before);
        assert.equal(game.api.getStats().gameNumber, run);
        assert.equal(game.frames.size, 0);
        assert.equal(game.timers.size, 0);
    }
});

test('switching after an AI failure lets the same run resume', () => {
    const game = bootGame();
    game.api.start();
    game.frame();
    vm.runInContext('HamiltonianAI.prototype.getNextDirection = () => null;', game.context);
    game.frame();
    const board = game.api.getGameState();
    const stats = game.api.getStats();
    game.advance(1000);
    game.selectStrategy('bfs');
    assert.equal(game.api.getAIStatus().failure, null);
    assert.deepEqual(game.api.getGameState(), board);
    assert.deepEqual(game.api.getStats(), stats);
    game.api.pause();
    game.frame();
    assert.equal(game.api.getState(), 'RUNNING');
    assert.equal(game.api.getStats().gameNumber, stats.gameNumber);
    assert.equal(game.api.getStats().currentGameTime, stats.currentGameTime + 110);
    assert.deepEqual(position(game.api.getGameState().snake[1]), position(board.snake[0]));
});

test('strategy inputs and public board snapshots are isolated from the live board', () => {
    const game = bootGame();
    vm.runInContext(`
        HamiltonianAI.prototype.getNextDirection = function () {
            this.snake[0].x = 0;
            this.food.x = 19;
            if (window.snakeGame.getGameState().snake[0].x !== 10) {
                throw new Error('AI changed the UI snapshot');
            }
            return 'UP';
        };
    `, game.context);
    game.api.start();
    const snapshot = game.api.getGameState();
    snapshot.snake[0].x = 5;
    snapshot.food.x = 5;
    game.frame();
    const actual = game.api.getGameState();
    assert.deepEqual(position(actual.snake[0]), [10, 9]);
    assert.deepEqual(position(actual.food), [0, 0]);
});

test('pause stops movement and repeated restart keeps one frame scheduled', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.frame();
    game.click('pause-button');
    const paused = game.api.getGameState();
    assert.equal(game.frames.size, 0);
    game.frame(1000);
    assert.deepEqual(game.api.getGameState(), paused);
    game.click('pause-button');
    assert.equal(game.frames.size, 1);
    game.api.restart();
    game.api.restart();
    assert.equal(game.frames.size, 1);
    assert.equal(game.timers.size, 0);
});

test('Back during the restart delay prevents automatic restart', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.forceWallCollision();
    assert.equal(game.api.getStats().gamesLost, 1);
    assert.equal(game.timers.size, 1);
    game.click('back-button');
    game.advance(2000);
    assert.equal(game.api.getState(), 'READY');
    assert.equal(game.api.getStats().gameNumber, 1);
    assert.equal(game.timers.size, 0);
    assert.equal(game.frames.size, 0);
});

test('a loss schedules one restart and records the loss once', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.forceWallCollision();
    game.frame();
    assert.equal(game.api.getStats().gamesLost, 1);
    assert.equal(game.timers.size, 1);
    game.advance(1000);
    assert.equal(game.api.getState(), 'RUNNING');
    assert.equal(game.api.getStats().gameNumber, 2);
    assert.equal(game.api.getStats().gamesLost, 1);
    assert.equal(game.timers.size, 0);
    assert.equal(game.frames.size, 1);
});

test('total play time counts each running interval once', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.frame();
    game.frame();
    assert.equal(game.api.getStats().totalPlayTime, 220);
});

test('play time excludes time spent paused', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.frame();
    game.click('pause-button');
    game.advance(1000);
    assert.equal(game.api.getStats().totalPlayTime, 110);
    game.click('pause-button');
    game.frame();
    assert.equal(game.api.getStats().currentGameTime, 220);
});

test('Back closes the active run', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.frame();
    game.click('back-button');
    game.advance(1000);
    const stats = game.api.getStats();
    assert.equal(stats.running, false);
    assert.equal(stats.gamesAbandoned, 1);
    assert.equal(stats.gamesCompleted, 0);
    assert.equal(stats.totalPlayTime, 110);
});

test('a terminal tick leaves no animation frame queued', () => {
    const game = bootGame();
    game.click('start-ai-button');
    game.forceWallCollision();
    assert.equal(game.frames.size, 0);
});

test('public restart and reset finalize each unfinished run once', () => {
    const game = bootGame();
    game.api.start();
    game.frame();
    game.api.restart();
    game.frame();
    game.api.pause();
    game.advance(1000);
    game.api.reset();
    game.api.reset();
    const stats = game.api.getStats();
    assert.equal(stats.gamesPlayed, 2);
    assert.equal(stats.gamesAbandoned, 2);
    assert.equal(stats.gamesCompleted, 0);
    assert.equal(stats.totalPlayTime, 220);
    assert.equal(game.frames.size, 0);
    assert.equal(game.timers.size, 0);
});

test('starting a run after game over cancels the pending auto-restart', () => {
    const game = bootGame();
    game.api.start();
    game.forceWallCollision();
    game.api.start();
    game.advance(1000);
    const stats = game.api.getStats();
    assert.equal(stats.gamesPlayed, 2);
    assert.equal(stats.gamesCompleted, 1);
    assert.equal(stats.gamesAbandoned, 0);
    assert.equal(game.timers.size, 0);
    assert.equal(game.frames.size, 1);
});

test('win rate uses completed runs and abandoned food is counted once', () => {
    const context = vm.createContext({ performance: { now: () => 0 },
        console: { log: noop }, setTimeout, clearTimeout });
    new vm.Script(read('game/gameManager.js')).runInContext(context);
    const GameManager = vm.runInContext('GameManager', context);
    const board = { snake: [], score: 0 };
    const manager = new GameManager({ game: board, autoRestart: false });

    manager.startGame();
    board.score = 2;
    manager.endGame(true);
    manager.startGame();
    assert.equal(manager.getSnapshot().currentFoodEaten, 0);
    board.score = 1;
    manager.stop();
    manager.stop();
    manager.startGame();
    const stats = manager.getSnapshot();
    assert.equal(stats.gamesPlayed, 3);
    assert.equal(stats.gamesCompleted, 1);
    assert.equal(stats.gamesAbandoned, 1);
    assert.equal(stats.winRate, 100);
    assert.equal(stats.totalFoodEaten, 3);
});
