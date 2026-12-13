"use strict";

function buildSectionSweep(width, height, splitRows) {
    const columns = width / 2;
    const rows = height / 2;
    if (columns < 2 || (splitRows && rows < 2)) {
        return buildCellTreeCycle(width, height, true, 0);
    }
    const seamX = Math.floor(columns / 2);
    const seamY = splitRows ? Math.floor(rows / 2) : rows;
    const isHorizontal = (x, y) => (x < seamX) === (y < seamY);

    // Each section is a comb. Three seams (or one for two sections) join every comb into one tree.
    return buildTileLoop(width, height,
        (x, y) => {
            if (x === seamX - 1) return y === 0 || (splitRows && y === rows - 1);
            return isHorizontal(x, y) || y === (y < seamY ? 0 : seamY);
        },
        (x, y) => {
            if (y === seamY - 1) return x === columns - 1;
            return !isHorizontal(x, y) || x === (x < seamX ? 0 : seamX);
        });
}

class SectionSweepAI extends FixedSweepAI {
    buildSweepCycle() {
        return buildSectionSweep(this.width, this.height, true);
    }
}

class SplitSweepAI extends FixedSweepAI {
    buildSweepCycle() {
        return buildSectionSweep(this.width, this.height, false);
    }
}
