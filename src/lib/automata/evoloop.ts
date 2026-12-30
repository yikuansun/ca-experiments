/**
 * Sayama's Evoloop
 *
 * A 9-state, 5-neighbour (von Neumann) cellular automaton introduced in:
 *   Sayama, H. (1999). A new structurally dissolvable self-reproducing loop
 *   evolving in a simple cellular automata space. Artificial Life, 5(4), 343-365.
 *
 * States
 * ------
 *  0  background / empty
 *  1  sheath core signal
 *  2  sheath wall
 *  3  turn signal
 *  4  extend arm signal
 *  5  construct signal
 *  6  finish signal
 *  7  make-loop signal
 *  8  dissolution (structural death)
 *
 * The transition function uses a CTRBL (Center-Top-Right-Bottom-Left) lookup
 * with rotational symmetry: every listed rule implicitly covers all four
 * 90° rotations of the neighbourhood.  Undefined combinations are handled
 * by Sayama's dissolution / clean-up algorithm.
 */

import type { Automaton, PointKey, SparseGrid } from "#lib/types.ts";

// ---------------------------------------------------------------------------
// Rule table (source entries only — rotations are expanded below)
// Each entry is [C, T, R, B, L, next_C].
// ---------------------------------------------------------------------------
type Rule = [number, number, number, number, number, number];

