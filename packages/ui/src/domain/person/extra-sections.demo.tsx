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
        pieces: [
          { id: 'N1-GIVN', kind: 'GIVN', value: 'Ivan', position: 0 },
          { id: 'N1-SURN', kind: 'SURN', value: 'Ivanov', position: 1 },
        ],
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
        pieces: [
          { id: 'N2-GIVN', kind: 'GIVN', value: 'Maria', position: 0 },
          { id: 'N2-SURN', kind: 'SURN', value: 'Ivanova', position: 1 },
        ],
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
        pieces: [
          { id: 'N3-GIVN', kind: 'GIVN', value: 'Petr', position: 0 },
          { id: 'N3-SURN', kind: 'SURN', value: 'Ivanov', position: 1 },
        ],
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
  tag: 'MARR',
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

const fact = factDraftToRecord({ ...emptyFactDraft({ personId: 'P1' }), tag: 'BIRT' });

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
