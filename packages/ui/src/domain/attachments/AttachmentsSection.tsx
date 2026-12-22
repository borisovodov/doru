import { Button } from '../../atoms/button/Button';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { ContactRecord, NewRecord } from '@doru/domain';
import { normalizeText } from '@doru/domain';
import { nls } from '../../nls';
import './AttachmentsSection.css';

const CONTACT_KINDS = ['email', 'phone', 'fax', 'www', 'skype', 'jabber'] as const;

/** Localized labels for the known contact kinds (unknown kinds show verbatim). */
function contactKindLabel(kind: string): string {
  const labels: Record<string, string> = {
    email: nls.t('features.tree.contacts.kind.email'),
    phone: nls.t('features.tree.contacts.kind.phone'),
    fax: nls.t('features.tree.contacts.kind.fax'),
    www: nls.t('features.tree.contacts.kind.www'),
    skype: nls.t('features.tree.contacts.kind.skype'),
    jabber: nls.t('features.tree.contacts.kind.jabber'),
  };
  return labels[kind] ?? kind;
}

/** Contact details of the person (email, phone, …), with inline editing. */
export function ContactsSection({
  targetType,
  targetId,
  contacts,
  onAdd,
  onUpdate,
  onDelete,
}: {
  targetType: string;
  targetId: string;
  contacts: NewRecord<ContactRecord>[];
  onAdd: (contact: NewRecord<ContactRecord>) => Promise<void>;
  onUpdate: (before: NewRecord<ContactRecord>, after: NewRecord<ContactRecord>) => Promise<void>;
  onDelete: (contact: NewRecord<ContactRecord>) => Promise<void>;
}) {
  const [kind, setKind] = useState('email');
  const [value, setValue] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editKind, setEditKind] = useState('email');
  const [editValue, setEditValue] = useState('');

  const add = async () => {
    const nextKind = normalizeText(kind, 'kind');
    const nextValue = normalizeText(value, 'value');
    if (nextKind === undefined || nextValue === undefined) {
      return;
    }
    await onAdd({ id: crypto.randomUUID(), targetType, targetId, kind: nextKind, value: nextValue });
    setValue('');
  };

  const startEdit = (contact: NewRecord<ContactRecord>) => {
    setEditingId(contact.id);
    setEditKind(contact.kind);
    setEditValue(contact.value);
  };

  const saveEdit = async (contact: NewRecord<ContactRecord>) => {
    const nextKind = normalizeText(editKind, 'kind');
    const nextValue = normalizeText(editValue, 'value');
    if (
      nextKind !== undefined &&
      nextValue !== undefined &&
      (nextKind !== contact.kind || nextValue !== normalizeText(contact.value, 'value'))
    ) {
      await onUpdate(contact, { ...contact, kind: nextKind, value: nextValue });
    }
    setEditingId(null);
  };

  return (
    <SectionCard title={nls.t('features.tree.contacts.title')}>
      {contacts.length === 0 && <EmptyText>{nls.t('features.tree.contacts.empty')}</EmptyText>}
      <RowList>
        {contacts.map((contact) =>
          editingId === contact.id ? (
            <AttachmentRow
              key={contact.id}
              value={
                <div className="attachment-edit">
                  <Select
                    value={editKind}
                    aria-label={nls.t('features.tree.contacts.editKind')}
                    onChange={(event) => setEditKind(event.target.value)}
                  >
                    {CONTACT_KINDS.map((entry) => (
                      <option key={entry} value={entry}>
                        {contactKindLabel(entry)}
                      </option>
                    ))}
                    {!(CONTACT_KINDS as readonly string[]).includes(contact.kind) && (
                      <option value={contact.kind}>{contactKindLabel(contact.kind)}</option>
                    )}
                  </Select>
                  <Input
                    value={editValue}
                    placeholder={nls.t('features.tree.contacts.value')}
                    onChange={(event) => setEditValue(event.target.value)}
                    autoFocus
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={normalizeText(editValue, 'value') === undefined}
                    onClick={() => void saveEdit(contact)}
                  >
                    {nls.t('features.tree.save')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setEditingId(null)}>
                    {nls.t('features.tree.fact.cancel')}
                  </Button>
                </div>
              }
            />
          ) : (
            <AttachmentRow
              key={contact.id}
              kind={contactKindLabel(contact.kind)}
              value={contact.value}
              actions={
                <>
                  <IconButton
                    size="sm"
                    label={nls.t('features.tree.contacts.edit')}
                    icon={<Pencil size={13} aria-hidden="true" />}
                    onClick={() => startEdit(contact)}
                  />
                  <IconButton
                    size="sm"
                    label={nls.t('features.tree.contacts.remove')}
                    icon={<Trash2 size={13} aria-hidden="true" />}
                    onClick={() => void onDelete(contact)}
                  />
                </>
              }
            />
          ),
        )}
      </RowList>
      <div className="attachment-add">
        <Select
          value={kind}
          aria-label={nls.t('features.tree.contacts.kindField')}
          onChange={(event) => setKind(event.target.value)}
        >
          {CONTACT_KINDS.map((entry) => (
            <option key={entry} value={entry}>
              {contactKindLabel(entry)}
            </option>
          ))}
        </Select>
        <Input
          placeholder={nls.t('features.tree.contacts.value')}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <Button variant="secondary" disabled={normalizeText(value, 'value') === undefined} onClick={() => void add()}>
          {nls.t('features.tree.contacts.add')}
        </Button>
      </div>
    </SectionCard>
  );
}