const SOURCE_RULES: Rule[] = [
    [0, 0, 0, 0, 1, 2],
    [1, 0, 2, 0, 2, 1],
    [1, 1, 2, 7, 2, 7],
    [2, 0, 1, 7, 2, 2],
    [2, 1, 3, 2, 2, 2],
    [4, 0, 1, 2, 5, 0],
    [0, 0, 0, 0, 4, 3],
    [1, 0, 2, 1, 1, 1],
    [1, 1, 2, 7, 3, 5],
    [2, 0, 2, 0, 2, 2],
    [2, 1, 4, 2, 2, 2],
    [4, 0, 1, 6, 2, 0],
    [0, 0, 0, 1, 2, 2],
    [1, 0, 2, 1, 2, 1],
    [1, 1, 3, 2, 2, 1],
    [2, 0, 2, 0, 3, 2],
    [2, 1, 6, 2, 2, 2],
    [4, 0, 2, 1, 2, 0],
    [0, 0, 0, 1, 5, 2],
    [1, 0, 2, 1, 3, 1],
    [1, 1, 3, 3, 2, 1],
    [2, 0, 2, 0, 5, 2],
    [2, 1, 7, 2, 2, 2],
    [4, 0, 2, 1, 5, 0],
    [0, 0, 0, 2, 1, 2],
    [1, 0, 2, 2, 1, 1],
    [1, 1, 5, 4, 2, 4],
    [2, 0, 2, 0, 6, 5],
    [2, 2, 2, 2, 4, 2],
    [4, 0, 2, 2, 2, 1],
    [0, 0, 0, 2, 4, 2],
    [1, 0, 2, 2, 4, 4],
    [1, 1, 5, 7, 2, 7],
    [2, 0, 2, 0, 7, 3],
    [2, 2, 2, 2, 7, 2],
    [4, 0, 2, 3, 2, 1],
    [0, 0, 0, 4, 2, 2],
    [1, 0, 2, 2, 7, 7],
    [1, 1, 6, 2, 4, 4],
    [2, 0, 2, 1, 2, 2],
    [2, 2, 2, 3, 4, 2],
    [4, 0, 2, 6, 2, 6],
    [0, 0, 0, 4, 5, 2],
    [1, 0, 2, 3, 2, 4],
    [1, 1, 6, 2, 7, 7],
    [2, 0, 2, 1, 5, 2],
    [2, 2, 2, 3, 7, 2],
    [4, 0, 3, 1, 2, 0],
    [0, 0, 0, 7, 5, 2],
    [1, 0, 2, 4, 1, 4],
    [1, 2, 2, 2, 4, 4],
    [2, 0, 2, 2, 1, 2],
    [2, 2, 2, 4, 3, 2],
    [4, 0, 3, 2, 2, 1],
    [0, 0, 1, 0, 2, 2],
    [1, 0, 2, 4, 2, 4],
    [1, 2, 2, 2, 7, 7],
    [2, 0, 2, 2, 2, 2],
    [2, 2, 2, 4, 4, 2],
    [5, 0, 0, 0, 2, 5],
    [0, 0, 2, 1, 4, 1],
    [1, 0, 2, 4, 3, 4],
    [1, 2, 2, 4, 3, 4],
    [2, 0, 2, 2, 3, 2],
    [2, 2, 2, 7, 3, 2],
    [5, 0, 0, 1, 2, 5],
    [0, 0, 2, 1, 7, 1],
    [1, 0, 2, 5, 1, 1],
    [1, 2, 2, 7, 3, 7],
    [2, 0, 2, 3, 2, 3],
    [2, 2, 2, 7, 7, 2],
    [5, 0, 0, 2, 1, 5],
    [0, 0, 2, 3, 2, 2],
    [1, 0, 2, 5, 2, 7],
    [1, 2, 3, 2, 4, 4],
    [2, 0, 2, 4, 2, 2],
    [2, 2, 3, 2, 4, 3],
    [5, 0, 0, 2, 3, 2],
    [0, 1, 1, 2, 2, 1],
    [1, 0, 2, 5, 4, 3],
    [1, 2, 3, 2, 7, 7],
    [2, 0, 2, 4, 5, 2],
    [2, 2, 3, 2, 7, 3],
    [5, 0, 0, 2, 4, 5],
    [0, 1, 2, 1, 2, 1],
    [1, 0, 2, 5, 7, 7],
    [1, 2, 4, 2, 6, 6],
    [2, 0, 2, 5, 2, 5],
    [3, 0, 0, 0, 1, 3],
    [5, 0, 0, 2, 7, 5],
    [0, 1, 2, 3, 2, 1],
    [1, 0, 2, 7, 1, 7],
    [1, 2, 4, 3, 3, 3],
    [2, 0, 2, 6, 2, 0],
    [3, 0, 0, 0, 2, 2],
    [5, 0, 0, 4, 2, 5],
    [0, 1, 2, 4, 2, 1],
    [1, 0, 2, 7, 2, 7],
    [1, 2, 6, 2, 7, 6],
    [2, 0, 2, 6, 5, 0],
    [3, 0, 0, 0, 3, 2],
    [5, 0, 0, 7, 2, 5],
    [0, 1, 2, 4, 5, 1],
    [1, 0, 2, 7, 3, 5],
    [2, 0, 0, 0, 1, 2],
    [2, 0, 2, 7, 2, 2],
    [3, 0, 0, 0, 4, 3],
    [5, 0, 2, 0, 2, 2],
    [0, 1, 2, 5, 2, 6],
    [1, 0, 5, 1, 2, 1],
    [2, 0, 0, 0, 2, 2],
    [2, 0, 2, 7, 5, 2],
    [3, 0, 0, 0, 7, 4],
    [5, 0, 2, 0, 5, 2],
    [0, 1, 2, 6, 2, 6],
    [1, 0, 5, 4, 2, 4],
    [2, 0, 0, 0, 4, 2],
    [2, 0, 3, 1, 2, 2],
    [3, 0, 0, 1, 2, 3],
    [5, 0, 2, 1, 2, 5],
    [0, 1, 2, 7, 2, 1],
    [1, 0, 5, 7, 2, 7],
    [2, 0, 0, 0, 5, 2],
    [2, 0, 3, 2, 2, 2],
    [3, 0, 0, 3, 2, 2],
    [5, 0, 2, 1, 5, 2],
    [0, 1, 2, 7, 5, 1],
    [1, 0, 6, 2, 1, 1],
    [2, 0, 0, 0, 6, 0],
    [2, 0, 3, 4, 2, 2],
    [3, 0, 0, 4, 2, 1],
    [5, 0, 2, 4, 2, 5],
    [0, 1, 3, 4, 2, 1],
    [1, 0, 6, 2, 4, 4],
    [2, 0, 0, 0, 7, 1],
    [2, 0, 3, 4, 5, 2],
    [3, 0, 1, 0, 2, 1],
    [5, 0, 2, 7, 2, 5],
    [0, 1, 3, 7, 2, 1],
    [1, 0, 6, 2, 7, 7],
    [2, 0, 0, 1, 2, 2],
    [2, 0, 3, 7, 2, 2],
    [3, 0, 1, 2, 5, 0],
    [5, 0, 3, 1, 2, 0],
    [0, 1, 4, 2, 2, 1],
    [1, 1, 1, 1, 2, 1],
    [2, 0, 0, 1, 5, 2],
    [2, 0, 4, 1, 2, 2],
    [3, 0, 2, 1, 2, 3],
    [6, 0, 2, 0, 2, 2],
    [0, 1, 4, 2, 5, 1],
    [1, 1, 1, 2, 2, 1],
    [2, 0, 0, 2, 1, 2],
    [2, 0, 4, 2, 2, 2],
    [3, 0, 2, 4, 2, 3],
    [6, 0, 2, 1, 2, 2],
    [0, 1, 4, 3, 2, 1],
    [1, 1, 1, 2, 4, 4],
    [2, 0, 0, 2, 2, 2],
    [2, 0, 4, 4, 2, 2],
    [3, 0, 2, 5, 2, 1],
    [6, 0, 2, 2, 2, 0],
    [0, 1, 4, 3, 5, 1],
    [1, 1, 1, 2, 5, 1],
    [2, 0, 0, 2, 3, 2],
    [2, 0, 5, 1, 2, 2],
    [3, 0, 2, 7, 2, 3],
    [6, 0, 2, 4, 2, 2],
    [0, 1, 4, 4, 2, 1],
    [1, 1, 1, 2, 7, 7],
    [2, 0, 0, 2, 4, 2],
    [2, 0, 5, 4, 2, 5],
    [3, 0, 3, 3, 2, 1],
    [6, 0, 2, 7, 2, 2],
    [0, 1, 4, 6, 2, 1],
    [1, 1, 1, 6, 2, 1],
    [2, 0, 0, 2, 6, 0],
    [2, 0, 5, 7, 2, 5],
    [3, 1, 2, 1, 2, 3],
    [6, 1, 2, 2, 2, 0],
    [0, 1, 7, 2, 2, 1],
    [1, 1, 2, 1, 2, 1],
    [2, 0, 0, 2, 7, 2],
    [2, 0, 6, 1, 2, 5],
    [3, 1, 2, 4, 2, 3],
    [6, 2, 2, 2, 4, 0],
    [0, 1, 7, 2, 5, 1],
    [1, 1, 2, 1, 3, 1],
    [2, 0, 0, 3, 2, 4],
    [2, 0, 6, 2, 1, 2],
    [3, 1, 2, 5, 2, 1],
    [6, 2, 2, 2, 7, 0],
    [0, 1, 7, 5, 6, 1],
    [1, 1, 2, 1, 5, 1],
    [2, 0, 0, 4, 2, 3],
    [2, 0, 6, 4, 2, 5],
    [3, 1, 2, 7, 2, 3],
    [7, 0, 1, 0, 2, 0],
    [0, 1, 7, 6, 2, 1],
    [1, 1, 2, 2, 2, 1],
    [2, 0, 0, 4, 5, 2],
    [2, 0, 6, 7, 2, 5],
    [3, 2, 4, 2, 4, 3],
    [7, 0, 1, 1, 2, 0],
    [0, 1, 7, 7, 2, 1],
    [1, 1, 2, 2, 4, 4],
    [2, 0, 0, 5, 4, 5],
    [2, 0, 7, 1, 2, 2],
    [3, 2, 4, 2, 5, 1],
    [7, 0, 1, 2, 2, 0],
    [1, 0, 0, 0, 1, 1],
    [1, 1, 2, 2, 7, 7],
    [2, 0, 0, 5, 7, 5],
    [2, 0, 7, 2, 2, 2],
    [3, 2, 4, 2, 7, 3],
    [7, 0, 1, 2, 5, 0],
    [1, 0, 0, 1, 2, 1],
    [1, 1, 2, 3, 2, 1],
    [2, 0, 0, 6, 2, 0],
    [2, 0, 7, 7, 2, 2],
    [3, 2, 5, 2, 7, 1],
    [7, 0, 1, 6, 2, 0],
    [1, 0, 0, 2, 1, 1],
    [1, 1, 2, 4, 2, 4],
    [2, 0, 0, 7, 2, 2],
    [2, 1, 1, 2, 2, 2],
    [3, 2, 7, 2, 7, 3],
    [7, 0, 2, 1, 2, 0],
    [1, 0, 0, 2, 4, 4],
    [1, 1, 2, 4, 3, 4],
    [2, 0, 0, 7, 5, 2],
    [2, 1, 2, 2, 2, 2],
    [4, 0, 0, 0, 0, 1],
    [7, 0, 2, 1, 5, 0],
    [1, 0, 0, 2, 7, 7],
    [1, 1, 2, 5, 2, 7],
    [2, 0, 1, 0, 2, 2],
    [2, 1, 2, 2, 3, 2],
    [4, 0, 0, 0, 2, 1],
    [7, 0, 2, 2, 2, 1],
    [1, 0, 1, 2, 1, 1],
    [1, 1, 2, 5, 4, 3],
    [2, 0, 1, 1, 2, 2],
    [2, 1, 2, 2, 4, 2],
    [4, 0, 1, 0, 2, 0],
    [7, 0, 2, 3, 2, 0],
    [1, 0, 1, 2, 4, 4],
    [1, 1, 2, 5, 7, 7],
    [2, 0, 1, 2, 2, 2],
    [2, 1, 2, 2, 7, 2],
    [4, 0, 1, 1, 2, 0],
    [7, 0, 2, 6, 2, 6],
    [1, 0, 1, 2, 7, 7],
    [1, 1, 2, 6, 2, 6],
    [2, 0, 1, 4, 2, 2],
    [2, 1, 2, 3, 2, 3],
    [4, 0, 1, 2, 2, 0],
    [7, 0, 3, 1, 2, 0],
];

