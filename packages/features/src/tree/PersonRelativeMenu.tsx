import { useEffect, useMemo, useRef } from 'react';
import { Baby, Heart, Plus, UserRound, Users } from 'lucide-react';
import type { FamilyRecord, FamilyTarget, PersonRecord, RelativeRelation } from '@doru/domain';
import { useCanvasViewport } from '@doru/canvas';
import { Avatar, Menu, type MenuEntry } from '@doru/ui';
import { displayName, initials } from '@doru/ui/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../nls';
import { resolveRelativeTarget } from './relativeTargets';
import styles from './treeMenus.module.css';

interface RelationConfig {
  relation: RelativeRelation;
  icon: typeof Baby;
  labelKey: MessageKey;
  hintKey: MessageKey;
}

const RELATIONS: readonly RelationConfig[] = [
  {
    relation: 'child',
    icon: Baby,
    labelKey: 'tree.canvas.relative.child',
    hintKey: 'tree.canvas.relative.childHint',
  },
  {
    relation: 'spouse',
    icon: Heart,
    labelKey: 'tree.canvas.relative.spouse',
    hintKey: 'tree.canvas.relative.spouseHint',
  },
  {
    relation: 'parent',
    icon: UserRound,
    labelKey: 'tree.canvas.relative.parent',
    hintKey: 'tree.canvas.relative.parentHint',
  },
  {
    relation: 'sibling',
    icon: Users,
    labelKey: 'tree.canvas.relative.sibling',
    hintKey: 'tree.canvas.relative.siblingHint',
  },
];

export interface PersonRelativeMenuProps {
  person: PersonRecord;
  families: readonly FamilyRecord[];
  personById: ReadonlyMap<string, PersonRecord>;
  onSelect(relation: RelativeRelation, target: FamilyTarget): void;
  onClose(): void;
  triggerId: string;
}

/**
 * The person-card "Add relative" menu. Relation rows without alternatives
 * start their draft directly; ambiguous ones open a second menu with concrete
 * family targets.
 */
export function PersonRelativeMenu({
  person,
  families,
  personById,
  onSelect,
  onClose,
  triggerId,
}: PersonRelativeMenuProps) {
  const viewport = useCanvasViewport();
  const initialViewport = useRef({ x: viewport.x, y: viewport.y, zoom: viewport.zoom });

  useEffect(() => {
    const start = initialViewport.current;
    if (viewport.x !== start.x || viewport.y !== start.y || viewport.zoom !== start.zoom) {
      // The submenu is portalled and fixed; panning or zooming would detach it
      // from the row that opened it, so dismiss the menu instead.
      onClose();
    }
  }, [onClose, viewport.x, viewport.y, viewport.zoom]);

  const entries = useMemo(() => {
    return RELATIONS.map(({ relation, icon: Icon, labelKey, hintKey }): MenuEntry => {
      const choice = resolveRelativeTarget(relation, person.id, families, personById);
      const item = {
        kind: 'item' as const,
        id: relation,
        label: nls.t(labelKey),
        hint: nls.t(hintKey),
        icon: <Icon size={14} aria-hidden="true" />,
      };
      if (choice.kind === 'direct') {
        return {
          ...item,
          onSelect: () => onSelect(relation, choice.target),
        };
      }
      const submenu: MenuEntry[] = [];
      for (const option of choice.options) {
        if (option.startsNewFamily === true && submenu.length > 0) {
          submenu.push({ kind: 'separator', id: `${relation}:new-family-separator` });
        }
        const partner = option.partnerId === undefined ? undefined : personById.get(option.partnerId);
        submenu.push({
          kind: 'item',
          id: `${relation}:${option.id}`,
          label: option.label,
          ...(option.hint === undefined ? {} : { hint: option.hint }),
          ...(partner === undefined
            ? {
                icon:
                  option.startsNewFamily === true ? (
                    <Plus size={14} aria-hidden="true" />
                  ) : (
                    <Users size={14} aria-hidden="true" />
                  ),
              }
            : {
                media: (
                  <Avatar
                    initials={initials(partner)}
                    tone={partner.sex === 'M' ? 'male' : partner.sex === 'F' ? 'female' : 'neutral'}
                    size="sm"
                    shape="circle"
                  />
                ),
              }),
          ...(relation !== 'child' || option.childCount === 0
            ? {}
            : {
                trailing: (
                  <span className={styles['childCount']}>
                    <Baby size={12} aria-hidden="true" />
                    {option.childCount}
                  </span>
                ),
              }),
          onSelect: () => onSelect(relation, option.target),
        });
      }
      return { ...item, submenu, submenuTitle: choice.title };
    });
  }, [families, onSelect, person, personById]);

  return (
    <Menu
      title={nls.t('tree.canvas.addRelative')}
      subtitle={displayName(person)}
      entries={entries}
      triggerId={triggerId}
      onClose={onClose}
    />
  );
}
