import { useState } from 'react';
import type { Demo, DemoMeta } from '../../../gallery/types';
import type { FactRecord, FamilyRecord, PersonRecord, PlaceRecord, NewRecord } from '@doru/domain';
import { EventsSection } from '../fact/EventsSection';
import { FactsSection } from '../fact/FactsSection';
import { FamilySection } from '../family/FamilySection';
import { FactFields } from '../fact/FactFields';
import { CitationEditor } from '../citation/CitationEditor';
import { emptyFactDraft, factDraftToRecord, factToDraft, type FactDraft } from '../fact/factDraft';
import { SectionCard } from '../../patterns/section-card/SectionCard';

const meta = {
  title: 'Domain/Person sections',
} satisfies DemoMeta;

export default meta;
type DemoCase = Demo;

const noop = async () => undefined;

const persons: NewRecord<PersonRecord>[] = [
  {
    id: 'P1',
    names: [
      {
        id: 'N1',
        givenName: 'Ivan',
        surname: 'Ivanov',
      },
    ],
    sex: 'M',
    facts: [],
  },
  {
    id: 'P2',
    names: [
      {
        id: 'N2',
        givenName: 'Maria',
        surname: 'Ivanova',
      },
    ],
    sex: 'F',
    facts: [],
  },
  {
    id: 'P3',
    names: [
      {
        id: 'N3',
        givenName: 'Petr',
        surname: 'Ivanov',
      },
    ],
    sex: 'M',
    facts: [],
  },
];

const places: NewRecord<PlaceRecord>[] = [{ id: 'PL1', place: 'Nikolskoye, Kostroma' }];

const family: NewRecord<FamilyRecord> = { id: 'F1', partners: ['P1', 'P2'], children: ['P3'] };

const marriage: FactRecord = {
  id: 'M1',
  familyId: 'F1',
  type: 'MARR',
  date: { kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 } },
  placeId: 'PL1',
};

const familyFacts = async (_personId?: string, familyId?: string) => (familyId === 'F1' ? [marriage] : []);

const birth: FactRecord = {
  id: 'B1',
  personId: 'P1',
  type: 'BIRT',
  date: { kind: 'exact', component: { year: 1890, month: 'MAR', day: 4 } },
  placeId: 'PL1',
};

const occupation: FactRecord = {
  id: 'O1',
  personId: 'P1',
  type: 'OCCU',
  value: 'Teacher',
  date: { kind: 'exact', component: { year: 1912 } },
};

const demoCounts = () => ({ notes: 1, sources: 2, media: 3, contacts: 1, tasks: 1 });

export const Events: DemoCase = {
  render: () => (
    <EventsSection
      owner={{ personId: 'P1' }}
      facts={[birth]}
      refresh={async () => []}
      onAddFact={noop}
      onUpdateFact={noop}
      onDeleteFact={noop}
      countsFor={demoCounts}
    />
  ),
};

export const Facts: DemoCase = {
  render: () => (
    <FactsSection
      owner={{ personId: 'P1' }}
      facts={[occupation]}
      refresh={async () => []}
      onAddFact={noop}
      onUpdateFact={noop}
      onDeleteFact={noop}
      countsFor={demoCounts}
    />
  ),
};

export const Families: DemoCase = {
  render: () => (
    <FamilySection
      personId="P1"
      persons={persons}
      families={[family]}
      places={places}
      refresh={noop}
      onAddFamily={noop}
      onUpdateFamily={noop}
      onDeleteFamily={noop}
      getFacts={familyFacts}
      onAddFact={noop}
      onDeleteFact={noop}
    />
  ),
};

const fact = factDraftToRecord({ ...emptyFactDraft({ personId: 'P1' }), type: 'BIRT' });

function FactFormDemo() {
  const [draft, setDraft] = useState<FactDraft>(() => factToDraft(fact));
  return (
    <SectionCard title="Details">
      <FactFields
        draft={draft}
        onChange={setDraft}
        persons={[]}
        families={[]}
        places={[]}
        placeApi={{ addPlace: noop }}
        onOpenPlace={() => undefined}
      />
    </SectionCard>
  );
}

export const FactForm: DemoCase = {
  render: () => <FactFormDemo />,
};

export const CitationForm: DemoCase = {
  render: () => (
    <CitationEditor
      citation={{ id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1', page: '12' }}
      onSave={noop}
      onCancel={() => undefined}
    />
  ),
};
