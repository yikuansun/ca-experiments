<script lang="ts">
    type PointKey = `${number},${number}`;

    let bounds = $state({
        startX: -20,
        endX: 20,
        startY: -20,
        endY: 20,
    });

    let caGrid: Record<PointKey, number> = $state({
        "0,0": 1,
        "1,1": 1,
        "1,2": 1,
        "0,2": 1,
        "-1,2": 1,
    });

    let colorsMap: Record<number, [number, number, number]> = $state({
        0: [0, 0, 0],
        1: [256, 256, 256],
    });

    function scrollDisplay(direction: "up" | "down" | "left" | "right") {
        if (direction === "up") {
            bounds = {...bounds, startY: bounds.startY - 1, endY: bounds.endY - 1};
        }
        else if (direction === "down") {
                bounds = {...bounds, startY: bounds.startY + 1, endY: bounds.endY + 1};
        }
        else if (direction === "left") {
                bounds = {...bounds, startX: bounds.startX - 1, endX: bounds.endX - 1};
        }
        else {
                bounds = {...bounds, startX: bounds.startX + 1, endX: bounds.endX + 1};
        }
    }

    function pKeyToXY(pKey: PointKey) {
            const commaIndex = pKey.indexOf(",");
            const cellX = parseInt(pKey.substring(0, commaIndex));
            const cellY = parseInt(pKey.substring(commaIndex + 1));
            return [cellX, cellY];

    }

    function updateGrid() {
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

        caGrid = newGrid;
    }
</script>

<table class="border-collapse">
    <tbody>
        {#each { length: bounds.endY - bounds.startY }, row}
            <tr>
                {#each { length: bounds.endX - bounds.startX }, col}
                    {let x = $derived(col + bounds.startX)}
                    {let y = $derived(row + bounds.startY)}
                    {let cellValue = $derived(caGrid[`${x},${y}`] || 0)}
                    {let color = $derived(colorsMap[cellValue])}
                    <td class="w-3 h-3 border border-neutral-800"
                        style:background-color="rgb({color[0]},{color[1]},{color[2]})"></td>
                {/each}
            </tr>
        {/each}
    </tbody>
</table>

<table>
    <tbody>
        <tr>
            <td></td>
            <td>
                <button onclick={() => scrollDisplay("up")}>Up</button>
            </td>
        </tr>
        <tr>
            <td>
                <button onclick={() => scrollDisplay("left")}>Left</button>
            </td>
            <td></td>
            <td>
                <button onclick={() => scrollDisplay("right")}>Right</button>
            </td>
        </tr>
        <tr>
            <td></td>
            <td>
                <button onclick={() => scrollDisplay("down")}>Down</button>
            </td>
            <td></td>
        </tr>
    </tbody>
</table>

<button onclick={() => updateGrid()}>Update</button>