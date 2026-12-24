import { Button } from '../../atoms/button/Button';
import { Chip } from '../../atoms/display/Chip';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { useEffect, useState } from 'react';
import { Trash2, Unlink } from 'lucide-react';
import type { FactRecord, FamilyRecord, NewRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { foldCase, parentFamilyRank } from '@doru/domain';
import { nls } from '../../nls';
import { DateEditor } from '../date/DateEditor';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Input } from '../../atoms/form/Input';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { Subcard } from '../../patterns/subcard/Subcard';
import { emptyDate, fromDateDraft, type DateDraft } from '../person/draft';
import { formatDate } from '../format/format';
import { comparePersonsByLabel, personLabel, placeLabel } from '../labels';
import { emptyChildLinkDraft, emptyPartnerLinkDraft, familyDraftToRecord, familyToDraft } from './familyDraft';
import { familyAddPartnerKey, familyPartnerKind } from './familyTerms';
import './FamilySection.css';

interface FamilySectionProps {
  personId: string;
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  places: NewRecord<PlaceRecord>[];
  refresh: () => Promise<void>;
  onAddFamily: (family: NewRecord<FamilyRecord>) => Promise<void>;
  onUpdateFamily: (before: NewRecord<FamilyRecord>, after: NewRecord<FamilyRecord>) => Promise<void>;
  onDeleteFamily: (family: NewRecord<FamilyRecord>) => Promise<void>;
  getFacts: (personId?: string, familyId?: string) => Promise<FactRecord[]>;
  onAddFact: (fact: FactRecord) => Promise<void>;
  onDeleteFact: (fact: FactRecord) => Promise<void>;
}

export function FamilySection({
  personId,
  persons,
  families,
  places,
  refresh,
  onAddFamily,
  onUpdateFamily,
  onDeleteFamily,
  getFacts,
  onAddFact,
  onDeleteFact,
}: FamilySectionProps) {
  const asChild = families
    .filter((family) => family.children.includes(personId))
    .sort((left, right) => parentFamilyRank(left, personId) - parentFamilyRank(right, personId));
  const asParent = families.filter((family) => family.partners.includes(personId));
  const personById = new Map(persons.map((person) => [person.id, person]));
  const addFamilyPartnerLabel = nls.t(familyAddPartnerKey(familyPartnerKind([personId], personById)));

  const addFamily = async (kind: 'child' | 'parent') => {
    await onAddFamily({
      id: crypto.randomUUID(),
      partners: kind === 'parent' ? [personId] : [],
      children: kind === 'child' ? [personId] : [],
    });
    await refresh();
  };

  const removeMember = async (family: NewRecord<FamilyRecord>, memberId: string) => {
    const draft = familyToDraft(family);
    draft.partnerLinks = draft.partnerLinks.filter((link) => link.personId !== memberId);
    draft.childLinks = draft.childLinks.filter((link) => link.childId !== memberId);
    await onUpdateFamily(family, familyDraftToRecord(draft));
    await refresh();
  };

  const addMember = async (family: NewRecord<FamilyRecord>, role: 'parent' | 'child', memberId: string) => {
    const draft = familyToDraft(family);
    if (role === 'parent') {
      if (draft.partnerLinks.length >= 2) {
        return;
      }
      draft.partnerLinks.push(emptyPartnerLinkDraft(memberId));
    } else {
      draft.childLinks.push(emptyChildLinkDraft(memberId));
    }
    await onUpdateFamily(family, familyDraftToRecord(draft));
    await refresh();
  };

  const deleteFamily = async (family: NewRecord<FamilyRecord>) => {
    await onDeleteFamily(family);
    await refresh();
  };

  const cardProps = (family: NewRecord<FamilyRecord>) => ({
    family,
    personId,
    persons,
    places,
    onRemoveMember: (memberId: string) => void removeMember(family, memberId),
    onAddMember: (role: 'parent' | 'child', memberId: string) => void addMember(family, role, memberId),
    onDelete: () => void deleteFamily(family),
    getFacts,
    onAddFact,
    onDeleteFact,
  });

  return (
    <SectionCard title={nls.t('features.tree.families.title')}>
      {asChild.length === 0 && asParent.length === 0 && <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText>}
      {asChild.map((family) => (
        <FamilyCard key={family.id} {...cardProps(family)} />
      ))}
      {asParent.map((family) => (
        <FamilyCard key={family.id} {...cardProps(family)} />
      ))}
      <div className="family-add">
        <Button variant="secondary" onClick={() => void addFamily('child')}>
          {nls.t('features.tree.families.addParents')}
        </Button>
        <Button variant="secondary" onClick={() => void addFamily('parent')}>
          {addFamilyPartnerLabel}
        </Button>
      </div>
    </SectionCard>
  );
}

