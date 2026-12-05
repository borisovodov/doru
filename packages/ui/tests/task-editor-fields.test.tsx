import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { TaskEditorFields } from '../src/domain/task/TaskEditorFields';
import { emptyTaskDraft } from '../src/domain/task/taskDraft';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

describe('TaskEditorFields', () => {
  it('associates a timestamp error with the invalid picker after blur', () => {
    renderUi(<TaskEditorFields edit={{ ...emptyTaskDraft(), remindAt: '2026-02-30T10:00' }} onChange={vi.fn()} />);
    const reminder = screen.getByLabelText(nls.t('features.tasks.reminder'));

    expect(screen.queryByText(nls.t('features.tasks.invalidTimestamp'))).not.toBeInTheDocument();
    expect(reminder).not.toHaveAttribute('aria-invalid');

    fireEvent.blur(reminder);
    expect(reminder).toHaveAttribute('aria-invalid', 'true');
    expect(reminder).toHaveAccessibleDescription(nls.t('features.tasks.invalidTimestamp'));

    fireEvent.change(reminder, { target: { value: '2026-02-31T10:00' } });
    expect(screen.queryByText(nls.t('features.tasks.invalidTimestamp'))).not.toBeInTheDocument();
    fireEvent.blur(reminder);
    expect(screen.getByText(nls.t('features.tasks.invalidTimestamp'))).toBeInTheDocument();
  });

  it('leaves a valid picker without an error', () => {
    renderUi(<TaskEditorFields edit={{ ...emptyTaskDraft(), remindAt: '2026-11-22T10:00' }} onChange={vi.fn()} />);

    expect(screen.queryByText(nls.t('features.tasks.invalidTimestamp'))).not.toBeInTheDocument();
    expect(screen.getByLabelText(nls.t('features.tasks.reminder'))).not.toHaveAttribute('aria-invalid');
  });

  it('edits the task text in a multiline field', () => {
    renderUi(<TaskEditorFields edit={emptyTaskDraft()} onChange={vi.fn()} />);

    expect(screen.getByPlaceholderText(nls.t('features.tasks.text')).tagName).toBe('TEXTAREA');
  });

  it('shows the required text error only after the field is blurred', () => {
    renderUi(<TaskEditorFields edit={emptyTaskDraft()} onChange={vi.fn()} />);
    const text = screen.getByPlaceholderText(nls.t('features.tasks.text'));

    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    fireEvent.blur(text);
    expect(screen.getByText(nls.t('features.tree.field.required'))).toBeInTheDocument();

    fireEvent.change(text, { target: { value: 'Task' } });
    fireEvent.change(text, { target: { value: '' } });
    expect(screen.queryByText(nls.t('features.tree.field.required'))).not.toBeInTheDocument();
    fireEvent.blur(text);
    expect(screen.getByText(nls.t('features.tree.field.required'))).toBeInTheDocument();
  });

  it('leaves the related records to the separate card block', () => {
    renderUi(<TaskEditorFields edit={emptyTaskDraft()} onChange={vi.fn()} />);

    expect(screen.queryByRole('combobox', { name: nls.t('features.tasks.target') })).not.toBeInTheDocument();
  });
});
