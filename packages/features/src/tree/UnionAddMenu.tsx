import { useEffect, useMemo, useRef } from 'react';
import { Baby, Heart } from 'lucide-react';
import type { FamilyRecord, FamilyTarget, RelativeRelation } from '@doru/domain';
import { useCanvasViewport } from '@doru/canvas';
import { Menu, type MenuEntry } from '@doru/ui';
import { nls } from '../nls';
import { unionAddRelations } from './relativeTargets';

export interface UnionAddMenuProps {
  family: FamilyRecord;
  subtitle: string;
  onSelect(relation: RelativeRelation, target: FamilyTarget): void;
  onClose(): void;
  triggerId: string;
}

/**
 * The union-toolbar menu. Child adds to this union; Spouse completes a
 * single-parent family that already has a child. Both target the existing
 * family, so the service fills a slot instead of creating a new union.
 */
export function UnionAddMenu({ family, subtitle, onSelect, onClose, triggerId }: UnionAddMenuProps) {
  const viewport = useCanvasViewport();
  const initialViewport = useRef({ x: viewport.x, y: viewport.y, zoom: viewport.zoom });

  useEffect(() => {
    const start = initialViewport.current;
    if (viewport.x !== start.x || viewport.y !== start.y || viewport.zoom !== start.zoom) {
      // The submenu is portalled and fixed; panning or zooming would detach it
      // from the union line that opened it, so dismiss the menu instead.
      onClose();
    }
  }, [onClose, viewport.x, viewport.y, viewport.zoom]);

  const entries = useMemo(() => {
    const target: FamilyTarget = { kind: 'family', familyId: family.id };
    return unionAddRelations(family).map((relation): MenuEntry => {
      const child = relation === 'child';
      return {
        kind: 'item',
        id: relation,
        label: nls.t(child ? 'tree.canvas.relative.child' : 'tree.canvas.relative.spouse'),
        hint: nls.t(child ? 'tree.canvas.relative.childHint' : 'tree.canvas.relative.spouseHint'),
        icon: child ? <Baby size={14} aria-hidden="true" /> : <Heart size={14} aria-hidden="true" />,
        onSelect: () => onSelect(relation, target),
      };
    });
  }, [family, onSelect]);

  return (
    <Menu
      title={nls.t('tree.canvas.addToFamily')}
      subtitle={subtitle}
      entries={entries}
      triggerId={triggerId}
      onClose={onClose}
    />
  );
}