// ---------------------------------------------------------------------------
// Expand rotations
// Rotation: (C, T, R, B, L) → (C, L, T, R, B)  (counter-clockwise 90°)
// Applied three additional times gives all four orientations.
// ---------------------------------------------------------------------------
function expandRotations(rules: Rule[]): Map<string, number> {
    const table = new Map<string, number>();

    function key(c: number, t: number, r: number, b: number, l: number): string {
        return `${c},${t},${r},${b},${l}`;
    }

    for (const [c, t, r, b, l, next] of rules) {
        // Store original + 3 rotations
        let tr = t, rr = r, br = b, lr = l;
        for (let rot = 0; rot < 4; rot++) {
            const k = key(c, tr, rr, br, lr);
            if (!table.has(k)) {
                table.set(k, next);
            }
            // Rotate TRBL clockwise: (T,R,B,L) → (L,T,R,B)
            [tr, rr, br, lr] = [lr, tr, rr, br];
        }
    }

    return table;
}

const RULE_TABLE = expandRotations(SOURCE_RULES);

// ---------------------------------------------------------------------------
// Transition function
// ---------------------------------------------------------------------------
function transition(c: number, t: number, r: number, b: number, l: number): number {
    const k = `${c},${t},${r},${b},${l}`;
    const result = RULE_TABLE.get(k);

    if (result !== undefined) return result;

    // --- Sayama's dissolution / clean-up algorithm for undefined situations ---
    const trbl = [t, r, b, l];
    const STRUCTURAL = new Set([2, 3, 4, 5, 6, 7]);

    // State 8 always dissolves to 0.
    if (c === 8) return 0;

    // If any neighbour is in state 8:
    if (trbl.some(s => s === 8)) {
        // 0 or 1: become 8 if any structural state is adjacent; otherwise keep state.
        if (c === 0 || c === 1) {
            return trbl.some(s => STRUCTURAL.has(s)) ? 8 : c;
        }
        // 2, 3, 5 → 0 (dissolve)
        if (c === 2 || c === 3 || c === 5) return 0;
        // 4, 6, 7 → 1
        if (c === 4 || c === 6 || c === 7) return 1;
    }

    // Final catch-all: 0 stays 0; anything else becomes 8 (marks as dissolving).
    return c === 0 ? 0 : 8;
}

