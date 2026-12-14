import { useEffect, useRef, useState } from 'react';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import type { FactRecord } from '@doru/domain';
import { eventTypesForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { ActionBar } from '../../patterns/action-bar/ActionBar';
import { RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { fromDateDraft } from '../person/draft';
import { factFromPreset, factPresetExists, type FactPreset } from './factDraft';
import { FactQuickEditor } from './FactQuickEditor';
import { FactQuickForm, type FactQuickValues } from './FactQuickForm';
import { FactRow } from './FactRow';
import { ownerKindOf, type FactSectionProps } from './factSection';

const DEATH_PRESETS = [
  { label: 'features.tree.deathStatus.dead', type: 'DEAT' },
  { label: 'features.tree.deathStatus.alive', type: 'DEAT', negation: true, dateLess: true },
] as const;

/**
 * The events section of a person or family card: compact event rows plus a
 * quick Type/Date/Description form. The full event editor lives in its tab.
 */
export function EventsSection({ owner, facts, ...props }: FactSectionProps) {
  const ownerKind = ownerKindOf(owner);
  const typeOptions = eventTypesForOwner(ownerKind);
  const valueLabel = nls.t('features.tree.events.descriptionField');
  const [adding, setAdding] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // A pending save may finish after another row editor replaced its own. The
  // token identifies the editor session that started the save; only that
  // session is closed on success.
  const editorTokenRef = useRef<object | null>(null);
  const presetPendingId = useRef<string | undefined>(undefined);
  const presetInserting = useRef(false);
  const { refresh } = props;

  const openEditor = (factId: string) => {
    editorTokenRef.current = {};
    setExpandedId(factId);
  };

  const closeEditor = () => {
    editorTokenRef.current = null;
    setExpandedId(null);
  };

  const add = async (values: FactQuickValues) => {
    await props.onAddFact({
      id: crypto.randomUUID(),
      personId: owner.personId,
      familyId: owner.familyId,
      type: values.type,
      date: fromDateDraft(values.date),
      value: values.value.trim() || undefined,
    });
    setAdding(false);
    await refresh();
  };

  useEffect(() => {
    const pendingId = presetPendingId.current;
    if (pendingId !== undefined && facts.some((fact) => fact.id === pendingId)) {
      presetPendingId.current = undefined;
    }
  }, [facts]);

  const addPreset = async (preset: FactPreset) => {
    // A second click must not race the insert: the fact may not be readable
    // yet, and releasing the guard here would allow a duplicate.
    if (presetInserting.current) {
      return;
    }
    const pendingId = presetPendingId.current;
    if (pendingId !== undefined) {
      // The insert finished but its read failed. Retry the authoritative
      // read; a successful read releases the guard whether the claim is
      // present or absent (the latter is the Undo case).
      await refresh();
      presetPendingId.current = undefined;
      return;
    }
    if (factPresetExists(facts, preset)) {
      return;
    }
    const fact = factFromPreset(owner, preset);
    presetPendingId.current = fact.id;
    presetInserting.current = true;
    try {
      await props.onAddFact(fact);
    } catch (error) {
      // The insert itself failed, so there is nothing to reconcile.
      presetPendingId.current = undefined;
      presetInserting.current = false;
      throw error;
    }
    presetInserting.current = false;
    // Keep the guard until an authoritative read confirms the write, or its
    // absence after Undo. A failed read keeps the guard for the next click.
    await refresh();
    presetPendingId.current = undefined;
  };

  const remove = async (fact: FactRecord) => {
    await props.onDeleteFact(fact);
    if (expandedId === fact.id) {
      closeEditor();
    }
    await refresh();
  };

  const saveQuick = async (before: FactRecord, after: FactRecord) => {
    const token = editorTokenRef.current;
    await props.onUpdateFact(before, after);
    if (editorTokenRef.current === token) {
      closeEditor();
    }
    await refresh();
  };

  return (
    <SectionCard title={nls.t('features.tree.events.title')}>
      {facts.length === 0 ? (
        <EmptyText>{nls.t('features.tree.events.empty')}</EmptyText>
      ) : (
        <RowList>
          {facts.map((fact) => (
            <FactRow
              key={fact.id}
              fact={fact}
              counts={props.countsFor?.(fact.id)}
              expanded={expandedId === fact.id}
              removeLabel={nls.t('features.tree.events.remove')}
              onOpen={
                props.onOpenFact === undefined
                  ? undefined
                  : () => {
                      props.onOpenFact?.(fact.id);
                      closeEditor();
                    }
              }
              onToggle={() => (expandedId === fact.id ? closeEditor() : openEditor(fact.id))}
              onRemove={() => void remove(fact)}
            >
              {expandedId === fact.id && (
                <FactQuickEditor
                  fact={fact}
                  typeOptions={typeOptions}
                  valueLabel={valueLabel}
                  onSave={saveQuick}
                  onCancel={closeEditor}
                />
              )}
            </FactRow>
          ))}
        </RowList>
      )}
      <ActionBar>
        {owner.personId !== undefined &&
          DEATH_PRESETS.map((preset) => (
            <Button
              key={preset.label}
              variant="secondary"
              size="sm"
              disabled={factPresetExists(facts, preset)}
              onClick={() => void addPreset(preset)}
            >
              {nls.t(preset.label)}
            </Button>
          ))}
        {!adding && (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            {nls.t('features.tree.events.add')}
          </Button>
        )}
      </ActionBar>
      {adding && (
        <FactQuickForm
          typeOptions={typeOptions}
          valueLabel={valueLabel}
          submitLabel={nls.t('features.tree.events.add')}
          onSubmit={add}
          onCancel={() => setAdding(false)}
        />
      )}
    </SectionCard>
  );
}
