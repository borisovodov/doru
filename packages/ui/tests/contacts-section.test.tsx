import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { ContactsSection } from '../src/domain/attachments/AttachmentsSection';
import { nls } from '../src/nls';
import { renderUi } from '../../../test/ui/harness';

const noopAdd = vi.fn(async () => {});
const noopUpdate = vi.fn(async () => {});
const noopDelete = vi.fn(async () => {});

function section(
  targetType: string,
  contacts: Parameters<typeof ContactsSection>[0]['contacts'] = [],
  onDelete: Parameters<typeof ContactsSection>[0]['onDelete'] = noopDelete,
) {
  return (
    <ContactsSection
      targetType={targetType}
      targetId="X1"
      contacts={contacts}
      onAdd={noopAdd}
      onUpdate={noopUpdate}
      onDelete={onDelete}
    />
  );
}

describe('ContactsSection', () => {
  it('offers the canonical kinds on every target', () => {
    renderUi(section('person'));

    const labels = within(screen.getByRole('combobox', { name: nls.t('features.tree.contacts.kindField') }))
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(labels).toEqual([
      nls.t('features.tree.contacts.kind.email'),
      nls.t('features.tree.contacts.kind.phone'),
      nls.t('features.tree.contacts.kind.fax'),
      nls.t('features.tree.contacts.kind.www'),
      nls.t('features.tree.contacts.kind.skype'),
      nls.t('features.tree.contacts.kind.jabber'),
    ]);
    expect(labels).not.toContain(nls.t('features.tree.contacts.kind.url'));
  });

  it('shows a legacy url with the URL label and edits it as a website', () => {
    renderUi(
      section('person', [
        { id: 'C1', targetType: 'person', targetId: 'X1', kind: 'url', value: 'https://legacy.example' },
      ]),
    );

    expect(screen.getByText(nls.t('features.tree.contacts.kind.url'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.contacts.edit') }));

    const editKind = screen.getByRole('combobox', { name: nls.t('features.tree.contacts.editKind') });
    const addKind = screen.getByRole('combobox', { name: nls.t('features.tree.contacts.kindField') });
    expect((editKind as HTMLSelectElement).value).toBe('www');
    expect((addKind as HTMLSelectElement).value).toBe('email');
    expect(screen.queryByRole('option', { name: nls.t('features.tree.contacts.kind.url') })).not.toBeInTheDocument();
  });

  it('disables adding and editing while the required value is empty', () => {
    const contact = {
      id: 'C1',
      targetType: 'person',
      targetId: 'X1',
      kind: 'email',
      value: 'anna@example.org',
    };
    renderUi(section('person', [contact]));

    const add = screen.getByRole('button', { name: nls.t('features.tree.contacts.add') });
    expect(add).toBeDisabled();
    const addValue = screen.getByPlaceholderText(nls.t('features.tree.contacts.value'));
    fireEvent.change(addValue, { target: { value: 'boris@example.org' } });
    expect(add).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.contacts.edit') }));
    const editValue = screen.getByDisplayValue(contact.value);
    fireEvent.change(editValue, { target: { value: '   ' } });
    expect(screen.getByRole('button', { name: nls.t('features.tree.save') })).toBeDisabled();
    fireEvent.change(editValue, { target: { value: 'new@example.org' } });
    expect(screen.getByRole('button', { name: nls.t('features.tree.save') })).toBeEnabled();
  });

  it('deletes a contact from the target', () => {
    const onDelete = vi.fn(async () => {});
    const contact = {
      id: 'C1',
      targetType: 'person',
      targetId: 'X1',
      kind: 'email',
      value: 'anna@example.org',
    };
    renderUi(section('person', [contact], onDelete));

    fireEvent.click(screen.getByRole('button', { name: nls.t('features.tree.contacts.remove') }));

    expect(onDelete).toHaveBeenCalledWith(contact);
  });
});
