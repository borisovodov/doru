import type { PlacedHint, TreeLayoutPoint } from '@doru/tree-layout';
import styles from './TreeHints.module.css';

interface TreeBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

interface TreeHintsProps {
  hints: readonly PlacedHint[];
  bounds: TreeBounds;
}

/**
 * The decorative hidden-relative arrow layer. Geometry is precomputed by the
 * pure layout; this component only shifts it into the layout bounds and paints
 * the shafts and arrowheads. The layer is not interactive or focusable.
 */
export function TreeHints({ hints, bounds }: TreeHintsProps) {
  if (hints.length === 0) {
    return null;
  }
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  const shift = (point: TreeLayoutPoint): TreeLayoutPoint => ({
    x: point.x - bounds.minX,
    y: point.y - bounds.minY,
  });
  return (
    <svg
      className={styles['hints']}
      style={{
        left: bounds.minX,
        top: bounds.minY,
        width,
        height,
      }}
      viewBox={`0 0 ${width} ${height}`}
      overflow="visible"
      aria-hidden="true"
    >
      {hints.map((hint) => {
        const from = shift(hint.from);
        const lineEnd = shift(hint.lineEnd);
        const head = hint.head.map(shift);
        return (
          <g key={hint.key}>
            <path className={styles['shaft']} d={`M ${from.x} ${from.y} L ${lineEnd.x} ${lineEnd.y}`} />
            <polygon className={styles['head']} points={head.map((point) => `${point.x},${point.y}`).join(' ')} />
          </g>
        );
      })}
    </svg>
  );
}