// ---------------------------------------------------------------------------
// SparseGrid updater (von Neumann neighbourhood)
// ---------------------------------------------------------------------------
function pKeyToXY(pKey: PointKey): [number, number] {
    const i = pKey.indexOf(",");
    return [parseInt(pKey.substring(0, i)), parseInt(pKey.substring(i + 1))];
}

const VON_NEUMANN_OFFSETS: [number, number][] = [
    [0, 0],   // self — make sure the cell is considered
    [0, -1],  // top    (y decreases upward in grid coords)
    [1, 0],   // right
    [0, 1],   // bottom
    [-1, 0],  // left
];

function updater(caGrid: SparseGrid): SparseGrid {
    // Collect every cell that might change: all non-zero cells and their
    // von Neumann neighbours.
    const candidates = new Set<PointKey>();
    for (const cell in caGrid) {
        const [cx, cy] = pKeyToXY(cell as PointKey);
        for (const [dx, dy] of VON_NEUMANN_OFFSETS) {
            candidates.add(`${cx + dx},${cy + dy}`);
        }
    }

    const newGrid: SparseGrid = {};

    for (const cell of candidates) {
        const [cx, cy] = pKeyToXY(cell as PointKey);
        const c = caGrid[cell] ?? 0;
        const top    = caGrid[`${cx},${cy - 1}`] ?? 0;
        const right  = caGrid[`${cx + 1},${cy}`] ?? 0;
        const bottom = caGrid[`${cx},${cy + 1}`] ?? 0;
        const left   = caGrid[`${cx - 1},${cy}`] ?? 0;

        const next = transition(c, top, right, bottom, left);
        if (next !== 0) {
            newGrid[cell] = next;
        }
    }

    return newGrid;
}

