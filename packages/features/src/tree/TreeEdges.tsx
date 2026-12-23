import type { PlacedUnion, TreeLayoutPoint } from '@doru/tree-layout';
import styles from './TreeEdges.module.css';

const MIN_EDGE_SVG_SIZE = 1;

interface TreeBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

interface TreeEdgesProps {
  unions: PlacedUnion[];
  bounds: TreeBounds;
  selectedUnionKey: string | null;
  labels: ReadonlyMap<string, string>;
  onSelectUnion(unionKey: string): void;
}

/**
 * The SVG union layer. Paths are precomputed by the pure layout; this
 * component only shifts them into the layout bounds, paints them and adds a
 * wide invisible hit target for selecting a union.
 */
export function TreeEdges({ unions, bounds, selectedUnionKey, labels, onSelectUnion }: TreeEdgesProps) {
  const paths = unions.map((union) => ({ union, d: unionPath(union, bounds) })).filter((entry) => entry.d !== '');
  if (paths.length === 0) {
    return null;
  }
  return (
    <svg
      className={styles['edges']}
      style={{
        left: bounds.minX,
        top: bounds.minY,
        width: Math.max(MIN_EDGE_SVG_SIZE, bounds.width),
        height: Math.max(MIN_EDGE_SVG_SIZE, bounds.height),
      }}
      viewBox={`0 0 ${Math.max(MIN_EDGE_SVG_SIZE, bounds.width)} ${Math.max(MIN_EDGE_SVG_SIZE, bounds.height)}`}
      overflow="visible"
    >
      {paths.map(({ union, d }) => {
        const label = labels.get(union.key) ?? '';
        const selected = union.key === selectedUnionKey;
        return (
          <g key={union.key} data-canvas-edge data-canvas-no-pan>
            <path className={styles['edge']} d={d} />
            <path
              className={[styles['hit'], selected ? styles['selected'] : null].filter(Boolean).join(' ')}
              d={d}
              role="button"
              tabIndex={0}
              aria-label={label}
              aria-pressed={selected}
              onClick={(event) => {
                event.stopPropagation();
                onSelectUnion(union.key);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.stopPropagation();
                  onSelectUnion(union.key);
                }
              }}
            />
          </g>
        );
      })}
    </svg>
  );
}

function point(x: number, y: number, bounds: TreeBounds): string {
  return `${x - bounds.minX} ${y - bounds.minY}`;
}

function polyline(points: readonly TreeLayoutPoint[], bounds: TreeBounds): string {
  return points.map((entry, index) => `${index === 0 ? 'M' : 'L'} ${point(entry.x, entry.y, bounds)}`).join(' ');
}

function unionPath(union: PlacedUnion, bounds: TreeBounds): string {
  const parts: string[] = [];
  if (union.partnerPath) {
    parts.push(polyline(union.partnerPath, bounds));
  }
  if (union.childBus) {
    const bus = union.childBus;
    parts.push(`M ${point(bus.from.x, bus.from.y, bounds)} L ${point(bus.from.x, bus.busY, bounds)}`);
    if (bus.left !== bus.right) {
      parts.push(`M ${point(bus.left, bus.busY, bounds)} L ${point(bus.right, bus.busY, bounds)}`);
    }
    for (const drop of bus.drops) {
      parts.push(`M ${point(drop.x, bus.busY, bounds)} L ${point(drop.x, drop.y, bounds)}`);
    }
  }
  return parts.join(' ');
}
