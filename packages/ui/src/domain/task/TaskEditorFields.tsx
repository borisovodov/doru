import { useState } from 'react';
import { inputToTimestamp } from '@doru/date-text';
import {
  normalizeMultilineText,
  normalizeTaskPriority,
  normalizeTaskStatus,
  normalizeText,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '@doru/domain';
import type { TaskPriority, TaskStatus } from '@doru/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../../nls';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { DateTimePicker } from '../../atoms/date-time-picker/DateTimePicker';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { useAutoFocusSelect } from '../../lib/useAutoFocusSelect';
import type { TaskDraft } from './taskDraft';

const PRIORITY_LABELS: Record<TaskPriority, MessageKey> = {
  low: 'features.tasks.priorityLow',
  medium: 'features.tasks.priorityMedium',
  high: 'features.tasks.priorityHigh',
};

const STATUS_LABELS: Record<TaskStatus, MessageKey> = {
  open: 'features.tasks.statusOpen',
  waiting: 'features.tasks.statusWaiting',
  'in-progress': 'features.tasks.statusInProgress',
  closed: 'features.tasks.statusClosed',
};

/**
 * The editable fields of a task, shared by the task tab editor: the text,
 * the classification fields (priority, status), and the reminder instant.
 * Creation and update timestamps are managed by the service, and the related
 * records are picked in their own final card block.
 */
export function TaskEditorFields({
  edit,
  onChange,
  autoFocusText = false,
}: {
  edit: TaskDraft;
  onChange: (update: Partial<TaskDraft>) => void;
  /** Focuses the task text when a new task tab opens. */
  autoFocusText?: boolean;
}) {
  const textRef = useAutoFocusSelect<HTMLTextAreaElement>(autoFocusText);
  const dateTimeLabels = {
    chooseDate: nls.t('ui.date.chooseDate'),
    previousMonth: nls.t('ui.date.previousMonth'),
    nextMonth: nls.t('ui.date.nextMonth'),
    today: nls.t('ui.date.today'),
    month: nls.t('ui.date.month'),
    year: nls.t('ui.date.year'),
    clear: nls.t('ui.date.clear'),
  };
  const invalidTimestamp = nls.t('features.tasks.invalidTimestamp');
  const requiredMessage = nls.t('features.tree.field.required');
  const reminderInvalid =
    normalizeText(edit.remindAt, 'remindAt') !== undefined && inputToTimestamp(edit.remindAt) === undefined;
  const textMissing = normalizeMultilineText(edit.text, 'text') === undefined;
  const [textTouched, setTextTouched] = useState(false);
  const [reminderTouched, setReminderTouched] = useState(false);

  return (
    <>
      <Field
        label={nls.t('features.tasks.text')}
        required
        {...(textMissing && textTouched ? { error: requiredMessage } : {})}
      >
        <Textarea
          ref={textRef}
          invalid={textMissing && textTouched}
          rows={3}
          value={edit.text}
          placeholder={nls.t('features.tasks.text')}
          onChange={(event) => {
            setTextTouched(false);
            onChange({ text: event.target.value });
          }}
          onBlur={() => setTextTouched(true)}
        />
      </Field>
      <FieldGrid columns={2}>
        <Field label={nls.t('features.tasks.priority')}>
          <Select
            value={edit.priority}
            onChange={(event) => onChange({ priority: normalizeTaskPriority(event.target.value) })}
          >
            {TASK_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {nls.t(PRIORITY_LABELS[priority])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={nls.t('features.tasks.status')}>
          <Select
            value={edit.status}
            onChange={(event) => onChange({ status: normalizeTaskStatus(event.target.value) })}
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {nls.t(STATUS_LABELS[status])}
              </option>
            ))}
          </Select>
        </Field>
      </FieldGrid>
      <Field
        label={nls.t('features.tasks.reminder')}
        {...(reminderInvalid && reminderTouched ? { error: invalidTimestamp } : {})}
      >
        <DateTimePicker
          value={edit.remindAt}
          onChange={(value) => {
            setReminderTouched(false);
            onChange({ remindAt: value });
          }}
          onBlur={() => setReminderTouched(true)}
          locale={nls.locale}
          labels={dateTimeLabels}
        />
      </Field>
    </>
  );
}
