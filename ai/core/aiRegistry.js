"use strict";

const AI_STRATEGIES = {
    hamiltonian: { AIClass: HamiltonianAI, label: "Hamiltonian" },
    bfs: { AIClass: BFSAI, label: "BFS", pathStyle: { strokeStyle: "rgba(255, 214, 102, 0.8)", lineWidth: 2.5 } },
    "safe-bfs": { AIClass: SafeBFSAI, label: "Safe BFS", pathStyle: { strokeStyle: "rgba(126, 255, 180, 0.9)", lineWidth: 3 } },
    dfs: { AIClass: DFSAI, label: "DFS", pathStyle: { strokeStyle: "rgba(255, 126, 126, 0.9)", lineWidth: 3 } },
    "a-star": { AIClass: AStarAI, label: "A*", pathStyle: { strokeStyle: "rgba(204, 172, 255, 0.9)", lineWidth: 3 } },
    learned: { AIClass: LearnedSnakeAI, label: "Adaptive shortcuts", pathStyle: { strokeStyle: "#70ead9", lineWidth: 3 } },
    "cell-tree": { AIClass: CellTreeAI, label: "Cell tree" },
    spiral: { AIClass: SpiralAI, label: "Spiral sweep" },
    "lane-sweep": { AIClass: LaneSweepAI, label: "Lane sweep" },
    "section-sweep": { AIClass: SectionSweepAI, label: "Section sweep" },
    "split-sweep": { AIClass: SplitSweepAI, label: "Split sweep" }
};


function createAI(strategy, config) {

    if (!AIRegistry.hasStrategy(strategy)) {
        throw new Error(
            `Unsupported AI strategy: ${strategy}`
        );
    }

    return new AI_STRATEGIES[strategy].AIClass(config);
}


const AIRegistry = Object.freeze({

    getStrategies() {
        return Object.keys(
            AI_STRATEGIES
        );
    },

    hasStrategy(strategy) {
        return typeof strategy === "string" && Object.hasOwn(AI_STRATEGIES, strategy);
    },

    getLabel(strategy) {
        return AI_STRATEGIES[strategy]?.label ?? strategy;
    },

    getPathStyle(strategy) {
        return AI_STRATEGIES[strategy]?.pathStyle;
    },

    create(strategy, config) {
        return createAI(
            strategy,
            config
        );
    }

});
