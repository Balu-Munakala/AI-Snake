const { writeFileSync } = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { loadGame, seededRandom } = require('../benchmarks/snake.cjs');

function playEpisode(game, { size, seed, values, epsilon = 0, learning = false }) {
    const environment = new game.SnakeEnvironment({
        width: size, height: size, random: seededRandom(seed)
    });
    const explore = seededRandom(seed ^ 0xA5A5A5A5);
    const strategy = game.AIRegistry.create('learned', { boardWidth: size, boardHeight: size, values });
    strategy.initialize();
    let board = environment.reset(strategy.getInitialBoard(environment.getInitialBoard()));
    let moves = 0;
    let sinceFood = 0;
    let longestFoodGap = 0;
    let reason = 'move-limit';
    const phases = { short: { food: 0, moves: 0 }, medium: { food: 0, moves: 0 }, long: { food: 0, moves: 0 } };

    // Moving forward without passing food bounds each pickup by one lap.
    const moveLimit = size ** 4;
    let candidates = strategy.candidates(board);
    while (moves < moveLimit && candidates.length) {
        const chooseRandom = learning && explore() < epsilon;
        const action = chooseRandom
            ? candidates[Math.floor(explore() * candidates.length)]
            : strategy.bestCandidate(candidates);
        const result = environment.step(action.direction);
        if (!result.moved) {
            reason = result.reason;
            break;
        }
        moves++;
        sinceFood++;
        const ate = result.state.score > board.score;
        const fullness = board.snake.length / (size * size);
        const phase = fullness < 0.25 ? phases.short : fullness < 0.5 ? phases.medium : phases.long;
        phase.moves++;
        if (ate) {
            phase.food++;
            longestFoodGap = Math.max(longestFoodGap, sinceFood);
            sinceFood = 0;
        }
        board = result.state;
        candidates = strategy.candidates(board);

        if (learning) {
            const next = strategy.bestCandidate(candidates);
            const reward = (ate ? 1 : 0) + (result.won ? 2 : 0) - 0.035;
            const current = values[action.key] ?? 0;
            const target = reward + (next ? 0.94 * (values[next.key] ?? 0) : 0);
            values[action.key] = current + 0.12 * (target - current);
        }
        if (result.done) {
            reason = result.reason;
            break;
        }
    }
    if (!board.done && !candidates.length && moves < moveLimit) {
        reason = 'no-safe-move';
    }
    return { seed, won: board.won, score: board.score, moves, reason,
        longestFoodGap: Math.max(longestFoodGap, sinceFood), phases };
}

function main() {
    const { values: options } = parseArgs({
        options: {
            episodes: { type: 'string', default: '6' },
            size: { type: 'string', default: '20' },
            evaluation: { type: 'string', default: '3' },
            'evaluation-seed': { type: 'string', default: '300000' },
            write: { type: 'boolean' }
        }
    });
    const episodes = Number(options.episodes);
    const size = Number(options.size);
    const evaluation = Number(options.evaluation);
    const evaluationSeed = Number(options['evaluation-seed']);
    if (!Number.isSafeInteger(episodes) || episodes < 1 || episodes >= 100000 ||
        !Number.isSafeInteger(evaluation) || evaluation < 1 || evaluation > 100000 ||
        !Number.isSafeInteger(evaluationSeed) || evaluationSeed <= episodes ||
        evaluationSeed + evaluation - 1 > 0xFFFFFFFF ||
        !Number.isSafeInteger(size) || size < 2 || size % 2 !== 0) {
        throw new Error('Use 1–99,999 training episodes, 1–100,000 evaluation episodes, and a positive even board size.');
    }

    const game = loadGame();
    const weights = Object.create(null);
    let trainingWins = 0;
    for (let seed = 1; seed <= episodes; seed++) {
        const epsilon = Math.max(0.06, 0.4 * (1 - seed / episodes));
        const run = playEpisode(game, { size, seed, values: weights, epsilon, learning: true });
        trainingWins += Number(run.won);
        if (seed % 6 === 0 || seed === episodes) {
            console.error(`Training ${seed}/${episodes} episodes. Board clears: ${trainingWins}.`);
        }
    }
    const sortedWeights = Object.fromEntries(Object.keys(weights).sort().map(key => [
        key, Number(weights[key].toFixed(6))
    ]));
    const heldOut = Array.from({ length: evaluation }, (_, index) => {
        const seed = evaluationSeed + index;
        return {
            learned: playEpisode(game, { size, seed, values: sortedWeights }),
            withoutTraining: playEpisode(game, { size, seed, values: {} })
        };
    });

    console.log(JSON.stringify({ size, episodes, trainingWins, weights: Object.keys(weights).length, heldOut }, null, 2));
    if (options.write) {
        const file = path.resolve(__dirname, '../ai/learnedSnakeValues.js');
        writeFileSync(file, `"use strict";\n\n// Generated by node training/trainSnake.cjs --episodes ${episodes} --size ${size} --write\nconst LEARNED_SNAKE_VALUES = Object.freeze(${JSON.stringify(sortedWeights, null, 4)});\n`);
    }
}

if (require.main === module) {
    main();
}

module.exports = { playEpisode };
