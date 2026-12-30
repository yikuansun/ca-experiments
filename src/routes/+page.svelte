<script lang="ts">
    import type { PointKey, SparseGrid, Automaton } from "#lib/types.ts";
    import EvoloopCA, { makeSpecies13Loop } from "#lib/automata/evoloop.ts";
    import { pan, zoom, cursorFraction, wheelDeltaToZoomFactor } from "#lib/viewport.ts";

    // -------------------------------------------------------------------------
    // Viewport state
    // -------------------------------------------------------------------------
    let bounds = $state({
        startX: -5,
        endX:   40,
        startY: -5,
        endY:   25,
    });

    // Size of one cell in CSS pixels.
    let cellSize = $state(12);

    // -------------------------------------------------------------------------
    // CA state
    // -------------------------------------------------------------------------
    let caGrid: SparseGrid = $state(makeSpecies13Loop(0, 0));
    let colorsMap = $state(EvoloopCA.colors);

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

    // -------------------------------------------------------------------------
    // Panning helpers
    // -------------------------------------------------------------------------

    // Sub-pixel accumulator shared across pan gestures so fractional cell
    // deltas don't get lost between events.
    let panAcc = { x: 0, y: 0 };

    function applyPan(dx: number, dy: number) {
        bounds = pan(bounds, dx, dy, cellSize, panAcc);
    }

    // -------------------------------------------------------------------------
    // Zoom helpers
    // -------------------------------------------------------------------------

    // Reference to the grid table element, bound via `bind:this`.
    let gridEl: HTMLTableElement;

    function applyZoom(factor: number, e: MouseEvent | WheelEvent) {
        const { fx, fy } = cursorFraction(e, gridEl);
        const result = zoom(bounds, cellSize, factor, fx, fy);
        bounds   = result.bounds;
        cellSize = result.cellSize;
    }

    // -------------------------------------------------------------------------
    // Wheel / trackpad (on the grid element)
    // -------------------------------------------------------------------------

    function onWheel(e: WheelEvent) {
        e.preventDefault();

        // ctrlKey is set by the browser for pinch-zoom gestures as well as
        // Ctrl+scroll and Alt+scroll.
        if (e.ctrlKey || e.altKey) {
            applyZoom(wheelDeltaToZoomFactor(e.deltaY), e);
        } else {
            // Plain scroll or trackpad slide — pan.
            // deltaMode 0 = pixels (trackpad), 1 = lines, 2 = pages.
            let dx = e.deltaX;
            let dy = e.deltaY;
            if (e.deltaMode === 1) { dx *= cellSize; dy *= cellSize; }
            if (e.deltaMode === 2) { dx *= cellSize * 10; dy *= cellSize * 10; }
            applyPan(dx, dy);
        }
    }

    // -------------------------------------------------------------------------
    // Middle-mouse / right-mouse drag — pan
    // -------------------------------------------------------------------------

    let isDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    function onMouseDown(e: MouseEvent) {
        // Button 1 = middle, button 2 = right
        if (e.button === 1 || e.button === 2) {
            isDragging = true;
            lastDragX = e.clientX;
            lastDragY = e.clientY;
            e.preventDefault();
        }
    }

    function onMouseMove(e: MouseEvent) {
        if (!isDragging) return;
        applyPan(e.clientX - lastDragX, e.clientY - lastDragY);
        lastDragX = e.clientX;
        lastDragY = e.clientY;
    }

    function onMouseUp(e: MouseEvent) {
        if (e.button === 1 || e.button === 2) {
            isDragging = false;
            panAcc = { x: 0, y: 0 };
        }
    }

    // Reset if cursor leaves the window mid-drag.
    function onMouseLeave() {
        isDragging = false;
        panAcc = { x: 0, y: 0 };
    }

    function onContextMenu(e: MouseEvent) {
        // Suppress the context menu when dragging with right-click.
        e.preventDefault();
    }
</script>

<!--
    passive:false lets us call preventDefault() inside onWheel so the
    browser doesn't scroll the page while we pan/zoom the grid.
-->
<svelte:window
    onmousemove={onMouseMove}
    onmouseup={onMouseUp}
    onmouseleave={onMouseLeave}
/>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<table
    bind:this={gridEl}
    class="border-collapse select-none cursor-crosshair"
    onwheel={onWheel}
    onmousedown={onMouseDown}
    oncontextmenu={onContextMenu}
    style="touch-action: none;"
>
    <tbody>
        {#each { length: Math.round(bounds.endY - bounds.startY) }, row}
            <tr>
                {#each { length: Math.round(bounds.endX - bounds.startX) }, col}
                    {let x = $derived(Math.floor(col + bounds.startX))}
                    {let y = $derived(Math.floor(row + bounds.startY))}
                    {let cellValue = $derived(caGrid[`${x},${y}`] || 0)}
                    {let color = $derived(colorsMap[cellValue])}
                    <td
                        style:width="{cellSize}px"
                        style:height="{cellSize}px"
                        style:background-color="rgb({color[0]},{color[1]},{color[2]})"
                        class="border border-neutral-800 p-0"
                    ></td>
                {/each}
            </tr>
        {/each}
    </tbody>
</table>

<div class="mt-2 flex gap-2 items-center">
    <button onclick={() => updateGrid()}>Step</button>
    <button onclick={() => {
        if (animationInterval === -1) playAnimation();
        else pauseAnimation();
    }}>{animationInterval === -1 ? "Play" : "Pause"}</button>
</div>
