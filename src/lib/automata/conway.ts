import type { PointKey, SparseGrid, GridUpdater, Automaton } from "#lib/types.ts";

const ConwayCA: Automaton = {
    numStates: 2,
    updater: (caGrid) => {
        function pKeyToXY(pKey: PointKey) {
            const commaIndex = pKey.indexOf(",");
            const cellX = parseInt(pKey.substring(0, commaIndex));
            const cellY = parseInt(pKey.substring(commaIndex + 1));
            return [cellX, cellY];
        }

        // get list of cells which are nonzero or in the neighborhood of nonzero (all other cells will trivially stay zero)
        let nontrivialCells: Set<PointKey> = new Set();
        for (const cell in caGrid) {
            const [cellX, cellY] = pKeyToXY(cell as PointKey);
            // add all cells in moore neighborhood (and original cell)
            for (let x = cellX - 1; x <= cellX + 1; x++) {
                for (let y = cellY - 1; y <= cellY + 1; y++) {
                    nontrivialCells.add(`${x},${y}`);
                }
            }
        }

        let newGrid: Record<PointKey, number> = {};

        // simple ca rule - conway's game of life
        for (let cell of nontrivialCells) {
            const [cellX, cellY] = pKeyToXY(cell as PointKey);
            let liveNeighborCount = 0;
            for (let x = cellX - 1; x <= cellX + 1; x++) {
                for (let y = cellY - 1; y <= cellY + 1; y++) {
                    liveNeighborCount += +((x != cellX || y != cellY) && caGrid[`${x},${y}`] === 1);
                }
            }
            if (caGrid[cell] === 1) {
                // cell is alive - survive iff 2 or 3 neighbors are alive
                if (liveNeighborCount === 2 || liveNeighborCount === 3) {
                    // cell survives
                    newGrid[`${cellX},${cellY}`] = 1;
                }
                // otherwise, the cell is 0, so we do not add it to updatedGrid.
            }
            else {
                // cell is dead - birth iff 3 live nrighbors
                if (liveNeighborCount === 3) {
                    newGrid[`${cellX},${cellY}`] = 1;
                }
            }
        }

        return newGrid
    },
    colors: {
        0: [0, 0, 0],
        1: [255, 255, 255],
    }
}

export default ConwayCA;