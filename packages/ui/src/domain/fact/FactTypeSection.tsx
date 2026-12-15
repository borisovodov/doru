import { useId, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { FactRecord, FactType } from '@doru/domain';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { InlineError } from '../../atoms/feedback/InlineError';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { ActionBar } from '../../patterns/action-bar/ActionBar';
import { Menu, type MenuEntry } from '../../patterns/menu/Menu';
import { RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { FactQuickEditor } from './FactQuickEditor';
import { FactRow } from './FactRow';
import type { FactSectionProps } from './factSection';
import { factTypeLabel } from './factTypeLabels';
import styles from './FactSection.module.css';

/**
 * One fact-list section of a person or family card (events or attributes):
 * compact rows plus an add menu that creates a fact of the chosen type
 * immediately and opens its auto-saving quick editor.
 */
export function FactTypeSection({
  owner,
  facts,
  typeOptions,
  title,
  emptyText,
  addLabel,
  removeLabel,
  valueLabel,
  ...props
}: FactSectionProps & {
  typeOptions: readonly FactType[];
  title: string;
  emptyText: string;
  addLabel: string;
  removeLabel: string;
  valueLabel: string;
}) {
  const addTriggerId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [addFailed, setAddFailed] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const addingRef = useRef(false);
  const { refresh } = props;

  const openEditor = (factId: string) => {
    setExpandedId(factId);
  };

  const closeEditor = () => {
    setExpandedId(null);
  };

  const addFact = async (type: FactType) => {
    if (addingRef.current) {
      return;
    }
    addingRef.current = true;
    setAddFailed(false);
    const id = crypto.randomUUID();
    try {
      await props.onAddFact({
        id,
        personId: owner.personId,
        familyId: owner.familyId,
        type,
      });
      openEditor(id);
      await refresh();
    } catch {
      setAddFailed(true);
    } finally {
      addingRef.current = false;
    }
  };

  const menuEntries = typeOptions.map((type): MenuEntry => ({
    kind: 'item',
    id: type,
    label: factTypeLabel(type),
    onSelect: () => {
      setMenuOpen(false);
      void addFact(type);
    },
  }));

  const remove = async (fact: FactRecord) => {
    await props.onDeleteFact(fact);
    if (expandedId === fact.id) {
      closeEditor();
    }
    await refresh();
  };

  const saveQuick = async (before: FactRecord, after: FactRecord) => {
    await props.onUpdateFact(before, after);
    await refresh();
  };

  return (
    <SectionCard title={title}>
      {facts.length === 0 ? (
        <EmptyText>{emptyText}</EmptyText>
      ) : (
        <RowList>
          {facts.map((fact) => (
            <FactRow
              key={fact.id}
              fact={fact}
              counts={props.countsFor?.(fact.id)}
              expanded={expandedId === fact.id}
              removeLabel={removeLabel}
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
              {expandedId === fact.id && <FactQuickEditor fact={fact} valueLabel={valueLabel} onSave={saveQuick} />}
            </FactRow>
          ))}
        </RowList>
      )}
      <ActionBar>
        <div className={styles['addFact']}>
          <Button
            id={addTriggerId}
            size="sm"
            variant="secondary"
            icon={<Plus size={13} aria-hidden="true" />}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => {
              setAddFailed(false);
              setMenuOpen((open) => !open);
            }}
          >
            {addLabel}
          </Button>
          {menuOpen ? (
            <div className={styles['addFactMenu']}>
              <Menu
                title={addLabel}
                entries={menuEntries}
                triggerId={addTriggerId}
                onClose={() => setMenuOpen(false)}
              />
            </div>
          ) : null}
        </div>
      </ActionBar>
      {addFailed ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
    </SectionCard>
  );
}