// ---------------------------------------------------------------------------
// Colour palette
// ---------------------------------------------------------------------------
// Colours chosen to match the standard visual convention for Evoloop/SDSR:
//  0 background — black
//  1 sheath core — dark blue
//  2 wall        — bright blue
//  3 turn        — green
//  4 extend arm  — yellow
//  5 construct   — cyan
//  6 finish      — orange
//  7 make-loop   — red
//  8 dissolution — white/grey (transient; visible briefly during collapse)

// ---------------------------------------------------------------------------
// Initial condition: a single species-13 evoloop
// ---------------------------------------------------------------------------
// The loop is a 17×30 structure; place its top-left corner at (0, 0).
// Rows and columns are expressed as [x, y] offsets from the origin.
// (Derived from Sayama's original paper and the reference implementation.)

export function makeSpecies13Loop(originX = 0, originY = 0): SparseGrid {
    // Encoded as rows of [col-offset, state] pairs.
    // Rows are listed top-to-bottom; row index corresponds to y-offset.
    const rows: Array<Array<[number, number]>> = [
        // row 0 — top wall
        [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],[12,2],[13,2],[14,2]],
        // row 1 — genome arm (top)
        [[-1,2],[0,0],[1,1],[2,7],[3,0],[4,1],[5,7],[6,0],[7,1],[8,7],[9,0],[10,1],[11,4],[12,0],[13,1],[14,4],[15,2]],
        // row 2
        [[-1,2],[0,7],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],[12,2],[13,2],[14,0],[15,2]],
        // rows 3-14 — side walls (left col=0, right col=14; genome signal in col 15)
        [[-1,2],[0,1],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,0],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,7],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,1],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,0],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,7],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,1],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,0],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,7],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,1],[1,2],[13,2],[14,1],[15,2]],
        [[-1,2],[0,0],[1,2],[13,2],[14,1],[15,2]],
        // row 14 — bottom of inner cavity, connects to arm
        [[-1,2],[0,7],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],[12,2],[13,2],[14,1],[15,2],
         [16,2],[17,2],[18,2],[19,2],[20,2],[21,2],[22,2],[23,2],[24,2],[25,2],[26,2],[27,2],[28,2]],
        // row 15 — genome arm (bottom)
        [[-1,2],[0,1],[1,0],[2,7],[3,1],[4,0],[5,7],[6,1],[7,0],[8,7],[9,1],[10,0],[11,7],[12,1],[13,0],[14,7],[15,1],
         [16,1],[17,1],[18,1],[19,1],[20,1],[21,1],[22,1],[23,1],[24,1],[25,1],[26,1],[27,1],[28,1],[29,2]],
        // row 16 — bottom wall
        [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],[12,2],[13,2],[14,2],
         [15,2],[16,2],[17,2],[18,2],[19,2],[20,2],[21,2],[22,2],[23,2],[24,2],[25,2],[26,2],[27,2],[28,2]],
    ];

    const grid: SparseGrid = {};
    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
        for (const [colOffset, state] of rows[rowIdx]) {
            if (state !== 0) {
                const x = originX + colOffset;
                const y = originY + rowIdx;
                grid[`${x},${y}`] = state;
            }
        }
    }
    return grid;
}

// ---------------------------------------------------------------------------
// Automaton export
// ---------------------------------------------------------------------------
const EvoloopCA: Automaton = {
    numStates: 9,
    updater,
    colors: {
        0: [10,  10,  10],   // background — near-black
        1: [30,  30, 180],   // sheath core signal — dark blue
        2: [80, 160, 255],   // wall — bright blue
        3: [50, 200,  50],   // turn — green
        4: [230, 220,  30],  // extend arm — yellow
        5: [30, 220, 220],   // construct — cyan
        6: [240, 130,  20],  // finish — orange
        7: [220,  40,  40],  // make-loop — red
        8: [200, 200, 200],  // dissolution — light grey
    },
};

export default EvoloopCA;
