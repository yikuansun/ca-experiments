/**
 * Viewport helpers for panning and zooming the CA grid.
 *
 * Coordinate conventions
 * ----------------------
 * bounds     – the range of CA cell coordinates visible on screen
 * cellSize   – rendered size of one cell in CSS pixels
 * pivot      – a point that should remain fixed on screen during a zoom,
 *              expressed as fractional offsets (0–1) within the grid element
 */

export interface Bounds {
    startX: number;
    endX: number;
    startY: number;
    endY: number;
}

// ---------------------------------------------------------------------------
// Pan
// ---------------------------------------------------------------------------

/**
 * Shift bounds by (dx, dy) cells.  Fractional deltas are accumulated and
 * applied as whole cells so callers can pass raw pixel deltas.
 */
export function pan(
    bounds: Bounds,
    pixelDeltaX: number,
    pixelDeltaY: number,
    cellSize: number,
    accumulator: { x: number; y: number },
): Bounds {
    accumulator.x += pixelDeltaX;
    accumulator.y += pixelDeltaY;

    const cellsX = Math.trunc(accumulator.x / cellSize);
    const cellsY = Math.trunc(accumulator.y / cellSize);

    if (cellsX === 0 && cellsY === 0) return bounds;

    accumulator.x -= cellsX * cellSize;
    accumulator.y -= cellsY * cellSize;

    return {
        startX: bounds.startX + cellsX,
        endX:   bounds.endX   + cellsX,
        startY: bounds.startY + cellsY,
        endY:   bounds.endY   + cellsY,
    };
}

// ---------------------------------------------------------------------------
// Zoom
// ---------------------------------------------------------------------------

const MIN_CELL_SIZE = 2;   // px
const MAX_CELL_SIZE = 64;  // px
const MIN_CELLS_VISIBLE = 4;

/**
 * Zoom the viewport by a scale factor around a pivot expressed as
 * fractional (0–1) coordinates within the visible bounds.
 *
 * @param bounds      current bounds
 * @param cellSize    current cell size in px
 * @param factor      >1 to zoom in, <1 to zoom out
 * @param pivotFracX  horizontal fraction of the grid element (0 = left edge)
 * @param pivotFracY  vertical fraction of the grid element (0 = top edge)
 */
export function zoom(
    bounds: Bounds,
    cellSize: number,
    factor: number,
    pivotFracX: number,
    pivotFracY: number,
): { bounds: Bounds; cellSize: number } {
    const newCellSize = Math.min(
        MAX_CELL_SIZE,
        Math.max(MIN_CELL_SIZE, cellSize * factor),
    );
    const actualFactor = newCellSize / cellSize;

    const widthCells  = bounds.endX - bounds.startX;
    const heightCells = bounds.endY - bounds.startY;

    // Cell-coordinate of the pivot point before zoom.
    const pivotCellX = bounds.startX + pivotFracX * widthCells;
    const pivotCellY = bounds.startY + pivotFracY * heightCells;

    // New dimensions in cells (zoom in → fewer cells visible).
    const newWidth  = Math.max(MIN_CELLS_VISIBLE, widthCells  / actualFactor);
    const newHeight = Math.max(MIN_CELLS_VISIBLE, heightCells / actualFactor);

    // Reposition so the pivot cell stays under the cursor.
    const newStartX = pivotCellX - pivotFracX * newWidth;
    const newStartY = pivotCellY - pivotFracY * newHeight;

    return {
        cellSize: newCellSize,
        bounds: {
            startX: newStartX,
            endX:   newStartX + newWidth,
            startY: newStartY,
            endY:   newStartY + newHeight,
        },
    };
}

// ---------------------------------------------------------------------------
// Event helpers
// ---------------------------------------------------------------------------

/**
 * Returns fractional (0–1) cursor position within a DOM element.
 */
export function cursorFraction(
    e: MouseEvent | WheelEvent,
    el: HTMLElement,
): { fx: number; fy: number } {
    const rect = el.getBoundingClientRect();
    return {
        fx: (e.clientX - rect.left) / rect.width,
        fy: (e.clientY - rect.top)  / rect.height,
    };
}

/**
 * Maps a wheel event's deltaY to a zoom factor.
 * Uses a moderate exponential scale so both coarse scroll wheels and fine
 * trackpad gestures feel natural.
 */
export function wheelDeltaToZoomFactor(deltaY: number): number {
    // deltaY is typically ±100 for a scroll wheel click, ±3–10 for trackpad.
    // Clamp to avoid huge single-event jumps.
    const clamped = Math.max(-300, Math.min(300, deltaY));
    return Math.exp(-clamped * 0.003);
}
