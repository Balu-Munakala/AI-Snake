const assert = require('node:assert/strict');
const test = require('node:test');
const { loadGame, runTrial, seededRandom } = require('../benchmarks/snake.cjs');
const { playEpisode } = require('../training/trainSnake.cjs');

const game = loadGame();

test('every learned candidate is legal and preserves a usable cycle', () => {
    const environment = new game.SnakeEnvironment({ width: 6, height: 6, random: seededRandom(245) });
    const strategy = game.AIRegistry.create('learned', { boardWidth: 6, boardHeight: 6 });
    strategy.initialize();
    let board = environment.reset(strategy.getInitialBoard(environment.getInitialBoard()));
    let shortcut = false;
    for (let step = 0; !board.done && step < 6 ** 4; step++) {
        const candidates = strategy.candidates(board);
        assert.ok(candidates.length > 0);
        for (const candidate of candidates) {
            const result = game.transitionSnakeMove(board, candidate.direction);
            assert.equal(result.moved, true);
            if (!result.state.won) assert.equal(strategy.getActivationError(result.state), null);
        }
        const choice = strategy.bestCandidate(candidates);
        const head = board.snake[0];
        const index = strategy.positionToIndex.get(`${head.x},${head.y}`);
        const successor = strategy.cycle[(index + 1) % strategy.cycle.length];
        shortcut ||= choice.head.x !== successor.x || choice.head.y !== successor.y;
        board = environment.step(choice.direction).state;
    }
    assert.equal(board.won, true);
    assert.equal(shortcut, true);
});

test('Q-learning updates values deterministically and browser-equivalent benchmark can run the policy', () => {
    const values = {};
    const second = {};
    const options = { size: 4, seed: 19, epsilon: 0.25, learning: true };
    const training = playEpisode(game, { ...options, values });
    assert.deepEqual(training, playEpisode(game, { ...options, values: second }));
    assert.deepEqual(values, second);
    assert.ok(Object.values(values).some(value => value !== 0));
    const result = runTrial(game, { size: 4, seed: 19, maxMoves: 300, strategy: 'learned' });
    assert.equal(result.won, true);
    assert.equal(result.fallbackMoves, 0);
});
