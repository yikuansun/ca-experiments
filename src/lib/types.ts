export type PointKey = `${number},${number}`;

export type SparseGrid = Record<PointKey, number>;

export type GridUpdater = (caGrid: SparseGrid) => SparseGrid;

export type RGBTuple = [number, number, number];

export interface Automaton {
    // states: 0, 1, ..., numStates - 1
    numStates: number;
    updater: GridUpdater;
    colors: Record<number, RGBTuple>;
}