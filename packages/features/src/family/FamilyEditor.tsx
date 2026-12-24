import { IconButton } from '@doru/ui';
import { EmptyText } from '@doru/ui';
import { useEffect, useMemo, useState } from 'react';
import { AttachmentRow, Field, FieldGrid, InlineForm, RowList, Select, SectionCard } from '@doru/ui';
import { Plus, Unlink, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import type { FactRecord, NewRecord, PersonRecord } from '@doru/domain';
import { FAMILY_RELATION_TYPES, isEventFactType, sortFamilyLinks, type FamilyRelationType } from '@doru/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../nls';
import '../sidebar/sidebar.css';
import './FamilyEditor.css';
import {
  EventsSection,
  FactsSection,
  comparePersonsByLabel,
  familyAddPartnerKey,
  familyLabel,
  familyPartnerKind,
  familyPartnerSectionTitleKey,
  parentRelationLabel,
  personLabel,
  type FactAttachmentCounts,
  type ParentRelationLabel,
} from '@doru/ui/domain';
import { Button, EntityViewCard } from '@doru/ui';
import type { FamilyEditorApi } from '../person/types';
import {
  emptyChildLinkDraft,
  emptyPartnerLinkDraft,
  familyToDraft,
  remapChildLinksForPartnerChange,
  type ChildLinkDraft,
  type FamilyDraft,
} from '@doru/ui/domain';

/** Localized labels for the child-to-parent relation vocabulary. */
const RELATION_LABELS: Record<FamilyRelationType, MessageKey> = {
  birth: 'features.tree.family.relation.birth',
  adopted: 'features.tree.family.relation.adopted',
  foster: 'features.tree.family.relation.foster',
  step: 'features.tree.family.relation.step',
};

/** Formats a relation label, interpolating the partner name when present. */
function relationLabelText(label: ParentRelationLabel): string {
  return label.name === undefined ? nls.t(label.key) : nls.t(label.key, label.name);
}

/** The options of a relation select; an imported empty value shows as a disabled blank. */
function relationOptions(value: string): ReactNode {
  return (
    <>
      {value === '' && <option value="" disabled />}
      {FAMILY_RELATION_TYPES.map((type) => (
        <option key={type} value={type}>
          {nls.t(RELATION_LABELS[type])}
        </option>
      ))}
    </>
  );
}

/** A person's name as a link opening their tab when navigation is wired. */
function PersonNameLink({
  personId,
  name,
  onOpenPerson,
}: {
  personId: string;
  name: string;
  onOpenPerson?: ((personId: string) => void) | undefined;
}) {
  const label = <span className="family-member-name">{name}</span>;
  if (onOpenPerson === undefined) {
    return label;
  }
  return (
    <Button
      variant="link"
      size="sm"
      className="family-member-link"
      aria-label={nls.t('features.targets.open', name)}
      onClick={() => onOpenPerson(personId)}
    >
      {label}
    </Button>
  );
}

/**
 * The full family form: partner and child slots with their relations to the
 * parents, plus the family's facts. One save on the card writes the whole
 * family. The order of the slots is derived by the repository and is not
 * editable here.
 */
export function FamilyEditor({
  draft,
  onChange,
  persons,
  api,
  factCounts,
  notice,
  onOpenFact,
  onOpenPerson,
  onRowsChanged,
}: {
  draft: FamilyDraft;
  onChange: (draft: FamilyDraft) => void;
  persons: NewRecord<PersonRecord>[];
  api: FamilyEditorApi;
  factCounts: ReadonlyMap<string, FactAttachmentCounts>;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
  onOpenFact?: ((factId: string) => void) | undefined;
  /** Opens the person tab of a family member; names stay plain text without it. */
  onOpenPerson?: ((personId: string) => void) | undefined;
  /** Requests a save after a focused row-remove button disappears. */
  onRowsChanged?: (() => void) | undefined;
}) {
  const [facts, setFacts] = useState<FactRecord[]>([]);
  const [newPartnerId, setNewPartnerId] = useState('');
  const [newChildId, setNewChildId] = useState('');

  const set = (patch: Partial<FamilyDraft>) => onChange({ ...draft, ...patch });

  const personById = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);
  const memberIds = new Set([
    ...draft.partnerLinks.map((link) => link.personId),
    ...draft.childLinks.map((link) => link.childId),
  ]);
  const candidates = persons.filter((person) => !memberIds.has(person.id)).sort(comparePersonsByLabel);

  useEffect(() => {
    let cancelled = false;
    void api.getFacts(undefined, draft.id).then((loaded) => {
      if (!cancelled) setFacts(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [draft.id, api, persons]);

  const refreshFacts = async () => {
    const loaded = await api.getFacts(undefined, draft.id);
    setFacts(loaded);
    return loaded;
  };

  const removePartner = (index: number) => {
    const partnerLinks = draft.partnerLinks.filter((_, i) => i !== index);
    const childLinks = remapChildLinksForPartnerChange(
      draft.childLinks,
      draft.partnerLinks.map((link) => link.personId),
      partnerLinks.map((link) => link.personId),
    );
    set({ partnerLinks, childLinks });
    onRowsChanged?.();
  };
  const addPartner = () => {
    if (newPartnerId === '' || draft.partnerLinks.length >= 2) {
      return;
    }
    const partnerLinks = [...draft.partnerLinks, emptyPartnerLinkDraft(newPartnerId)];
    const sortedPartners = sortFamilyLinks(
      {
        id: draft.id,
        partners: partnerLinks.map((link) => link.personId),
        children: draft.childLinks.map((link) => link.childId),
        partnerLinks,
        childLinks: draft.childLinks,
      },
      personById,
    );
    const orderedPartners = sortedPartners.partnerLinks;
    const childLinks = remapChildLinksForPartnerChange(
      draft.childLinks,
      draft.partnerLinks.map((link) => link.personId),
      orderedPartners.map((link) => link.personId),
    );
    const ordered = sortFamilyLinks(
      {
        id: draft.id,
        partners: orderedPartners.map((link) => link.personId),
        children: childLinks.map((link) => link.childId),
        partnerLinks: orderedPartners,
        childLinks,
      },
      personById,
    );
    const next = familyToDraft(ordered);
    onChange({ ...draft, partnerLinks: next.partnerLinks, childLinks: next.childLinks });
    setNewPartnerId('');
    onRowsChanged?.();
  };

  const patchChild = (index: number, values: Partial<ChildLinkDraft>) =>
    set({ childLinks: draft.childLinks.map((link, i) => (i === index ? { ...link, ...values } : link)) });
  const removeChild = (index: number) => {
    set({ childLinks: draft.childLinks.filter((_, i) => i !== index) });
    onRowsChanged?.();
  };
  const addChild = () => {
    if (newChildId === '') {
      return;
    }
    const childLinks = [...draft.childLinks, emptyChildLinkDraft(newChildId)];
    const ordered = sortFamilyLinks(
      {
        id: draft.id,
        partners: draft.partnerLinks.map((link) => link.personId),
        children: childLinks.map((link) => link.childId),
        partnerLinks: draft.partnerLinks,
        childLinks,
      },
      personById,
    );
    const next = familyToDraft(ordered);
    onChange({ ...draft, partnerLinks: next.partnerLinks, childLinks: next.childLinks });
    setNewChildId('');
    onRowsChanged?.();
  };

  const label = familyLabel(
    {
      partners: draft.partnerLinks.map((link) => link.personId),
      children: draft.childLinks.map((link) => link.childId),
    },
    personById,
  );
  const partnerKind = familyPartnerKind(
    draft.partnerLinks.map((link) => link.personId),
    personById,
  );
  const partnerSectionTitle = nls.t(familyPartnerSectionTitleKey(partnerKind));
  const addPartnerLabel = nls.t(familyAddPartnerKey(partnerKind));
  const parentRelationLabels: [ParentRelationLabel, ParentRelationLabel] = [
    parentRelationLabel(0, draft.partnerLinks[0]?.personId, personById, partnerKind),
    parentRelationLabel(1, draft.partnerLinks[1]?.personId, personById, partnerKind),
  ];
  const events = facts.filter((fact) => isEventFactType(fact.type));
  const attributes = facts.filter((fact) => !isEventFactType(fact.type));
  const factSectionProps = {
    owner: { familyId: draft.id },
    refresh: refreshFacts,
    onAddFact: api.addFact,
    onUpdateFact: api.updateFact,
    onDeleteFact: api.deleteFact,
    onOpenFact,
    countsFor: (factId: string) => factCounts.get(factId),
  };

  return (
    <>
      <EntityViewCard
        media={<Users size={20} aria-hidden="true" />}
        title={label}
        subtitle={nls.t('features.sidebar.children', draft.childLinks.length)}
      />
      {notice}

      <SectionCard title={partnerSectionTitle}>
        {draft.partnerLinks.length === 0 && <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText>}
        <RowList>
          {draft.partnerLinks.map((link, index) => (
            <AttachmentRow
              key={link.id}
              value={
                <PersonNameLink
                  personId={link.personId}
                  name={personLabel(personById.get(link.personId))}
                  onOpenPerson={onOpenPerson}
                />
              }
              actions={
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.family.removeMember')}
                  icon={<Unlink size={13} aria-hidden="true" />}
                  onClick={() => removePartner(index)}
                />
              }
            />
          ))}
        </RowList>
        <InlineForm>
          <Select
            value={newPartnerId}
            disabled={draft.partnerLinks.length >= 2}
            onChange={(event) => setNewPartnerId(event.target.value)}
          >
            <option value="">{nls.t('features.tree.family.addMember.none')}</option>
            {candidates.map((person) => (
              <option key={person.id} value={person.id}>
                {personLabel(person)}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            disabled={newPartnerId === '' || draft.partnerLinks.length >= 2}
            onClick={addPartner}
          >
            <Plus size={13} aria-hidden="true" />
            {addPartnerLabel}
          </Button>
        </InlineForm>
      </SectionCard>

      <SectionCard title={nls.t('features.tree.families.children')}>
        {draft.childLinks.length === 0 && <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText>}
        <RowList>
          {draft.childLinks.map((link, index) => (
            <AttachmentRow
              key={link.id}
              value={
                <PersonNameLink
                  personId={link.childId}
                  name={personLabel(personById.get(link.childId))}
                  onOpenPerson={onOpenPerson}
                />
              }
              actions={
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.family.removeMember')}
                  icon={<Unlink size={13} aria-hidden="true" />}
                  onClick={() => removeChild(index)}
                />
              }
            >
              <div className="family-link-details">
                <FieldGrid columns={2}>
                  <Field label={relationLabelText(parentRelationLabels[0])}>
                    <Select
                      value={link.parent1Relation}
                      onChange={(event) => patchChild(index, { parent1Relation: event.target.value })}
                    >
                      {relationOptions(link.parent1Relation)}
                    </Select>
                  </Field>
                  <Field label={relationLabelText(parentRelationLabels[1])}>
                    <Select
                      value={link.parent2Relation}
                      onChange={(event) => patchChild(index, { parent2Relation: event.target.value })}
                    >
                      {relationOptions(link.parent2Relation)}
                    </Select>
                  </Field>
                </FieldGrid>
              </div>
            </AttachmentRow>
          ))}
        </RowList>
        <InlineForm>
          <Select value={newChildId} onChange={(event) => setNewChildId(event.target.value)}>
            <option value="">{nls.t('features.tree.family.addMember.none')}</option>
            {candidates.map((person) => (
              <option key={person.id} value={person.id}>
                {personLabel(person)}
              </option>
            ))}
          </Select>
          <Button variant="secondary" disabled={newChildId === ''} onClick={addChild}>
            <Plus size={13} aria-hidden="true" />
            {nls.t('features.tree.families.addChild')}
          </Button>
        </InlineForm>
      </SectionCard>

      <EventsSection {...factSectionProps} facts={events} />
      <FactsSection {...factSectionProps} facts={attributes} />
    </>
  );
}
