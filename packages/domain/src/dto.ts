/** Counts of the whole tree for the welcome page and the tree header. */
export interface GenealogyStats {
  persons: number;
  families: number;
}

/** The undo/redo availability the service reports after every mutation. */
export interface UndoRedoState {
  canUndo: boolean;
  canRedo: boolean;
  /** The last redo was refused because newer data would have been lost. */
  redoBlocked?: boolean;
  /** The last undo was dropped because its target no longer exists. */
  undoBlocked?: boolean;
}

/** The attachment counts shown on a person card. */
export interface PersonCounts {
  notes: number;
  sources: number;
  media: number;
}