function FamilyCard({
  family,
  personId,
  persons,
  places,
  onRemoveMember,
  onAddMember,
  onDelete,
  getFacts,
  onAddFact,
  onDeleteFact,
}: {
  family: NewRecord<FamilyRecord>;
  personId: string;
  persons: NewRecord<PersonRecord>[];
  places: NewRecord<PlaceRecord>[];
  onRemoveMember: (memberId: string) => void;
  onAddMember: (role: 'parent' | 'child', memberId: string) => void;
  onDelete: () => void;
  getFacts: (personId?: string, familyId?: string) => Promise<FactRecord[]>;
  onAddFact: (fact: FactRecord) => Promise<void>;
  onDeleteFact: (fact: FactRecord) => Promise<void>;
}) {
  const [familyFacts, setFamilyFacts] = useState<FactRecord[]>([]);
  const [marriageDate, setMarriageDate] = useState<DateDraft>(() => emptyDate());
  const personById = new Map(persons.map((person) => [person.id, person]));
  const addPartnerPlaceholder = nls.t(familyAddPartnerKey(familyPartnerKind(family.partners, personById)));
  const placeSuffix = (placeId: string | undefined): string => {
    if (placeId === undefined) {
      return '';
    }
    const linked = places.find((place) => place.id === placeId);
    return ` — ${placeLabel(linked)}`;
  };

  useEffect(() => {
    let cancelled = false;
    void getFacts(undefined, family.id).then((loaded) => {
      if (!cancelled) setFamilyFacts(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [family.id, getFacts]);

  const addMarriage = async () => {
    const date = fromDateDraft(marriageDate);
    await onAddFact({ id: crypto.randomUUID(), familyId: family.id, type: 'MARR', date });
    setMarriageDate(emptyDate());
    setFamilyFacts(await getFacts(undefined, family.id));
  };

  const removeFact = async (fact: FactRecord) => {
    await onDeleteFact(fact);
    setFamilyFacts(await getFacts(undefined, family.id));
  };

  return (
    <Subcard>
      <div className="family-members">
        {family.partners
          .filter((id) => id !== personId)
          .map((partnerId) => (
            <Chip key={partnerId} variant="raised" wrap className="family-chip">
              <span className="family-chip-label">
                {personLabel(persons.find((person) => person.id === partnerId))}
              </span>
              <IconButton
                size="sm"
                label={nls.t('features.tree.family.removeMember')}
                icon={<Unlink size={12} aria-hidden="true" />}
                onClick={() => onRemoveMember(partnerId)}
              />
            </Chip>
          ))}
        {family.children.map((childId) => (
          <Chip key={childId} variant="accent" wrap className="family-chip">
            <span className="family-chip-label">{personLabel(persons.find((person) => person.id === childId))}</span>
            <IconButton
              size="sm"
              label={nls.t('features.tree.family.removeMember')}
              icon={<Unlink size={12} aria-hidden="true" />}
              onClick={() => onRemoveMember(childId)}
            />
          </Chip>
        ))}
        {family.partners.length < 2 ? (
          <PersonPicker
            persons={persons}
            exclude={[...family.partners, ...family.children]}
            placeholder={addPartnerPlaceholder}
            onPick={(memberId) => onAddMember('parent', memberId)}
          />
        ) : null}
        <PersonPicker
          persons={persons}
          exclude={[...family.partners, ...family.children]}
          placeholder={nls.t('features.tree.families.addChild')}
          onPick={(memberId) => onAddMember('child', memberId)}
        />
      </div>
      <div className="family-events">
        <span className="family-events-label">{nls.t('features.tree.families.marriage')}</span>
        {familyFacts.map((fact) => (
          <Chip key={fact.id} variant="raised" wrap className="family-chip">
            <span className="family-chip-label">
              {fact.date ? formatDate(fact.date) : ''}
              {placeSuffix(fact.placeId)}
            </span>
            <IconButton
              size="sm"
              label={nls.t('features.tree.events.remove')}
              icon={<Trash2 size={12} aria-hidden="true" />}
              onClick={() => void removeFact(fact)}
            />
          </Chip>
        ))}
        <div className="family-event-form">
          <div className="family-event-date">
            <DateEditor label="" value={marriageDate} onChange={setMarriageDate} />
          </div>
          <Button variant="secondary" onClick={() => void addMarriage()}>
            {nls.t('features.tree.events.add')}
          </Button>
        </div>
      </div>
      <div className="family-actions">
        <Button variant="danger" size="sm" onClick={onDelete}>
          {nls.t('features.tree.families.delete')}
        </Button>
      </div>
    </Subcard>
  );
}

function PersonPicker({
  persons,
  exclude,
  placeholder,
  onPick,
}: {
  persons: NewRecord<PersonRecord>[];
  exclude: string[];
  placeholder: string;
  onPick: (personId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const needle = foldCase(query.trim());
  const candidates = [...persons]
    .filter((person) => !exclude.includes(person.id))
    .filter((person) => !needle || foldCase(personLabel(person)).includes(needle))
    .sort(comparePersonsByLabel)
    .slice(0, 8);

  return (
    <div className="person-picker">
      <Input
        value={query}
        placeholder={placeholder}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && candidates.length > 0 && (
        <ul className="person-picker-list">
          {candidates.map((person) => (
            <li
              key={person.id}
              onMouseDown={() => {
                onPick(person.id);
                setQuery('');
                setOpen(false);
              }}
            >
              {personLabel(person)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
