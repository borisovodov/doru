import type {
  AddressRecord,
  DateKind,
  DateValue,
  FactRecord,
  FamilyRecord,
  PersonName,
  PersonRecord,
} from '@doru/domain';
import { factOf, factYear } from '@doru/domain';

export function displayName(person: PersonRecord | undefined): string {
  if (!person) {
    return '?';
  }
  const name = primaryName(person);
  if (!name) {
    return person.id;
  }
  if (name.full) {
    const cleaned = name.full.replace(/\//g, '').trim();
    if (cleaned) {
      return cleaned;
    }
  }
  const given = name.given;
  const surname = name.surname;
  const filtered = [given, surname].filter((part) => part !== undefined);
  return filtered.length > 0 ? filtered.join(' ') : person.id;
}

/**
 * The name shown for the person: the one carrying the primary flag, or the
 * first name when no name is flagged (the common single-name case).
 */
export function primaryName(person: PersonRecord): PersonName | undefined {
  return person.names.find((name) => name.primary === true) ?? person.names[0];
}

export function initials(person: PersonRecord): string {
  const name = primaryName(person);
  if (!name) {
    return '?';
  }
  if (name.full) {
    const words = name.full.replace(/\//g, '').trim().split(/\s+/).filter(Boolean);
    return words
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  }
  const parts = [name.given, name.surname].filter((part): part is string => part !== undefined);
  if (parts.length === 0) {
    return '?';
  }
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

/** "1923 – 1990 (67)" — the life span, with date-kind marks and the age when both years are known. */
export function lifeSpan(person: PersonRecord): string {
  const birth = factOf(person, 'BIRT');
  const death = factOf(person, 'DEAT');
  const birthPart = birth?.date !== undefined ? formatDate(birth.date) : '';
  const deathPart = death?.date !== undefined ? formatDate(death.date) : '';
  if (birthPart === '' && deathPart === '') {
    return '';
  }
  const span = [birthPart, deathPart].filter((part) => part !== '').join(' – ');
  const birthYear = birth?.date?.component?.year;
  const deathYear = death?.date?.component?.year;
  if (birthYear !== undefined && deathYear !== undefined) {
    const age = deathYear - birthYear;
    if (age >= 0 && age < 130) {
      return `${span} (${age})`;
    }
  }
  return span;
}

/** The life years in the old compact form ("1923 — 1990"). */
export function years(person: PersonRecord): string {
  const parts: string[] = [];
  const birth = factOf(person, 'BIRT');
  if (birth?.date) {
    parts.push(formatDate(birth.date));
  }
  const deathYear = factYear(person, 'DEAT');
  if (deathYear !== undefined) {
    parts.push(`— ${deathYear}`);
  }
  return parts.join(' ');
}

/** The partners of a family as one label: "Ivan Petrov & Maria Sidorova". */
export function familyLabel(family: FamilyRecord, personById: ReadonlyMap<string, PersonRecord>): string {
  const names = family.partners.map((id) => displayName(personById.get(id))).filter((name) => name !== '?');
  if (names.length === 0) {
    return family.children.length > 0 ? `${displayName(personById.get(family.children[0] ?? ''))} …` : family.id;
  }
  return names.join(' & ');
}

const LABEL_SEPARATOR = ' · ';
const ID_SUFFIX_LENGTH = 8;

/**
 * Disambiguates menu or picker labels that would otherwise be identical.
 *
 * Families with the same partners produce the same `familyLabel`, and two
 * parentless families both need the same "Without a partner" text. A first
 * pass appends the children when they exist, otherwise a stable fragment of
 * the family id. A second pass adds the id fragment when the child names still
 * collide (for example two families with identical children).
 */
export function disambiguateLabels(
  families: readonly FamilyRecord[],
  baseLabels: readonly string[],
  personById: ReadonlyMap<string, PersonRecord>,
): string[] {
  const baseCounts = new Map<string, number>();
  for (const label of baseLabels) {
    baseCounts.set(label, (baseCounts.get(label) ?? 0) + 1);
  }

  const labels = families.map((family, index) => {
    const base = baseLabels[index] ?? family.id;
    if ((baseCounts.get(base) ?? 0) < 2) {
      return base;
    }
    const childNames = family.children
      .map((childId) => displayName(personById.get(childId)))
      .filter((name) => name !== '?');
    const suffix = childNames.length > 0 ? childNames.join(', ') : family.id.slice(0, ID_SUFFIX_LENGTH);
    return `${base}${LABEL_SEPARATOR}${suffix}`;
  });

  const labelCounts = new Map<string, number>();
  for (const label of labels) {
    labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  return labels.map((label, index) => {
    const family = families[index];
    if (family === undefined || (labelCounts.get(label) ?? 0) < 2) {
      return label;
    }
    return `${label}${LABEL_SEPARATOR}${family.id.slice(0, ID_SUFFIX_LENGTH)}`;
  });
}

/** The name of the person or family a fact belongs to. */
export function factOwnerName(
  fact: FactRecord,
  personById: Map<string, PersonRecord>,
  familyById: Map<string, FamilyRecord>,
): string {
  if (fact.personId !== undefined) {
    return displayName(personById.get(fact.personId));
  }
  if (fact.familyId !== undefined) {
    const family = familyById.get(fact.familyId);
    return family ? familyLabel(family, personById) : '?';
  }
  return '?';
}

export function formatDate(date: DateValue): string {
  const parts: string[] = [];
  const year = date.component?.year;
  if (year !== undefined) {
    parts.push(`${kindMark(date.kind)}${year}`);
  }
  if (date.kind === 'range' || date.kind === 'period') {
    if (date.end?.year !== undefined) {
      parts.push(`— ${date.end.year}`);
    } else if (date.end !== undefined) {
      parts.push('— ?');
    } else if (date.kind === 'period' && year !== undefined) {
      parts.push('—');
    }
  }
  return parts.join(' ');
}

/** Formats an epoch-ms instant in the user's locale and time zone. */
export function formatTimestamp(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function kindMark(kind: DateKind): string {
  switch (kind) {
    case 'about':
      return '~';
    case 'calculated':
      return 'c. ';
    case 'estimated':
      return 'est. ';
    case 'before':
      return '<';
    case 'after':
      return '>';
    default:
      return '';
  }
}

/** Normalize an address fragment for component comparisons. */
function normalizeAddressFragment(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * The comma- or newline-delimited components of an address payload, plus
 * every consecutive join of those components. Joins matter when a structured
 * value itself contains a comma, as in `Washington, D.C.`.
 */
function addressComponents(payload: string): string[] {
  const parts = payload
    .split(/[,\n]+/)
    .map(normalizeAddressFragment)
    .filter((part) => part !== '');
  const components = new Set<string>();
  for (let start = 0; start < parts.length; start += 1) {
    for (let end = start + 1; end <= parts.length; end += 1) {
      components.add(parts.slice(start, end).join(' '));
    }
  }
  return [...components];
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) {
    return [items.slice()];
  }
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  );
}

/**
 * True when a structured part is already represented by a whole payload
 * component. Components may combine several structured parts, as in
 * `UT 84150 USA`, so permutations of the other parts are checked too. Matching
 * whole components keeps a street `12 New York Avenue` from suppressing the
 * separate `New York` city.
 */
function payloadContainsPart(
  payload: string,
  part: string | undefined,
  structuredParts: ReadonlyArray<string | undefined>,
): boolean {
  if (part === undefined || part.trim() === '') {
    return true;
  }
  const components = new Set(addressComponents(payload));
  const normalizedPart = normalizeAddressFragment(part);
  if (components.has(normalizedPart)) {
    return true;
  }
  const parts = [
    ...new Set(
      structuredParts
        .map((value) => (value === undefined ? '' : normalizeAddressFragment(value)))
        .filter((value) => value !== ''),
    ),
  ];
  for (let mask = 1; mask < 1 << parts.length; mask += 1) {
    const subset = parts.filter((_, index) => (mask & (1 << index)) !== 0);
    for (const permutation of permutations(subset)) {
      if (!permutation.includes(normalizedPart)) {
        continue;
      }
      if (components.has(permutation.join(' '))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * The one-line display form of an address: the formatted payload plus any
 * structured parts the payload does not already contain. Real GEDCOM files
 * often carry only the street in ADDR and put the city/country in CITY/CTRY,
 * so the structured pieces must not be dropped just because a payload exists.
 */
export function formatAddress(address: AddressRecord | undefined): string {
  if (!address) {
    return '';
  }
  const payload = address.address?.trim();
  if (payload === undefined || payload === '') {
    return [address.city, address.state, address.postalCode, address.country]
      .filter((part) => part !== undefined && part.trim() !== '')
      .join(', ');
  }
  const base = payload.replace(/\n+/g, ', ');
  const structured = [address.city, address.state, address.postalCode, address.country];
  const missing = structured.filter(
    (part) => part !== undefined && part !== '' && !payloadContainsPart(base, part, structured),
  );
  return [base, ...missing].join(', ');
}
