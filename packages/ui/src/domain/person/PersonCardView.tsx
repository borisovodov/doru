import type { KeyboardEventHandler, ReactNode } from 'react';
import { BookOpenText, Image as ImageIcon, StickyNote } from 'lucide-react';
import { deathStatusOf, type PersonCounts, type PersonRecord } from '@doru/domain';
import { cx } from '../../lib/cx';
import { Avatar } from '../../atoms/display/Avatar';
import { Badge } from '../../atoms/display/Badge';
import { Tooltip } from '../../atoms/tooltip/Tooltip';
import { nls } from '../../nls';
import { displayName, initials, years } from '../format/format';
import styles from './PersonCardView.module.css';

export interface PersonCardViewProps {
  person: PersonRecord;
  line: 'paternal' | 'maternal' | null;
  isFocus: boolean;
  counts: PersonCounts;
  /** The primary media URL, when the person has a main photo. */
  photo?: string | undefined;
  selected?: boolean | undefined;
  isDraft?: boolean | undefined;
  isEditing?: boolean | undefined;
  /** The card has additional relatives that are not displayed. */
  hint?: boolean | undefined;
  /** Accessible/draft label override (Add child, Add sibling, …). */
  label?: string | undefined;
  /** The in-card draft form shown while `isEditing` is true. */
  editingContent?: ReactNode;
  /** Keyboard focus support for the canvas; omitted in the gallery. */
  tabIndex?: number | undefined;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement> | undefined;
}

const BADGES = [
  { icon: StickyNote, count: 'notes', title: 'features.tree.notes.title' },
  { icon: BookOpenText, count: 'sources', title: 'features.tree.sources.title' },
  { icon: ImageIcon, count: 'media', title: 'features.tree.media.title' },
] as const;

/** The visual person card used by the canvas and by the component gallery. */
export function PersonCardView({
  person,
  line,
  isFocus,
  counts,
  photo,
  selected = false,
  isDraft = false,
  isEditing = false,
  hint = false,
  label,
  editingContent,
  tabIndex,
  onKeyDown,
}: PersonCardViewProps) {
  const deceased = deathStatusOf(person) === 'dead';
  const dates = years(person);
  const accessibleLabel = isDraft
    ? (label ?? nls.t('tree.canvas.addFirstPerson'))
    : deceased
      ? `${displayName(person)}, ${nls.t('features.tree.deathStatus.dead')}`
      : displayName(person);

  if (isEditing) {
    return (
      <div
        className={cx(styles['card'], styles['editing'])}
        role="group"
        aria-label={label ?? nls.t('tree.canvas.addFirstPerson')}
        aria-current={isFocus ? 'true' : undefined}
      >
        {editingContent}
      </div>
    );
  }

  return (
    <div
      className={cx(
        styles['card'],
        styles[person.sex === 'M' ? 'sexM' : person.sex === 'F' ? 'sexF' : 'sexU'],
        line === 'paternal' ? styles['linePaternal'] : line === 'maternal' ? styles['lineMaternal'] : false,
        selected && styles['selected'],
        isFocus && styles['focus'],
        deceased && styles['deceased'],
        isDraft && styles['draft'],
      )}
      role="group"
      aria-label={accessibleLabel}
      aria-current={isFocus ? 'true' : undefined}
      tabIndex={tabIndex}
      onKeyDown={onKeyDown}
    >
      <Avatar
        initials={initials(person)}
        tone={person.sex === 'M' ? 'male' : person.sex === 'F' ? 'female' : 'neutral'}
        size="md"
        shape="circle"
        {...(photo !== undefined ? { src: photo } : {})}
      />
      <div className={styles['body']}>
        <span className={styles['name']}>
          {isDraft ? (label ?? nls.t('tree.canvas.addFirstPerson')) : displayName(person)}
        </span>
        {!isDraft && (dates !== '' || deceased) ? (
          <span className={styles['vital']}>
            {dates !== '' ? <span className={styles['years']}>{dates}</span> : null}
            {deceased ? (
              <span className={styles['deceasedMark']} aria-hidden="true">
                †
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
      <div className={styles['badges']}>
        {hint ? (
          <Tooltip label={nls.t('tree.canvas.hiddenRelatives')}>
            <span role="img" className={styles['hint']} aria-label={nls.t('tree.canvas.hiddenRelatives')}>
              ···
            </span>
          </Tooltip>
        ) : null}
        {BADGES.map(({ icon: Icon, count, title }) =>
          counts[count] > 0 ? (
            <Badge key={count} icon={<Icon size={11} aria-hidden="true" />} title={nls.t(title)}>
              {counts[count]}
            </Badge>
          ) : null,
        )}
      </div>
    </div>
  );
}
