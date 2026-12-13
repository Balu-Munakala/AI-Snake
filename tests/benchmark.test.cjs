const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame, runTrial, summarize } = require('../benchmarks/snake.cjs');

const game = loadGame();
const settings = { strategy: 'a-star', seed: 1, size: 4, maxMoves: 300 };
const withoutTiming = ({ decisionMs, ...result }) => result;

test('Safe BFS clears the seeded board where it used to loop two food short', () => {
    const result = runTrial(game, { strategy: 'safe-bfs', seed: 3, size: 6, maxMoves: 1296 });
    assert.equal(result.reason, 'victory');
    assert.equal(result.score, 33);
});

test('a seeded strict run reproduces its outcome independently of decision timing', () => {
    const first = runTrial(game, settings);
    const second = runTrial(game, settings);
    assert.deepEqual(withoutTiming(first), withoutTiming(second));
    assert.equal(first.reason, 'no-path');
    assert.equal(first.fallbackMoves, 0);
    assert.equal(first.decisionMs.length, first.moves + 1);
});

test('assisted moves are attributed to fallback segments', () => {
    const assisted = runTrial(game, { ...settings, mode: 'assisted' });
    const fallbackSegments = assisted.segments.filter(segment => segment.source === 'legal-move-fallback');
    assert.ok(assisted.fallbackMoves > 0);
    assert.equal(fallbackSegments.reduce((sum, segment) => sum + segment.attempts, 0),
        assisted.fallbackMoves);
    assert.equal(assisted.segments.reduce((sum, segment) => sum + segment.food, 0), assisted.score);
    const report = summarize([assisted]);
    assert.equal(report.assistedTrials, 1);
    assert.deepEqual(report.endings, { [assisted.reason]: 1 });
});

test('victory and move limit are recorded separately', () => {
    const options = { ...settings, strategy: 'hamiltonian' };
    const win = runTrial(game, options);
    const capped = runTrial(game, { ...options, maxMoves: 1 });
    assert.equal(win.won, true);
    assert.equal(win.score, 13);
    assert.equal(capped.reason, 'move-limit');
    assert.equal(capped.moves, 1);
    const report = summarize([win, capped]);
    assert.equal(report.winRate, 0.5);
    assert.deepEqual(report.endings, { victory: 1, 'move-limit': 1 });
});

test('cell-tree clears seeded boards and reports completed food gaps', () => {
    for (const seed of [1, 19, 42]) {
        const result = runTrial(game, { strategy: 'cell-tree', size: 6, seed, maxMoves: 1296 });
        assert.equal(result.won, true);
        assert.equal(result.foodGaps.length, 33);
        assert.equal(result.lateFoodGaps.length, 18);
        assert.equal(result.foodGaps.reduce((sum, gap) => sum + gap, 0), result.moves);
        assert.equal(result.fallbackMoves, 0);
    }
});

test('spiral sweeps fill a board in every food mode', () => {
    for (const foodCount of [1, 3, 8]) {
        const run = runTrial(game, { strategy: 'spiral', size: 12, foodCount, seed: 13, maxMoves: 12 ** 4 });
        assert.equal(run.won, true, `food count ${foodCount}`);
        assert.equal(run.score, 141);
        assert.equal(run.fallbackMoves, 0);
    }
});

test('lane sweeps clear the board in every food mode', () => {
    for (const foodCount of [1, 3, 8]) {
        const run = runTrial(game, { strategy: 'lane-sweep', size: 12, foodCount, seed: 13, maxMoves: 12 ** 4 });
        assert.equal(run.reason, 'victory', `food count ${foodCount}`);
        assert.equal(run.score, 141);
        assert.equal(run.fallbackMoves, 0);
    }
});

test('section and split sweeps clear seeded boards in all food modes', () => {
    for (const strategy of ['section-sweep', 'split-sweep']) {
        for (const foodCount of [1, 3, 8]) {
            const run = runTrial(game, { strategy, size: 12, foodCount, seed: 13, maxMoves: 12 ** 4 });
            assert.equal(run.reason, 'victory', `${strategy}, food count ${foodCount}`);
            assert.equal(run.score, 141);
            assert.equal(run.fallbackMoves, 0);
        }
    }
});

test('a repeated board ends a deterministic run before its move limit', () => {
    class LoopEnvironment extends game.SnakeEnvironment {
        reset() {
            super.reset();
            this.food = { x: 0, y: 0 };
            return this.getState();
        }
    }
    class LoopController extends game.AIController {
        decide(board) {
            const { x, y } = board.snake[0];
            const direction = y === 2 ? (x === 2 ? 'RIGHT' : 'DOWN')
                : (x === 3 ? 'LEFT' : 'UP');
            return { kind: 'move', direction };
        }
    }
    const result = runTrial({ ...game, SnakeEnvironment: LoopEnvironment, AIController: LoopController },
        { ...settings, strategy: 'bfs' });
    assert.equal(result.reason, 'repeat');
    assert.equal(result.moves, 6);
    assert.equal(result.score, 0);
});
