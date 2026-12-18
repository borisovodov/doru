import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { FamilyRecord, FamilyTarget, NewRecord, PersonRecord, RelativeRelation } from '@doru/domain';
import { useCanvasViewport } from '@doru/canvas';
import { IconButton, Menu, type MenuEntry } from '@doru/ui';
import { nls } from '../nls';
import { ExistingRelativePicker } from './ExistingRelativePicker';
import { relationConfig, relativeModeEntries, type RelativeMode } from './relativeMenuShared';
import { unionAddRelations } from './relativeTargets';

type MenuStep = 'roles' | 'mode' | 'picker';

export interface UnionAddMenuProps {
  family: NewRecord<FamilyRecord>;
  families: readonly NewRecord<FamilyRecord>[];
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>;
  subtitle: string;
  onCreate(relation: RelativeRelation, target: FamilyTarget): void;
  onLink(relation: RelativeRelation, target: FamilyTarget, relativeId: string): Promise<void>;
  onClose(): void;
  triggerId: string;
  /** Lets the anchored overlay remeasure when a step changes the panel height. */
  onLayoutChange?: (() => void) | undefined;
}

/**
 * The union-toolbar menu. Child adds to this union; Spouse completes a
 * single-parent family that already has a child. After picking a role the
 * user chooses between a new person draft and an existing-person search; both
 * target this exact family.
 */
export function UnionAddMenu({
  family,
  families,
  personById,
  subtitle,
  onCreate,
  onLink,
  onClose,
  triggerId,
  onLayoutChange,
}: UnionAddMenuProps) {
  const viewport = useCanvasViewport();
  const [step, setStep] = useState<MenuStep>('roles');
  const [relation, setRelation] = useState<RelativeRelation | null>(null);
  const [mode, setMode] = useState<RelativeMode | null>(null);
  const repositionKey = `${viewport.x}:${viewport.y}:${viewport.zoom}`;
  const target: FamilyTarget = useMemo(() => ({ kind: 'family', familyId: family.id }), [family.id]);
  const anchorPersonId = family.partners[0];
  const anchorPerson = anchorPersonId === undefined ? undefined : personById.get(anchorPersonId);
  const config = relation === null ? undefined : relationConfig(relation);

  const resetToRoles = useCallback(() => {
    setStep('roles');
    setRelation(null);
    setMode(null);
  }, []);

  const chooseRelation = useCallback((next: RelativeRelation) => {
    setRelation(next);
    setMode(null);
    setStep('mode');
  }, []);

  const handleBack = useCallback(() => {
    if (step === 'mode') {
      resetToRoles();
      return;
    }
    if (step === 'picker') {
      setMode(null);
      setStep('mode');
    }
  }, [resetToRoles, step]);

  const chooseMode = useCallback(
    (next: RelativeMode) => {
      if (relation === null) {
        return;
      }
      setMode(next);
      if (next === 'create') {
        onCreate(relation, target);
        onClose();
        return;
      }
      if (anchorPerson === undefined) {
        return;
      }
      setStep('picker');
    },
    [anchorPerson, onClose, onCreate, relation, target],
  );

  const relationEntries = useMemo<MenuEntry[]>(
    () =>
      unionAddRelations(family).map((next) => {
        const entry = relationConfig(next);
        const Icon = entry.icon;
        return {
          kind: 'item' as const,
          id: next,
          label: nls.t(entry.labelKey),
          hint: nls.t(entry.hintKey),
          icon: <Icon size={14} aria-hidden="true" />,
          keepOpen: true,
          onSelect: () => chooseRelation(next),
        };
      }),
    [chooseRelation, family],
  );

  const modeEntries = useMemo<MenuEntry[]>(
    () => (config === undefined ? [] : relativeModeEntries(config, chooseMode)),
    [chooseMode, config],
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

  if (step === 'picker' && relation !== null && config !== undefined && anchorPerson !== undefined) {
    return (
      <ExistingRelativePicker
        anchorPerson={anchorPerson}
        relation={relation}
        target={target}
        families={families}
        personById={personById}
        subtitle={`${nls.t(config.labelKey)} · ${subtitle}`}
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
      ? nls.t('tree.canvas.addToFamily')
      : config?.actionKey === undefined
        ? nls.t('tree.canvas.addToFamily')
        : nls.t(config.actionKey);
  const entries = step === 'roles' ? relationEntries : modeEntries;
  const backButton =
    step === 'mode' ? (
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.relative.back')}
        icon={<ArrowLeft size={14} aria-hidden="true" />}
        onClick={handleBack}
      />
    ) : undefined;

  return (
    <Menu
      key={stepKey}
      title={title}
      subtitle={subtitle}
      entries={entries}
      triggerId={triggerId}
      repositionKey={repositionKey}
      onClose={onClose}
      {...(backButton === undefined ? {} : { headerLeading: backButton })}
    />
  );
}
