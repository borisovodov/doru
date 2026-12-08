import type { Demo, DemoMeta } from '../../../gallery/types';
import type { PersonRecord } from '@doru/domain';
import { PersonCardView } from './PersonCardView';

const person: PersonRecord = {
  id: 'P1',
  names: [
    {
      id: 'N1',
      pieces: [
        { id: 'N1-GIVN0', kind: 'GIVN' as const, value: 'Ivan', position: 0 },
        { id: 'N1-SURN1', kind: 'SURN' as const, value: 'Ivanov', position: 1 },
      ],
    },
  ],
  sex: 'M',
  facts: [
    {
      id: 'F1',
      personId: 'P1',
      tag: 'BIRT',
      date: { kind: 'exact', component: { year: 1923 } },
    },
    {
      id: 'F2',
      personId: 'P1',
      tag: 'DEAT',
      date: { kind: 'exact', component: { year: 1990 } },
    },
  ],
};

const bareDeath: PersonRecord = {
  id: 'P2',
  names: [
    {
      id: 'N2',
      pieces: [
        { id: 'N2-GIVN', kind: 'GIVN', value: 'Petr', position: 0 },
        { id: 'N2-SURN', kind: 'SURN', value: 'Petrov', position: 1 },
      ],
    },
  ],
  sex: 'M',
  facts: [{ id: 'F3', personId: 'P2', tag: 'DEAT' }],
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

export const HiddenRelativesHint: DemoCase = {
  args: { isFocus: false, selected: false, hint: true },
};
