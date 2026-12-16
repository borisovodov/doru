import { useMemo } from 'react';
import { Baby, Heart } from 'lucide-react';
import type { FamilyRecord, FamilyTarget, NewRecord, RelativeRelation } from '@doru/domain';
import { useCanvasViewport } from '@doru/canvas';
import { Menu, type MenuEntry } from '@doru/ui';
import { nls } from '../nls';
import { unionAddRelations } from './relativeTargets';

export interface UnionAddMenuProps {
  family: NewRecord<FamilyRecord>;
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
  // Keep the root menu mounted while canvas pan/zoom moves it; the portalled
  // submenu re-measures through this key.
  const repositionKey = `${viewport.x}:${viewport.y}:${viewport.zoom}`;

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
      repositionKey={repositionKey}
      onClose={onClose}
    />
  );
}
