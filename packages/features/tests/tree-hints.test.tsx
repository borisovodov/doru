import { describe, expect, it } from 'vitest';
import type { PlacedHint } from '@doru/tree-layout';
import { TreeHints } from '../src/tree/TreeHints';
import { renderUi } from '../../../test/ui/harness';

const hint: PlacedHint = {
  key: 'up:focus',
  direction: 'up',
  cardKeys: ['focus'],
  from: { x: 0, y: -32 },
  lineEnd: { x: 0, y: -54 },
  head: [
    { x: 0, y: -62 },
    { x: -4.5, y: -54 },
    { x: 4.5, y: -54 },
  ],
};

describe('TreeHints', () => {
  it('renders a decorative aria-hidden svg without interactive elements', () => {
    const { container } = renderUi(
      <TreeHints hints={[hint]} bounds={{ minX: -100, minY: -100, width: 200, height: 200 }} />,
    );
    const svg = container.querySelector('svg');

    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg?.querySelector('path')).not.toBeNull();
    expect(svg?.querySelector('polygon')).not.toBeNull();
    expect(svg?.querySelector('button, a, input, [tabindex], [role], [onclick]')).toBeNull();
  });

  it('renders nothing without hints', () => {
    const { container } = renderUi(
      <TreeHints hints={[]} bounds={{ minX: -100, minY: -100, width: 200, height: 200 }} />,
    );
    expect(container.querySelector('svg')).toBeNull();
  });
});
