<script lang="ts">
    import type { PointKey, SparseGrid, GridUpdater, Automaton } from "#lib/types.ts";
    import ConwayCA from "#lib/automata/conway.ts";
    import EvoloopCA, { makeSpecies13Loop } from "#lib/automata/evoloop.ts";

    let bounds = $state({
        startX: -20,
        endX: 20,
        startY: -20,
        endY: 20,
    });

    let caGrid: Record<PointKey, number> = $state(makeSpecies13Loop(0, 0));

    let colorsMap: Record<number, [number, number, number]> = $state(EvoloopCA.colors);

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

    function updateGrid() {
        caGrid = EvoloopCA.updater(caGrid);
    }

    let animationInterval: number = $state(-1);
    function playAnimation() {
        animationInterval = setInterval(updateGrid, 100);
    }
    function pauseAnimation() {
        clearInterval(animationInterval);
        animationInterval = -1;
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
<button onclick={() => {
    if (animationInterval === -1) playAnimation();
    else pauseAnimation();
}}>Play/Pause</button>