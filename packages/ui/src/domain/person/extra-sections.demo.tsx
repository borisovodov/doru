import type { Demo, DemoMeta } from '../../../gallery/types';
import type { FactRecord, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { FactsSection } from '../fact/FactsSection';
import { FamilySection } from '../family/FamilySection';
import { FactEditor } from '../fact/FactEditor';
import { CitationEditor } from '../citation/CitationEditor';
import { emptyFactDraft, factDraftToRecord } from '../fact/factDraft';

const meta = {
  title: 'Domain/Person sections',
} satisfies DemoMeta;

export default meta;
type DemoCase = Demo;

const noop = async () => undefined;

const persons: PersonRecord[] = [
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

const places: PlaceRecord[] = [{ id: 'PL1', place: 'Nikolskoye, Kostroma' }];

const family: FamilyRecord = { id: 'F1', partners: ['P1', 'P2'], children: ['P3'] };

const marriage: FactRecord = {
  id: 'M1',
  familyId: 'F1',
  type: 'MARR',
  date: { kind: 'exact', component: { year: 1900, month: 'MAY', day: 12 } },
  placeId: 'PL1',
};

const familyFacts = async (_personId?: string, familyId?: string) => (familyId === 'F1' ? [marriage] : []);

export const Facts: DemoCase = {
  render: () => (
    <FactsSection
      owner={{ personId: 'P1' }}
      events={[]}
      persons={[]}
      families={[]}
      places={[]}
      placeApi={{ addPlace: noop, updateFactWithPlace: noop }}
      addresses={[]}
      refresh={async () => []}
      onAddFact={noop}
      onUpdateFact={noop}
      onDeleteFact={noop}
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

export const FactForm: DemoCase = {
  render: () => (
    <FactEditor
      fact={fact}
      persons={[]}
      families={[]}
      places={[]}
      placeApi={{ addPlace: noop }}
      addresses={[]}
      onSave={noop}
      onCancel={() => undefined}
      onDelete={noop}
    />
  ),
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
