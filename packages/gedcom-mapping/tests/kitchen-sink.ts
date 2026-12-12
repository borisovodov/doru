import type { RepoFixture } from './helpers';

/**
 * A kitchen-sink tree: every entity kind with as many optional fields as
 * possible. Exporting and re-importing it exercises the GEDCOM builders and
 * the importer across the full model, not just the happy paths.
 */
export function buildKitchenSinkTree(fixture: RepoFixture): void {
  const repo = fixture.repo;

  // Places and addresses.
  repo.insertPlace({ id: 'PL2', place: 'Russia' });
  repo.insertPlace({
    id: 'PL1',
    latitude: 55.7558,
    longitude: -37.6173,
    place: 'Moscow',
    country: 'Russia',
  });
  repo.insertAddress({
    id: 'AD1',
    address: '12 Archive Lane\nBuilding 3',
    city: 'Moscow',
    state: 'Moscow Oblast',
    postalCode: '101000',
    country: 'Russia',
  });

  repo.insertPerson({
    id: 'P2',
    sex: 'F',
    names: [
      {
        id: 'N4',
        givenName: 'Maria',
        surname: 'Ivanova',
      },
    ],
    facts: [],
  });
  repo.insertPerson({ id: 'P3', sex: 'U', names: [], facts: [] });

  // Persons with rich names and facts.
  repo.insertPerson({
    id: 'P1',
    sex: 'M',
    names: [
      {
        id: 'N1',
        type: 'birth',
        namePrefix: 'Dr.',
        givenName: 'Ivan',
        nickname: 'Vanya',
        surnamePrefix: 'von',
        surname: 'Petrov',
        nameSuffix: 'Jr.',
      },
      {
        id: 'N2',
        type: 'aka',
        givenName: 'Johnny',
      },
      {
        id: 'N3',
        type: 'religious',
        givenName: 'Zed',
      },
    ],
    facts: [
      {
        id: 'B1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact', component: { year: 1923, month: 'MAR', day: 12 } },
        placeId: 'PL1',
        addressId: 'AD1',
        agency: 'registry',
        religiousAffiliation: 'orthodox',
        cause: 'none',
      },
      { id: 'O1', personId: 'P1', type: 'OCCU', value: 'Engineer' },
      { id: 'X1', personId: 'P1', type: 'EDUC', value: 'University' },
      { id: 'E1', personId: 'P1', type: 'GRAD', value: 'Order of Lenin' },
      { id: 'A1', personId: 'P1', type: 'NATI', value: 'Russian' },
      { id: 'N1F', personId: 'P1', type: 'MARR', negation: true, date: { kind: 'exact', component: { year: 1950 } } },
      {
        id: 'R1',
        personId: 'P1',
        type: 'RESI',
        date: { kind: 'range', component: { year: 1900 }, end: { year: 1905 } },
      },
      { id: 'T1', personId: 'P1', type: 'BURI', date: { kind: 'after', component: { year: 1945 } } },
      {
        id: 'J1',
        personId: 'P1',
        type: 'CHR',
        date: { kind: 'calculated', calendar: 'julian', component: { year: 1826, month: 'JAN', day: 3 } },
      },
      { id: 'B2', personId: 'P1', type: 'DEAT', date: { kind: 'before', component: { year: 1990 } } },
    ],
  });

  // Family with links and facts.
  repo.insertFamily({
    id: 'F1',
    partners: ['P1', 'P2'],
    children: ['P3'],
    partnerLinks: [
      { id: 'FP1', personId: 'P1', phrase: 'first' },
      { id: 'FP2', personId: 'P2' },
    ],
    childLinks: [
      {
        id: 'FC1',
        childId: 'P3',
        pedigree: 'adopted',
        pedigreePhrase: 'by decree',
        status: 'proven',
        fatherRelation: 'adoptive',
        motherRelation: 'birth',
      },
    ],
  });
  repo.insertFact({
    id: 'M1',
    familyId: 'F1',
    type: 'MARR',
    date: { kind: 'exact', component: { year: 1945 } },
    placeId: 'PL1',
  });
  repo.insertFact({ id: 'FAM1', familyId: 'F1', type: 'RESI', value: 'Met at the factory' });
  repo.insertFact({ id: 'FAM2', familyId: 'F1', type: 'DIV', negation: true });

  // Sources and repositories.
  repo.insertRepository({ id: 'RP1', name: 'State Archive', addressId: 'AD1' });
  repo.insertSource({
    id: 'S1',
    title: 'Parish register',
    abbreviation: 'PR',
    author: 'Church',
    publication: 'Diocese',
    publicationDate: { kind: 'exact', component: { year: 1920 } },
    publicationPlace: 'Moscow',
    agency: 'state',
    repositoryId: 'RP1',
    text: 'A note about the source',
  });

  // Citations with every detail.
  repo.insertCitation({
    id: 'C1',
    sourceId: 'S1',
    targetType: 'person',
    targetId: 'P1',
    page: 'p. 5',
    quality: 3,
    text: 'citation text',
  });

  // Notes: one per target (shared GEDCOM notes are copied on import).
  repo.insertNote({
    id: 'NN1',
    text: 'inline note',
    targetType: 'person',
    targetId: 'P1',
  });
  repo.insertNote({
    id: 'NN2',
    text: 'shared note',
    targetType: 'person',
    targetId: 'P2',
  });

  // Media.
  repo.insertMedia({
    id: 'M1',
    path: 'media/photo.jpg',
    title: 'Portrait',
    targetType: 'person',
    targetId: 'P1',
  });

  // Contacts.
  repo.insertContact({ id: 'CT1', targetType: 'person', targetId: 'P1', kind: 'email', value: 'ivan@example.org' });
  repo.insertContact({ id: 'CT2', targetType: 'person', targetId: 'P1', kind: 'phone', value: '+7 000' });
  repo.insertContact({ id: 'CT3', targetType: 'person', targetId: 'P1', kind: 'fax', value: '+7 001' });
  repo.insertContact({ id: 'CT4', targetType: 'person', targetId: 'P1', kind: 'url', value: 'https://ivan.example' });
  repo.insertContact({ id: 'CT5', targetType: 'person', targetId: 'P1', kind: 'other', value: 'unused' });

  // Tasks: free-standing and attached.
  repo.insertTask({
    id: 'TD1',
    text: 'Order the birth record',
    targets: [],
    priority: 'high',
    status: 'closed',
    createdAt: new Date(2026, 0, 1).getTime(),
    remindAt: new Date(2026, 1, 3).getTime(),
  });
  repo.insertTask({
    id: 'TD2',
    text: 'Visit the cemetery',
    targets: [{ id: 'TL2', taskId: 'TD2', targetType: 'person', targetId: 'P1' }],
  });
}
