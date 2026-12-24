import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { foldCase, type TargetRef, type TargetType } from '@doru/domain';
import type { MessageKey } from '@doru/platform';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { nls } from '../../nls';
import { compareLabeledOptions, targetMissingLabel } from '../labels';
import {
  createTaskTargetLabeler,
  targetOptionsForTypes,
  type TargetData,
  type TargetOption,
} from '../task/taskTargets';
import { useTargetDirectory } from './TargetDirectory';
import { useTargetOpener } from './TargetNavigation';
import styles from './TargetPicker.module.css';

/**
 * A searchable multi-select of arbitrary tree records. The selected value is a
 * list of polymorphic target refs; the caller decides which target types are
 * legal. The option list is grouped by target type and never asks the user to
 * pick a type first.
 */
export function TargetPicker({
  allowedTypes,
  value,
  onChange,
  data: explicitData,
  placeholder,
  ariaLabel,
  disabled = false,
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
}: {
  allowedTypes: readonly string[];
  value: readonly TargetRef[];
  onChange: (targets: TargetRef[]) => void;
  data?: TargetData | undefined;
  placeholder?: string | undefined;
  ariaLabel?: string | undefined;
  disabled?: boolean | undefined;
  id?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: boolean | undefined;
}) {
  const directory = useTargetDirectory();
  const openTarget = useTargetOpener();
  const data = explicitData ?? directory;
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const pendingHighlightRef = useRef<'first' | 'last' | null>(null);

  const options = useMemo(
    () => (data === undefined || !open ? [] : targetOptionsForTypes(allowedTypes, data)),
    [allowedTypes, data, open],
  );
  const selected = useMemo(() => new Set(value.map(targetKey)), [value]);
  const labeler = useMemo(() => (data === undefined ? undefined : createTaskTargetLabeler(data)), [data]);
  const matches = useMemo(() => {
    const needle = foldCase(query.trim());
    return options.filter((option) => {
      if (selected.has(`${option.type}:${option.id}`)) {
        return false;
      }
      if (needle === '') {
        return true;
      }
      return foldCase(option.label).includes(needle) || foldCase(typeLabel(option.type)).includes(needle);
    });
  }, [options, query, selected]);

  const groups = useMemo(() => {
    const byType = new Map<string, TargetOption[]>();
    for (const option of matches) {
      const entries = byType.get(option.type) ?? [];
      entries.push(option);
      byType.set(option.type, entries);
    }
    return allowedTypes
      .map((type) => ({ type, options: byType.get(type) ?? [] }))
      .filter((group) => group.options.length > 0);
  }, [allowedTypes, matches]);

  const optionDomId = (option: Pick<TargetOption, 'type' | 'id'>): string => `${listId}-option-${optionKey(option)}`;
  const activeIndex = activeKey === null ? -1 : matches.findIndex((option) => optionKey(option) === activeKey);
  const activeOption = activeIndex >= 0 ? matches[activeIndex] : undefined;

  useEffect(() => {
    if (!open) {
      pendingHighlightRef.current = null;
      return;
    }
    const pending = pendingHighlightRef.current;
    if (pending === null || matches.length === 0) {
      return;
    }
    pendingHighlightRef.current = null;
    const target = pending === 'first' ? matches[0] : matches[matches.length - 1];
    if (target !== undefined) {
      setActiveKey(optionKey(target));
    }
  }, [open, matches]);

  useEffect(() => {
    if (!open || activeKey === null) {
      return;
    }
    const option = document.getElementById(`${listId}-option-${activeKey}`) as {
      scrollIntoView?: (arg?: boolean | ScrollIntoViewOptions) => void;
    } | null;
    option?.scrollIntoView?.({ block: 'nearest' });
  }, [activeKey, listId, open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (event: MouseEvent) => {
      if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) {
        pendingHighlightRef.current = null;
        setActiveKey(null);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const add = (option: TargetOption) => {
    onChange([...value, { targetType: option.type, targetId: option.id }]);
    setQuery('');
    setActiveKey(null);
  };

  const moveActive = (delta: number) => {
    if (matches.length === 0) {
      return;
    }
    const nextIndex =
      activeIndex === -1
        ? delta > 0
          ? 0
          : matches.length - 1
        : (activeIndex + delta + matches.length) % matches.length;
    const next = matches[nextIndex];
    if (next !== undefined) {
      setActiveKey(optionKey(next));
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        pendingHighlightRef.current = null;
        setActiveKey(null);
        setOpen(false);
      }
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        pendingHighlightRef.current = event.key === 'ArrowDown' ? 'first' : 'last';
        setActiveKey(null);
        setOpen(true);
      } else {
        moveActive(event.key === 'ArrowDown' ? 1 : -1);
      }
      return;
    }
    if (event.key === 'Home' && open && matches.length > 0) {
      event.preventDefault();
      const first = matches[0];
      if (first !== undefined) {
        setActiveKey(optionKey(first));
      }
      return;
    }
    if (event.key === 'End' && open && matches.length > 0) {
      event.preventDefault();
      const last = matches[matches.length - 1];
      if (last !== undefined) {
        setActiveKey(optionKey(last));
      }
      return;
    }
    if (event.key === 'Enter' && activeOption !== undefined) {
      event.preventDefault();
      add(activeOption);
      return;
    }
    if (event.key === 'Backspace' && query === '' && orderedValue.length > 0) {
      remove(orderedValue[orderedValue.length - 1] as TargetRef);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next === null || !rootRef.current?.contains(next)) {
      pendingHighlightRef.current = null;
      setActiveKey(null);
      setOpen(false);
    }
  };

  const remove = (target: TargetRef) => {
    onChange(value.filter((entry) => targetKey(entry) !== targetKey(target)));
  };

  const labelFor = (target: TargetRef): string =>
    labeler === undefined ? targetMissingLabel(target.targetType) : labeler(target.targetType, target.targetId);

  const orderedValue = [...value].sort((left, right) =>
    compareLabeledOptions(
      { id: targetKey(left), label: labelFor(left) },
      { id: targetKey(right), label: labelFor(right) },
    ),
  );

  return (
    <div className={styles['picker']} ref={rootRef} onBlur={handleBlur}>
      <div className={styles['field']}>
        {orderedValue.map((target) => (
          <span key={targetKey(target)} className={styles['chip']}>
            <span className={styles['chipType']}>{typeLabel(target.targetType)}</span>
            {openTarget === undefined ? (
              <span className={styles['chipLabel']}>
                <span className={styles['chipLabelText']}>{labelFor(target)}</span>
              </span>
            ) : (
              <button
                type="button"
                className={`${styles['chipLabel']} ${styles['chipOpen']}`}
                aria-label={nls.t('features.targets.open', labelFor(target))}
                onClick={() => openTarget(target)}
              >
                <span className={styles['chipLabelText']}>{labelFor(target)}</span>
              </button>
            )}
            <IconButton
              size="sm"
              label={nls.t('features.targets.remove')}
              icon={<X size={12} aria-hidden="true" />}
              disabled={disabled}
              onClick={() => remove(target)}
            />
          </span>
        ))}
        <input
          className={styles['input']}
          id={id}
          value={query}
          disabled={disabled}
          placeholder={value.length === 0 ? (placeholder ?? nls.t('features.search.field')) : ''}
          aria-label={ariaLabel ?? nls.t('features.search.field')}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          aria-controls={listId}
          aria-expanded={open}
          aria-activedescendant={activeOption === undefined ? undefined : optionDomId(activeOption)}
          role="combobox"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveKey(null);
            pendingHighlightRef.current = null;
          }}
          onFocus={() => {
            if (!open) {
              setActiveKey(null);
            }
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
      </div>
      {open && !disabled && (
        <div className={styles['menu']} role="listbox" id={listId}>
          {groups.length === 0 ? (
            <p className={styles['empty']}>{nls.t('features.search.empty')}</p>
          ) : (
            groups.map((group) => (
              <div key={group.type} className={styles['group']} role="group" aria-label={typeLabel(group.type)}>
                <p className={styles['groupTitle']} aria-hidden="true">
                  {typeLabel(group.type)}
                </p>
                {group.options.map((option) => {
                  const key = optionKey(option);
                  const active = key === activeKey;
                  return (
                    <button
                      key={key}
                      id={optionDomId(option)}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected="false"
                      className={`${styles['option']} ${active ? styles['optionActive'] : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveKey(key)}
                      onClick={() => add(option)}
                    >
                      <span className={styles['optionLabel']}>{option.label}</span>
                      <span className={styles['optionType']}>{typeLabel(option.type)}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function targetKey(target: TargetRef): string {
  return `${target.targetType}:${target.targetId}`;
}

function optionKey(option: Pick<TargetOption, 'type' | 'id'>): string {
  return `${option.type}:${option.id}`;
}

/** Localized names for every target type the picker can show. */
const TARGET_TYPE_LABELS: Record<TargetType, MessageKey> = {
  person: 'features.tasks.target.person',
  family: 'features.tasks.target.family',
  fact: 'features.tasks.target.fact',
  source: 'features.tasks.target.source',
  citation: 'features.tasks.target.citation',
  media: 'features.tasks.target.media',
  place: 'features.tasks.target.place',
  repository: 'features.tasks.target.repository',
  task: 'features.tasks.target.task',
};

function typeLabel(type: string): string {
  const key = (TARGET_TYPE_LABELS as Partial<Record<string, MessageKey>>)[type];
  return key === undefined ? type : nls.t(key);
}
