import type { Demo, DemoMeta } from '../../../gallery/types';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { PersonCardView } from './PersonCardView';

const person: NewRecord<PersonRecord> = {
  id: 'P1',
  names: [
    {
      id: 'N1',
      givenName: 'Ivan',
      surname: 'Ivanov',
    },
  ],
  sex: 'M',
  facts: [
    {
      id: 'F1',
      personId: 'P1',
      type: 'BIRT',
      date: { kind: 'exact', component: { year: 1923 } },
    },
    {
      id: 'F2',
      personId: 'P1',
      type: 'DEAT',
      date: { kind: 'exact', component: { year: 1990 } },
    },
  ],
};

const bareDeath: NewRecord<PersonRecord> = {
  id: 'P2',
  names: [
    {
      id: 'N2',
      givenName: 'Petr',
      surname: 'Petrov',
    },
  ],
  sex: 'M',
  facts: [{ id: 'F3', personId: 'P2', type: 'DEAT' }],
};

const longName: NewRecord<PersonRecord> = {
  id: 'P3',
  names: [
    {
      id: 'N3',
      givenName: 'Aleksandra Vladimirovna',
      surname: 'Romanova-Konstantinopolskaya',
    },
  ],
  sex: 'F',
  facts: [
    {
      id: 'F4',
      personId: 'P3',
      type: 'BIRT',
      date: { kind: 'exact', component: { year: 1898 } },
    },
    {
      id: 'F5',
      personId: 'P3',
      type: 'DEAT',
      date: { kind: 'exact', component: { year: 1974 } },
    },
  ],
};

const meta = {
  title: 'Domain/PersonCardView',
  component: PersonCardView,
  args: {
    person,
    line: 'paternal',
    isFocus: true,
    counts: { notes: 2, sources: 1, media: 3 },
    selected: true,
  },
} satisfies DemoMeta<typeof PersonCardView>;

export default meta;
type DemoCase = Demo;

export const Default: DemoCase = {};

export const Deceased: DemoCase = {
  args: { isFocus: false, selected: false },
};

export const DeceasedWithoutDates: DemoCase = {
  args: { person: bareDeath, isFocus: false, selected: false },
};

export const LongName: DemoCase = {
  args: { person: longName, isFocus: false, selected: false },
};
