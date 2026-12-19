import { Baby, Heart, Search, UserRound, UserRoundPlus, Users } from 'lucide-react';
import type { RelativeRelation } from '@doru/domain';
import type { MenuEntry } from '@doru/ui';
import type { MessageKey } from '@doru/platform';
import { nls } from '../nls';

export interface RelationConfig {
  relation: RelativeRelation;
  icon: typeof Baby;
  labelKey: MessageKey;
  hintKey: MessageKey;
  actionKey: MessageKey;
}

const CONFIGS: Record<RelativeRelation, RelationConfig> = {
  child: {
    relation: 'child',
    icon: Baby,
    labelKey: 'tree.canvas.relative.child',
    hintKey: 'tree.canvas.relative.childHint',
    actionKey: 'tree.canvas.addChild',
  },
  spouse: {
    relation: 'spouse',
    icon: Heart,
    labelKey: 'tree.canvas.relative.spouse',
    hintKey: 'tree.canvas.relative.spouseHint',
    actionKey: 'tree.canvas.addSpouse',
  },
  parent: {
    relation: 'parent',
    icon: UserRound,
    labelKey: 'tree.canvas.relative.parent',
    hintKey: 'tree.canvas.relative.parentHint',
    actionKey: 'tree.canvas.addParent',
  },
  sibling: {
    relation: 'sibling',
    icon: Users,
    labelKey: 'tree.canvas.relative.sibling',
    hintKey: 'tree.canvas.relative.siblingHint',
    actionKey: 'tree.canvas.addSibling',
  },
};

export const RELATIONS: readonly RelationConfig[] = [CONFIGS.child, CONFIGS.spouse, CONFIGS.parent, CONFIGS.sibling];

export function relationConfig(relation: RelativeRelation): RelationConfig {
  return CONFIGS[relation];
}

export type RelativeMode = 'create' | 'existing';

/** The two choices shown after a relation has been picked. */
export function relativeModeEntries(config: RelationConfig, chooseMode: (mode: RelativeMode) => void): MenuEntry[] {
  return [
    {
      kind: 'item',
      id: 'create',
      label: nls.t('tree.canvas.relative.createNew'),
      hint: nls.t('tree.canvas.relative.createNewHint', nls.t(config.labelKey)),
      icon: <UserRoundPlus size={14} aria-hidden="true" />,
      keepOpen: true,
      onSelect: () => chooseMode('create'),
    },
    {
      kind: 'item',
      id: 'existing',
      label: nls.t('tree.canvas.relative.chooseExisting'),
      hint: nls.t('tree.canvas.relative.chooseExistingHint'),
      icon: <Search size={14} aria-hidden="true" />,
      keepOpen: true,
      onSelect: () => chooseMode('existing'),
    },
  ];
}
