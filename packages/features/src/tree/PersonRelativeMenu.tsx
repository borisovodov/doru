import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Baby, Plus, Users } from 'lucide-react';
import type { FamilyRecord, FamilyTarget, NewRecord, PersonRecord, RelativeRelation } from '@doru/domain';
import { useCanvasViewport } from '@doru/canvas';
import { Avatar, IconButton, Menu, type MenuEntry } from '@doru/ui';
import { displayName, initials } from '@doru/ui/domain';
import { nls } from '../nls';
import { ExistingRelativePicker } from './ExistingRelativePicker';
import { RELATIONS, relationConfig, relativeModeEntries, type RelativeMode } from './relativeMenuShared';
import { resolveRelativeTarget } from './relativeTargets';
import styles from './treeMenus.module.css';

type MenuStep = 'roles' | 'mode' | 'target' | 'picker';

export interface PersonRelativeMenuProps {
  person: NewRecord<PersonRecord>;
  families: readonly NewRecord<FamilyRecord>[];
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>;
  onCreate(relation: RelativeRelation, target: FamilyTarget): void;
  onLink(relation: RelativeRelation, target: FamilyTarget, relativeId: string): Promise<void>;
  onClose(): void;
  triggerId: string;
  /** Lets the anchored overlay remeasure when a step changes the panel height. */
  onLayoutChange?: (() => void) | undefined;
}

/**
 * The person-card "Add relative" flow. Pick a role, then choose whether to
 * create a new person card (the original behavior) or link someone already in
 * the tree. Ambiguous family targets ask for the family before either action.
 */
export function PersonRelativeMenu({
  person,
  families,
  personById,
  onCreate,
  onLink,
  onClose,
  triggerId,
  onLayoutChange,
}: PersonRelativeMenuProps) {
  const viewport = useCanvasViewport();
  const [step, setStep] = useState<MenuStep>('roles');
  const [relation, setRelation] = useState<RelativeRelation | null>(null);
  const [mode, setMode] = useState<RelativeMode | null>(null);
  const [target, setTarget] = useState<FamilyTarget | null>(null);
  const repositionKey = `${viewport.x}:${viewport.y}:${viewport.zoom}`;

  const config = relation === null ? undefined : relationConfig(relation);
  const choice = useMemo(
    () => (relation === null ? null : resolveRelativeTarget(relation, person.id, families, personById)),
    [families, person, personById, relation],
  );

  const resetToRoles = useCallback(() => {
    setStep('roles');
    setRelation(null);
    setMode(null);
    setTarget(null);
  }, []);

  const chooseRelation = useCallback((next: RelativeRelation) => {
    setRelation(next);
    setMode(null);
    setTarget(null);
    setStep('mode');
  }, []);

  const handleBack = useCallback(() => {
    if (step === 'mode') {
      resetToRoles();
      return;
    }
    if (step === 'target') {
      setTarget(null);
      setStep('mode');
      return;
    }
    if (step === 'picker') {
      setTarget(null);
      setStep(choice?.kind === 'submenu' ? 'target' : 'mode');
    }
  }, [choice, resetToRoles, step]);

  const chooseMode = useCallback(
    (next: RelativeMode) => {
      if (relation === null || choice === null) {
        return;
      }
      setMode(next);
      if (choice.kind === 'submenu') {
        setStep('target');
        return;
      }
      if (next === 'create') {
        onCreate(relation, choice.target);
        onClose();
        return;
      }
      setTarget(choice.target);
      setStep('picker');
    },
    [choice, onClose, onCreate, relation],
  );

  const selectTarget = useCallback(
    (next: FamilyTarget) => {
      if (relation === null || mode === null) {
        return;
      }
      if (mode === 'create') {
        onCreate(relation, next);
        onClose();
        return;
      }
      setTarget(next);
      setStep('picker');
    },
    [mode, onClose, onCreate, relation],
  );

  const relationEntries = useMemo<MenuEntry[]>(
    () =>
      RELATIONS.map(({ relation: next, icon: Icon, labelKey, hintKey }) => ({
        kind: 'item' as const,
        id: next,
        label: nls.t(labelKey),
        hint: nls.t(hintKey),
        icon: <Icon size={14} aria-hidden="true" />,
        keepOpen: true,
        onSelect: () => chooseRelation(next),
      })),
    [chooseRelation],
  );

  const modeEntries = useMemo<MenuEntry[]>(
    () => (config === undefined ? [] : relativeModeEntries(config, chooseMode)),
    [chooseMode, config],
  );

  const targetEntries = useMemo<MenuEntry[]>(() => {
    if (relation === null || choice?.kind !== 'submenu') {
      return [];
    }
    const entries: MenuEntry[] = [];
    for (const option of choice.options) {
      if (option.startsNewFamily === true && entries.length > 0) {
        entries.push({ kind: 'separator', id: `${relation}:new-family-separator` });
      }
      const partner = option.partnerId === undefined ? undefined : personById.get(option.partnerId);
      entries.push({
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
        keepOpen: true,
        onSelect: () => selectTarget(option.target),
      });
    }
    return entries;
  }, [choice, personById, relation, selectTarget]);

  const backButton =
    step === 'roles' || step === 'picker' ? undefined : (
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.relative.back')}
        icon={<ArrowLeft size={14} aria-hidden="true" />}
        onClick={handleBack}
      />
    );

  const stepKey = `${step}:${relation ?? ''}:${mode ?? ''}`;
  const previousStepKeyRef = useRef(stepKey);
  useLayoutEffect(() => {
    if (previousStepKeyRef.current === stepKey) {
      return;
    }
    previousStepKeyRef.current = stepKey;
    onLayoutChange?.();
  }, [onLayoutChange, stepKey]);

  if (step === 'picker' && relation !== null && target !== null && config !== undefined) {
    return (
      <ExistingRelativePicker
        anchorPerson={person}
        relation={relation}
        target={target}
        families={families}
        personById={personById}
        subtitle={`${nls.t(config.labelKey)} · ${displayName(person)}`}
        onLink={onLink}
        onBack={handleBack}
        onClose={onClose}
        triggerId={triggerId}
        onLayoutChange={onLayoutChange}
      />
    );
  }

  const title =
    step === 'roles'
      ? nls.t('tree.canvas.addRelative')
      : step === 'target' && choice?.kind === 'submenu'
        ? choice.title
        : config?.actionKey === undefined
          ? nls.t('tree.canvas.addRelative')
          : nls.t(config.actionKey);
  const entries = step === 'roles' ? relationEntries : step === 'mode' ? modeEntries : targetEntries;

  return (
    <Menu
      key={stepKey}
      title={title}
      subtitle={displayName(person)}
      entries={entries}
      triggerId={triggerId}
      repositionKey={repositionKey}
      onClose={onClose}
      {...(backButton === undefined ? {} : { headerLeading: backButton })}
    />
  );
}
