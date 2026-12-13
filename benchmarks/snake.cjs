const { readFileSync } = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { parseArgs } = require('node:util');
const vm = require('node:vm');

function loadGame() {
    const root = path.resolve(__dirname, '..');
    const scripts = require('../frontend/game-scripts.json');
    const firstPresentationScript = scripts.indexOf('game/game.js');
    if (firstPresentationScript < 0) {
        throw new Error('Could not find the game entry point in the runtime script list.');
    }

    const context = vm.createContext({ structuredClone, console: { log() {}, error() {} } });
    for (const file of scripts.slice(0, firstPresentationScript)) {
        vm.runInContext(readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
    }
    return vm.runInContext('({ AIRegistry, AIController, SnakeEnvironment, transitionSnakeMove, SNAKE_DIRECTIONS })', context);
}

function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), state | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    };
}

function runTrial(game, { strategy, seed, maxMoves, mode = 'strict', size = 20, foodCount = 1 }) {
    const environment = new game.SnakeEnvironment({
        width: size, height: size, foodCount, random: seededRandom(seed)
    });
    const controller = new game.AIController(game.AIRegistry);
    const initialBoard = environment.getInitialBoard();
    const request = controller.request(strategy);
    const activation = request.error ? request : controller.applyPending(initialBoard, true);
    if (activation?.error) {
        throw new Error(`${strategy}: ${activation.error}`);
    }
    let board = environment.reset(controller.strategy.getInitialBoard?.(initialBoard) ?? initialBoard);
    let moves = 0;
    let fallbackMoves = 0;
    let reason = 'move-limit';
    const segments = [];
    const decisionMs = [];
    const foodGaps = [];
    const lateFoodGaps = [];
    let lastFoodMove = 0;
    const seen = new Set();

    while (moves < maxMoves) {
        // Between food pickups the RNG is untouched, and every strategy replans deterministically.
        const key = `${board.direction}:${board.snake.map(cell => cell.y * size + cell.x).join(',')}`;
        if (seen.has(key)) {
            reason = 'repeat';
            break;
        }
        seen.add(key);

        const start = performance.now();
        const decision = controller.decide(board);
        let direction = decision.direction;
        let source = strategy;
        if (mode === 'assisted' && decision.kind === 'no-path') {
            direction = Object.keys(game.SNAKE_DIRECTIONS).find(
                action => game.transitionSnakeMove(board, action).moved
            );
            if (direction) {
                source = 'legal-move-fallback';
                fallbackMoves++;
            }
        }
        decisionMs.push(performance.now() - start);

        if (!direction) {
            reason = decision.kind;
            break;
        }

        const result = environment.step(direction);
        const segment = segments.at(-1);
        if (segment?.source !== source) {
            segments.push({ source, attempts: 1, food: result.state.score - board.score });
        } else {
            segment.attempts++;
            segment.food += result.state.score - board.score;
        }
        moves += Number(result.moved);
        if (result.state.score > board.score) {
            const gap = moves - lastFoodMove;
            foodGaps.push(gap);
            if (board.snake.length >= size * size / 2) lateFoodGaps.push(gap);
            lastFoodMove = moves;
            seen.clear();
        }
        board = result.state;
        if (result.done || !result.moved) {
            reason = result.reason;
            break;
        }
    }

    return { strategy, mode, seed, score: board.score, moves, won: board.won, reason,
        fallbackMoves, segments, decisionMs, foodGaps, lateFoodGaps };
}

function summarize(trials) {
    const decisions = trials.flatMap(trial => trial.decisionMs).sort((a, b) => a - b);
    const p95 = samples => samples.length ? samples[Math.ceil(samples.length * 0.95) - 1] : null;
    const mergeGaps = key => trials.flatMap(trial => trial[key]).sort((a, b) => a - b);
    const totals = { wins: 0, score: 0, moves: 0, assistedTrials: 0, fallbackMoves: 0 };
    const endings = {};
    for (const trial of trials) {
        totals.wins += Number(trial.won);
        totals.score += trial.score;
        totals.moves += trial.moves;
        totals.assistedTrials += Number(trial.fallbackMoves > 0);
        totals.fallbackMoves += trial.fallbackMoves;
        endings[trial.reason] = (endings[trial.reason] ?? 0) + 1;
    }
    return {
        trials: trials.length,
        wins: totals.wins,
        winRate: totals.wins / trials.length,
        meanScore: totals.score / trials.length,
        meanMoves: totals.moves / trials.length,
        decisions: decisions.length,
        meanDecisionMs: decisions.reduce((sum, value) => sum + value, 0) / decisions.length,
        p95DecisionMs: p95(decisions),
        p95FoodGap: p95(mergeGaps('foodGaps')),
        p95LateFoodGap: p95(mergeGaps('lateFoodGaps')),
        assistedTrials: totals.assistedTrials,
        fallbackMoves: totals.fallbackMoves,
        endings
    };
}

function positiveInteger(value, name, minimum = 1) {
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < minimum) {
        throw new Error(`--${name} must be an integer of at least ${minimum}.`);
    }
    return number;
}

function main() {
    const { values } = parseArgs({
        options: {
            trials: { type: 'string', default: '5' },
            seed: { type: 'string', default: '1' },
            size: { type: 'string', default: '20' },
            food: { type: 'string', default: '1' },
            'max-moves': { type: 'string', default: '100000' },
            mode: { type: 'string', default: 'strict' },
            strategy: { type: 'string' },
            json: { type: 'boolean' }
        }
    });
    const trials = positiveInteger(values.trials, 'trials');
    const firstSeed = positiveInteger(values.seed, 'seed', 0);
    if (firstSeed + trials - 1 > 0xFFFFFFFF) {
        throw new Error('The final seed must fit in an unsigned 32-bit integer.');
    }
    const size = positiveInteger(values.size, 'size', 2);
    const foodCount = positiveInteger(values.food, 'food');
    const maxMoves = positiveInteger(values['max-moves'], 'max-moves');
    if (!['strict', 'assisted'].includes(values.mode)) {
        throw new Error('--mode must be strict or assisted.');
    }
    const game = loadGame();
    const strategies = values.strategy ? [values.strategy] : game.AIRegistry.getStrategies();
    const results = strategies.map(strategy => {
        const runs = Array.from({ length: trials }, (_, index) =>
            runTrial(game, { strategy, seed: firstSeed + index, size, foodCount, maxMoves, mode: values.mode }));
        return {
            strategy,
            ...summarize(runs),
            runs: runs.map(({ decisionMs, ...run }) => run)
        };
    });
    const settings = { mode: values.mode, size, foodCount, firstSeed, trials, maxMoves };
    if (values.json) {
        console.log(JSON.stringify({ settings, results }, null, 2));
        return;
    }
    console.log(JSON.stringify(settings));
    console.table(results.map(({ runs, endings, ...result }) => ({
        ...result,
        winRate: `${(100 * result.winRate).toFixed(1)}%`,
        meanScore: result.meanScore.toFixed(1),
        meanMoves: result.meanMoves.toFixed(1),
        meanDecisionMs: result.meanDecisionMs.toFixed(4),
        p95DecisionMs: result.p95DecisionMs.toFixed(4),
        endings: JSON.stringify(endings)
    })));
}

if (require.main === module) {
    try {
        main();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { loadGame, runTrial, seededRandom, summarize };
