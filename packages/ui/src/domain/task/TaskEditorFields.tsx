import { useState } from 'react';
import { inputToTimestamp } from '@doru/date-text';
import { normalizeTaskPriority, normalizeTaskStatus } from '@doru/domain';
import { nls } from '../../nls';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { DateTimePicker } from '../../atoms/date-time-picker/DateTimePicker';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { useAutoFocusSelect } from '../../lib/useAutoFocusSelect';
import type { TaskDraft } from './taskDraft';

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
  const reminderInvalid = edit.remindAt.trim() !== '' && inputToTimestamp(edit.remindAt) === undefined;
  const textMissing = edit.text.trim() === '';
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
            <option value="low">{nls.t('features.tasks.priorityLow')}</option>
            <option value="medium">{nls.t('features.tasks.priorityMedium')}</option>
            <option value="high">{nls.t('features.tasks.priorityHigh')}</option>
          </Select>
        </Field>
        <Field label={nls.t('features.tasks.status')}>
          <Select
            value={edit.status}
            onChange={(event) => onChange({ status: normalizeTaskStatus(event.target.value) })}
          >
            <option value="open">{nls.t('features.tasks.statusOpen')}</option>
            <option value="waiting">{nls.t('features.tasks.statusWaiting')}</option>
            <option value="in-progress">{nls.t('features.tasks.statusInProgress')}</option>
            <option value="closed">{nls.t('features.tasks.statusClosed')}</option>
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
