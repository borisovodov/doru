import { useState } from 'react';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import type { FactRecord } from '@doru/domain';
import { attributeTypesForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { ActionBar } from '../../patterns/action-bar/ActionBar';
import { RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { fromDateDraft } from '../person/draft';
import { FactQuickEditor } from './FactQuickEditor';
import { FactQuickForm, type FactQuickValues } from './FactQuickForm';
import { FactRow } from './FactRow';
import { ownerKindOf, type FactSectionProps } from './factSection';

/**
 * The facts section of a person or family card: compact attribute rows plus a
 * quick Type/Date/Value form. The full fact editor lives in its tab.
 */
export function FactsSection({ owner, facts, ...props }: FactSectionProps) {
  const ownerKind = ownerKindOf(owner);
  const typeOptions = attributeTypesForOwner(ownerKind);
  const valueLabel = nls.t('features.tree.fact.value');
  const [adding, setAdding] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
    await props.refresh();
  };

  const remove = async (fact: FactRecord) => {
    await props.onDeleteFact(fact);
    if (expandedId === fact.id) {
      setExpandedId(null);
    }
    await props.refresh();
  };

  const saveQuick = async (before: FactRecord, after: FactRecord) => {
    await props.onUpdateFact(before, after);
    setExpandedId(null);
    await props.refresh();
  };

  return (
    <SectionCard title={nls.t('features.tree.facts.title')}>
      {facts.length === 0 ? (
        <EmptyText>{nls.t('features.tree.facts.empty')}</EmptyText>
      ) : (
        <RowList>
          {facts.map((fact) => (
            <FactRow
              key={fact.id}
              fact={fact}
              counts={props.countsFor?.(fact.id)}
              expanded={expandedId === fact.id}
              removeLabel={nls.t('features.tree.facts.remove')}
              onOpen={
                props.onOpenFact === undefined
                  ? undefined
                  : () => {
                      props.onOpenFact?.(fact.id);
                      setExpandedId(null);
                    }
              }
              onToggle={() => setExpandedId(expandedId === fact.id ? null : fact.id)}
              onRemove={() => void remove(fact)}
            >
              {expandedId === fact.id && (
                <FactQuickEditor
                  fact={fact}
                  typeOptions={typeOptions}
                  valueLabel={valueLabel}
                  onSave={saveQuick}
                  onCancel={() => setExpandedId(null)}
                />
              )}
            </FactRow>
          ))}
        </RowList>
      )}
      <ActionBar>
        {!adding && (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            {nls.t('features.tree.facts.add')}
          </Button>
        )}
      </ActionBar>
      {adding && (
        <FactQuickForm
          typeOptions={typeOptions}
          valueLabel={valueLabel}
          submitLabel={nls.t('features.tree.facts.add')}
          onSubmit={add}
          onCancel={() => setAdding(false)}
        />
      )}
    </SectionCard>
  );
}
