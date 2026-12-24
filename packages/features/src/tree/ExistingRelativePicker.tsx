import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { FamilyRecord, FamilyTarget, NewRecord, PersonRecord, RelativeRelation } from '@doru/domain';
import { foldCase, namePayload } from '@doru/domain';
import { useCanvasViewport } from '@doru/canvas';
import { Avatar, IconButton, InlineError, Menu, SearchField, type MenuEntry } from '@doru/ui';
import { comparePersonsByLabel, initials, lifeSpan, personLabel } from '@doru/ui/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../nls';
import { relativeCandidateIssue, type RelativeCandidateIssue } from './relativeTargets';
import styles from './treeMenus.module.css';

const CANDIDATE_ISSUE_KEYS: Record<RelativeCandidateIssue, MessageKey> = {
  alreadyChild: 'tree.canvas.relative.alreadyChild',
  alreadyParent: 'tree.canvas.relative.alreadyParent',
  alreadySpouse: 'tree.canvas.relative.alreadySpouse',
  cycle: 'tree.canvas.relative.cycle',
};

const MAX_CANDIDATES = 50;

export interface ExistingRelativePickerProps {
  /** The person the chosen relation belongs to; excluded from candidates. */
  anchorPerson: NewRecord<PersonRecord>;
  relation: RelativeRelation;
  target: FamilyTarget;
  families: readonly NewRecord<FamilyRecord>[];
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>;
  /** Context line, such as "Child · Alexey Petrov" or "Child · Ada & Bert". */
  subtitle: string;
  onLink(relation: RelativeRelation, target: FamilyTarget, relativeId: string): Promise<void>;
  onClose(): void;
  onBack(): void;
  triggerId: string;
  /** Lets the anchored overlay remeasure when the error footer appears. */
  onLayoutChange?: (() => void) | undefined;
}

/**
 * The shared search step for linking an existing person into a relation. The
 * caller owns the relation and family target; this panel only filters,
 * validates and submits candidates.
 */
export function ExistingRelativePicker({
  anchorPerson,
  relation,
  target,
  families,
  personById,
  subtitle,
  onLink,
  onClose,
  onBack,
  triggerId,
  onLayoutChange,
}: ExistingRelativePickerProps) {
  const viewport = useCanvasViewport();
  const [query, setQuery] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [linkError, setLinkError] = useState(false);
  const pendingRef = useRef(false);
  const activeRef = useRef(true);
  const repositionKey = `${viewport.x}:${viewport.y}:${viewport.zoom}`;

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
    };
  }, []);

  const linkCandidate = useCallback(
    async (relativeId: string) => {
      if (pendingRef.current) {
        return;
      }
      pendingRef.current = true;
      setPendingId(relativeId);
      setLinkError(false);
      try {
        await onLink(relation, target, relativeId);
        pendingRef.current = false;
        if (!activeRef.current) {
          return;
        }
        setPendingId(null);
        onClose();
      } catch {
        pendingRef.current = false;
        if (!activeRef.current) {
          return;
        }
        setPendingId(null);
        setLinkError(true);
      }
    },
    [onClose, onLink, relation, target],
  );

  const candidateEntries = useMemo<MenuEntry[]>(() => {
    const needle = foldCase(query.trim());
    return [...personById.values()]
      .filter((candidate) => candidate.id !== anchorPerson.id)
      .filter(
        (candidate) =>
          needle === '' ||
          foldCase(personLabel(candidate)).includes(needle) ||
          candidate.names.some(
            (name) => foldCase(namePayload(name)).includes(needle) || foldCase(name.nickname ?? '').includes(needle),
          ),
      )
      .sort(comparePersonsByLabel)
      .slice(0, MAX_CANDIDATES)
      .map((candidate) => {
        const issue = relativeCandidateIssue(relation, anchorPerson.id, candidate.id, target, families);
        const reason = issue === undefined ? undefined : nls.t(CANDIDATE_ISSUE_KEYS[issue]);
        const pending = pendingId === candidate.id;
        const span = lifeSpan(candidate);
        const hint = pending
          ? nls.t('tree.canvas.relative.linking')
          : [span, reason].filter((part) => part !== undefined && part !== '').join(' · ');
        return {
          kind: 'item' as const,
          id: candidate.id,
          label: personLabel(candidate),
          ...(hint === '' ? {} : { hint }),
          media: (
            <Avatar
              initials={initials(candidate)}
              tone={candidate.sex === 'M' ? 'male' : candidate.sex === 'F' ? 'female' : 'neutral'}
              size="sm"
              shape="circle"
            />
          ),
          disabled: reason !== undefined,
          keepOpen: true,
          onSelect: () => void linkCandidate(candidate.id),
        };
      });
  }, [anchorPerson, families, pendingId, personById, query, relation, target, linkCandidate]);

  const layoutSignature = `${query}\u0000${pendingId ?? ''}\u0000${linkError ? '1' : '0'}\u0000${candidateEntries.length}`;
  const previousLayoutSignatureRef = useRef(layoutSignature);
  useLayoutEffect(() => {
    if (previousLayoutSignatureRef.current === layoutSignature) {
      return;
    }
    previousLayoutSignatureRef.current = layoutSignature;
    onLayoutChange?.();
  }, [layoutSignature, onLayoutChange]);

  return (
    <Menu
      title={nls.t('tree.canvas.relative.chooseTitle')}
      subtitle={subtitle}
      entries={candidateEntries}
      triggerId={triggerId}
      repositionKey={repositionKey}
      onClose={onClose}
      headerLeading={
        <IconButton
          size="sm"
          label={nls.t('tree.canvas.relative.back')}
          icon={<ArrowLeft size={14} aria-hidden="true" />}
          disabled={pendingId !== null}
          onClick={onBack}
        />
      }
      beforeList={
        <SearchField
          label={nls.t('tree.canvas.relative.search')}
          value={query}
          autoFocus
          onChange={(value) => {
            setQuery(value);
            setLinkError(false);
          }}
        />
      }
      autoFocus={false}
      emptyText={nls.t('tree.canvas.relative.searchEmpty')}
      footer={linkError ? <InlineError>{nls.t('tree.canvas.relative.linkFailed')}</InlineError> : undefined}
      className={styles['pickerPanel']}
    />
  );
}
