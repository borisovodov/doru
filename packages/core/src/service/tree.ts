import type {
  AddressRecord,
  AttachmentsSnapshot,
  CitationDetails,
  CitationRecord,
  ContactRecord,
  DateComponent,
  DateSortKey,
  DateValue,
  FactRecord,
  FactType,
  FamilyChildLink,
  FamilyPartnerLink,
  FamilyRecord,
  FamilyTarget,
  MediaLinkRecord,
  MediaRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonCounts,
  PersonRecord,
  PlaceRecord,
  RelativeIntent,
  RelativeRelation,
  RepositoryRecord,
  Sex,
  SourceRecord,
  TargetRef,
  TaskRecord,
  TaskTargetLink,
  TreeStats,
  UndoRedoState,
} from '@doru/domain';
import {
  FAMILY_RELATION_TYPES,
  assertValidDateValue,
  compareDateSortKeys,
  dateSortKey,
  foldCase,
  isCitationQuality,
  isEventFactType,
  isFactTypeForOwner,
  isVisibleMedia,
  namePayload,
  normalizeTaskPriority,
  normalizeTaskStatus,
  sortFamilyLinks,
  stampNewRecord,
  stampRecordEdit,
  stampStoredRecord,
} from '@doru/domain';
import { isAttachmentTargetAllowed, type AttachmentTargetKind } from '@doru/domain';
import {
  addAddressOp,
  addContactOp,
  addFactOp,
  addFamilyOp,
  addMediaOp,
  updateMediaOp,
  updateMediaLinkOp,
  updateMediaLinksOp,
  addNoteOp,
  addPersonOp,
  addPlaceOp,
  addRelativeOp,
  addRepositoryOp,
  addSourceOp,
  addTaskLinkOp,
  addTaskOp,
  attachCitationOp,
  attachCitationsOp,
  attachMediaLinksOp,
  attachMediaOp,
  composeOps,
  deleteAddressOp,
  deleteContactOp,
  updateContactOp,
  deleteFactOp,
  deleteFamilyOp,
  deleteMediaOp,
  deleteNoteOp,
  deletePersonOp,
  deletePlaceOp,
  deleteRepositoryOp,
  setFactPlaceOp,
  deleteSourceOp,
  deleteTaskLinkOp,
  deleteTaskOp,
  detachCitationOp,
  detachMediaOp,
  updateAddressOp,
  updateCitationOp,
  updateFactOp,
  updateFamilyOp,
  updateNoteOp,
  updatePersonOp,
  updatePlaceOp,
  updateRepositoryOp,
  updateSourceOp,
  updateTaskOp,
  sameRecord,
  type FactOwnerStamp,
  type NestedAttachments,
  type Op,
  type OpQueue,
  type PersonQuery,
  type TreeRepository,
} from '@doru/store';

/** A family link would make a person their own ancestor. */
export class ParentCycleError extends Error {
  readonly code = 'parent-cycle';

  constructor(
    readonly childId: string,
    readonly parentId: string,
  ) {
    super(`Linking ${childId} as a child of ${parentId} would create a parent cycle`);
    this.name = 'ParentCycleError';
  }
}

/**
 * The attachment target policy is the single source of truth for which link
 * families may point at which records. This guard keeps the IPC and agent
 * paths consistent with the UI, which derives section visibility and picker
 * lists from the same sets.
 */
function assertTargetAllowed(kind: AttachmentTargetKind, targetType: string): void {
  if (!isAttachmentTargetAllowed(kind, targetType)) {
    throw new Error(`A ${kind} cannot target a ${targetType}.`);
  }
}

/** A family already has its two partner slots filled. */
export class FamilyPartnerLimitError extends Error {
  readonly code = 'family-partner-limit';

  constructor(readonly familyId: string) {
    super(`Family ${familyId} already has two partners`);
    this.name = 'FamilyPartnerLimitError';
  }
}

/** The stored quality is a closed 0–3 scale; reject non-standard values at the IPC boundary. */
function assertCitationQuality(quality: number | undefined): void {
  if (quality !== undefined && !isCitationQuality(quality)) {
    throw new Error(`Citation quality must be one of 0, 1, 2, 3; got ${quality}.`);
  }
}

/**
 * Compares record content while ignoring the operational timestamps. An
 * autosave that leaves every field unchanged must not move `updatedAt` or
 * create an undo entry.
 */
function sameRecordContent<T extends object>(left: T, right: T): boolean {
  const { createdAt: _leftCreatedAt, updatedAt: _leftUpdatedAt, ...leftContent } = left as Record<string, unknown>;
  const { createdAt: _rightCreatedAt, updatedAt: _rightUpdatedAt, ...rightContent } = right as Record<string, unknown>;
  return JSON.stringify(leftContent) === JSON.stringify(rightContent);
}

/**
 * Person content comparison that ignores the order of the name rows. Names
 * are an unordered set: the repository derives their canonical order on read,
 * so a pure reorder must not create an undo step or move `updatedAt`.
 */
function samePersonContent(left: PersonRecord, right: NewRecord<PersonRecord>): boolean {
  const { names: leftNames, createdAt: _leftCreatedAt, updatedAt: _leftUpdatedAt, ...leftContent } = left;
  const { names: rightNames, createdAt: _rightCreatedAt, updatedAt: _rightUpdatedAt, ...rightContent } = right;
  if (JSON.stringify(leftContent) !== JSON.stringify(rightContent) || leftNames.length !== rightNames.length) {
    return false;
  }
  const rightById = new Map(rightNames.map((name) => [name.id, name]));
  return leftNames.every((name) => {
    const other = rightById.get(name.id);
    return other !== undefined && JSON.stringify(name) === JSON.stringify(other);
  });
}

export interface PersonFactQuery {
  search?: string | undefined;
  sex?: Sex | undefined;
  factType?: FactType | undefined;
  factValue?: string | undefined;
  dateBefore?: DateValue | undefined;
  dateAfter?: DateValue | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

interface PersonFactMatch {
  person: PersonRecord;
  /** Matching person facts in storage order (empty when no fact filters were applied). */
  facts: FactRecord[];
}

export interface PersonFactSearchResult {
  matches: PersonFactMatch[];
  hasMore: boolean;
}

export interface FamilyChildRelationEditInput {
  childId: string;
  parentId: string;
  relation: string | null;
}

interface FamilyPartnerRemoval {
  personId: string;
  linkId: string;
}

interface FamilyChildRemoval {
  childId: string;
  linkId: string;
}

export interface FamilyMembershipEdit {
  removePartners?: readonly FamilyPartnerRemoval[] | undefined;
  removeChildren?: readonly FamilyChildRemoval[] | undefined;
  childRelations?: readonly FamilyChildRelationEditInput[] | undefined;
}

const JULIAN_MONTH_LENGTHS: Readonly<Record<string, number>> = {
  JAN: 31,
  FEB: 28,
  MAR: 31,
  APR: 30,
  MAY: 31,
  JUN: 30,
  JUL: 31,
  AUG: 31,
  SEP: 30,
  OCT: 31,
  NOV: 30,
  DEC: 31,
};

/**
 * A partial Julian date compares on its native fields for display order, but
 * filters compare it on the Gregorian chronology like full Julian dates.
 */
function julianPartialBoundary(
  component: DateComponent,
  kind: DateValue['kind'],
  side: 'start' | 'end',
): DateSortKey | undefined {
  if (component.year === undefined || component.day !== undefined || kind === 'after') {
    return undefined;
  }
  let month: string;
  let day: number;
  if (component.month === undefined) {
    month = side === 'start' ? 'JAN' : 'DEC';
    day = side === 'start' ? 1 : 31;
  } else {
    const upper = component.month.toUpperCase();
    const base = JULIAN_MONTH_LENGTHS[upper];
    if (base === undefined) {
      return undefined;
    }
    const max = upper === 'FEB' && component.year % 4 === 0 ? 29 : base;
    month = upper;
    day = side === 'start' ? 1 : max;
  }
  return dateSortKey({
    kind,
    calendar: 'julian',
    component: { year: component.year, month, day },
  });
}

function factDateRange(date: DateValue | undefined): { start?: DateSortKey; end?: DateSortKey } {
  if (date === undefined) {
    return {};
  }
  const primary = date.component?.year !== undefined ? date.component : date.end !== undefined ? date.end : undefined;
  let start = dateSortKey(date);
  if (date.calendar === 'julian' && primary !== undefined) {
    const boundary = julianPartialBoundary(primary, date.kind, 'start');
    if (boundary !== undefined) {
      start = boundary;
    }
  }
  let end = start;
  if (date.end !== undefined) {
    let endKey = dateSortKey({
      kind: 'exact',
      component: date.end,
      ...(date.calendar !== undefined ? { calendar: date.calendar } : {}),
    });
    if (date.calendar === 'julian') {
      const boundary = julianPartialBoundary(date.end, 'exact', 'end');
      if (boundary !== undefined) {
        endKey = boundary;
      }
    }
    if (endKey !== undefined) {
      end = endKey;
    }
  } else if (
    date.calendar === 'julian' &&
    primary !== undefined &&
    (date.kind === 'exact' || date.kind === 'about' || date.kind === 'calculated' || date.kind === 'estimated')
  ) {
    const boundary = julianPartialBoundary(primary, date.kind, 'end');
    if (boundary !== undefined) {
      end = boundary;
    }
  }
  return {
    ...(start !== undefined ? { start } : {}),
    ...(end !== undefined ? { end } : {}),
  };
}

/** A bare-year filter bound covers the whole year: start for "before", end for "after". */
function dateFilterBound(date: DateValue, side: 'before' | 'after'): DateSortKey | undefined {
  const component = date.component ?? date.end;
  if (component === undefined || component.year === undefined) {
    return undefined;
  }
  if (component.month === undefined) {
    const calendar = date.calendar;
    if (calendar === undefined || calendar === '' || calendar === 'gregorian') {
      return side === 'before'
        ? { year: component.year, month: 1, day: 1, bound: 1 }
        : { year: component.year, month: 12, day: 31, bound: 1 };
    }
    // Build a real first/last day in the requested calendar and let the
    // shared sort-key conversion (notably Julian -> Gregorian) place it.
    const boundary =
      calendar === 'french_republican'
        ? side === 'before'
          ? { month: 'VEND', day: 1 }
          : { month: 'COMP', day: 6 }
        : calendar === 'hebrew'
          ? side === 'before'
            ? { month: 'TSH', day: 1 }
            : { month: 'ELL', day: 30 }
          : side === 'before'
            ? { month: 'JAN', day: 1 }
            : { month: 'DEC', day: 31 };
    return dateSortKey({ kind: 'exact', calendar, component: { year: component.year, ...boundary } });
  }
  if (date.calendar === 'julian' && component.day === undefined) {
    const boundary = julianPartialBoundary(component, date.kind, side === 'before' ? 'start' : 'end');
    if (boundary !== undefined) {
      return boundary;
    }
  }
  return dateSortKey(date);
}

/**
 * The tree domain service: every mutation of the tree flows through here as
 * an op on the project's queue (one undo step per call), and every read goes
 * through the repository. The UI (IPC handlers) and the agents (MCP backend)
 * are thin adapters over this class — the domain rules (linking relatives,
 * detaching a deleted person) live here and nowhere else.
 */
/** Person ids an agent selected as adopting partner(s) for an ADOP fact. */
export interface FactAdoptionBinding {
  eventFamilyId?: string | undefined;
  adopterIds: readonly string[];
}

function sameDateContent(left: DateValue | undefined, right: DateValue | undefined): boolean {
  if (left === undefined || right === undefined) {
    return left === right;
  }
  const { id: _left, ...leftValue } = left;
  const { id: _right, ...rightValue } = right;
  return JSON.stringify(leftValue) === JSON.stringify(rightValue);
}

/** Rejects creating or changing a date, while letting unrelated edits retain legacy invalid values. */
function assertValidDateChange(before: DateValue | undefined, after: DateValue | undefined): void {
  if (!sameDateContent(before, after)) {
    assertValidDateValue(after);
  }
}

export class TreeService {
  constructor(
    private readonly repo: TreeRepository,
    private readonly queue: OpQueue,
  ) {}

  // --- queries -------------------------------------------------------------

  listPersons(options: PersonQuery = {}): PersonRecord[] {
    return this.repo.listPersons(options);
  }

  /**
   * Searches persons by name/sex and optionally by their person facts: type,
   * value text and date bounds. Fact filters are inclusive of the date text;
   * a bare year bound means before the start of that year for dateBefore and
   * after the end of that year for dateAfter. Negated facts are not matched.
   */
  searchPersons(options: PersonFactQuery = {}): PersonFactSearchResult {
    const limit = options.limit ?? 20;
    const offset = options.offset ?? 0;
    const valueTerms = (options.factValue ?? '')
      .trim()
      .split(/\s+/)
      .filter((term) => term !== '')
      .map((term) => foldCase(term));
    const hasFactFilters =
      options.factType !== undefined ||
      valueTerms.length > 0 ||
      options.dateBefore !== undefined ||
      options.dateAfter !== undefined;
    if (!hasFactFilters) {
      const persons = this.listPersons({
        ...(options.search !== undefined ? { search: options.search } : {}),
        ...(options.sex !== undefined ? { sex: options.sex } : {}),
        limit: limit + 1,
        offset,
      });
      return {
        matches: persons.slice(0, limit).map((person) => ({ person, facts: [] })),
        hasMore: persons.length > limit,
      };
    }

    const beforeKey = options.dateBefore !== undefined ? dateFilterBound(options.dateBefore, 'before') : undefined;
    if (options.dateBefore !== undefined && beforeKey === undefined) {
      throw new Error('dateBefore needs a date with a year');
    }
    const afterKey = options.dateAfter !== undefined ? dateFilterBound(options.dateAfter, 'after') : undefined;
    if (options.dateAfter !== undefined && afterKey === undefined) {
      throw new Error('dateAfter needs a date with a year');
    }
    const matchedFacts = new Map<string, FactRecord[]>();
    const earliestByPerson = new Map<string, DateSortKey>();
    for (const fact of this.repo.listPersonFactsForSearch(options.factType)) {
      if (fact.personId === undefined || fact.negation === true) {
        continue;
      }
      if (options.factType !== undefined && fact.type !== options.factType) {
        continue;
      }
      if (valueTerms.length > 0) {
        const haystack = fact.value !== undefined ? foldCase(fact.value) : '';
        if (!valueTerms.every((term) => haystack.includes(term))) {
          continue;
        }
      }
      const { start: startKey, end: endKey } = factDateRange(fact.date);
      if (beforeKey !== undefined && (startKey === undefined || compareDateSortKeys(startKey, beforeKey) >= 0)) {
        continue;
      }
      if (afterKey !== undefined && (endKey === undefined || compareDateSortKeys(endKey, afterKey) <= 0)) {
        continue;
      }
      if (startKey !== undefined) {
        const currentEarliest = earliestByPerson.get(fact.personId);
        if (currentEarliest === undefined || compareDateSortKeys(startKey, currentEarliest) < 0) {
          earliestByPerson.set(fact.personId, startKey);
        }
      }
      const list = matchedFacts.get(fact.personId) ?? [];
      list.push(fact);
      matchedFacts.set(fact.personId, list);
    }
    if (matchedFacts.size === 0) {
      return { matches: [], hasMore: false };
    }
    const eligibleIds = this.repo.filterPersonIds([...matchedFacts.keys()], {
      ...(options.search !== undefined ? { search: options.search } : {}),
      ...(options.sex !== undefined ? { sex: options.sex } : {}),
    });
    const candidates = eligibleIds
      .flatMap((personId) => {
        const facts = matchedFacts.get(personId);
        return facts === undefined ? [] : [{ personId, facts, dateKey: earliestByPerson.get(personId) }];
      })
      .sort((left, right) => {
        const byDate = compareDateSortKeys(left.dateKey, right.dateKey);
        return byDate !== 0 ? byDate : left.personId.localeCompare(right.personId);
      });
    const page = candidates.slice(offset, offset + limit);
    const personById = new Map(
      this.repo.listPersonsByIds(page.map((entry) => entry.personId)).map((person) => [person.id, person]),
    );
    return {
      matches: page.flatMap(({ personId, facts }) => {
        const person = personById.get(personId);
        return person === undefined ? [] : [{ person, facts }];
      }),
      hasMore: candidates.length > offset + limit,
    };
  }

  listAllPersons(): PersonRecord[] {
    return this.repo.listAllPersons();
  }

  getPerson(id: string): PersonRecord | undefined {
    return this.repo.getPerson(id);
  }

  getFamily(id: string): FamilyRecord | undefined {
    return this.repo.getFamily(id);
  }

  getFact(id: string): FactRecord | undefined {
    return this.repo.getFact(id);
  }

  /** Whether a record of the given target type exists. */
  targetExists(targetType: string, targetId: string): boolean {
    switch (targetType) {
      case 'person':
        return this.repo.getPerson(targetId) !== undefined;
      case 'family':
        return this.repo.getFamily(targetId) !== undefined;
      case 'fact':
        return this.repo.getFact(targetId) !== undefined;
      case 'source':
        return this.repo.getSource(targetId) !== undefined;
      case 'citation':
        return this.repo.getCitation(targetId) !== undefined;
      case 'media':
        return this.repo.getMedia(targetId) !== undefined;
      case 'place':
        return this.repo.getPlace(targetId) !== undefined;
      case 'repository':
        return this.repo.getRepository(targetId) !== undefined;
      case 'task':
        return this.repo.getTask(targetId) !== undefined;
      default:
        return false;
    }
  }

  private assertTargetExists(targetType: string, targetId: string): void {
    if (!this.targetExists(targetType, targetId)) {
      throw new Error(`Target ${targetType} ${targetId} does not exist.`);
    }
  }

  listFamilies(): FamilyRecord[] {
    return this.repo.listFamilies();
  }

  /** Every family the person belongs to, as a partner or a child. */
  listFamiliesForPerson(personId: string): FamilyRecord[] {
    return this.repo.listFamiliesForPerson(personId);
  }

  stats(): TreeStats {
    return { persons: this.repo.countPersons(), families: this.repo.countFamilies() };
  }

  listNotes(): NoteRecord[] {
    return this.repo.listNotes();
  }

  listNotesFor(targetType: string, targetId: string): NoteRecord[] {
    return this.repo.listNotesFor(targetType, targetId);
  }

  listSources(): SourceRecord[] {
    return this.repo.listSources();
  }

  listCitationsFor(targetType: string, targetId: string): Array<{ id: string; source: SourceRecord }> {
    return this.repo.listCitationsFor(targetType, targetId);
  }

  /** Full citation rows for a target, including page and quality. */
  listCitationRecordsFor(targetType: string, targetId: string): CitationRecord[] {
    return this.repo.listCitationRecordsFor(targetType, targetId);
  }

  listAllCitations(): CitationRecord[] {
    return this.repo.listAllCitations();
  }

  listFactsFor(personId?: string, familyId?: string): FactRecord[] {
    if (personId) {
      return this.repo.listFactsForPerson(personId);
    }
    if (familyId) {
      return this.repo.listFactsForFamily(familyId);
    }
    return [];
  }

  /** Every fact in the tree, ordered by date. */
  listAllFacts(): FactRecord[] {
    return this.repo.listAllFacts();
  }

  listMediaFor(targetType: string, targetId: string): MediaRecord[] {
    return this.repo.listMediaFor(targetType, targetId);
  }

  listAllMedia(): MediaRecord[] {
    return this.repo.listAllMedia();
  }

  /** Badge counts (notes, citations, media) for a batch of persons. */
  personCounts(personIds: string[]): Record<string, PersonCounts> {
    const counts: Record<string, PersonCounts> = {};
    for (const personId of personIds) {
      counts[personId] = {
        notes: this.repo.listNotesFor('person', personId).length,
        sources: this.repo.listCitationsFor('person', personId).length,
        media: this.repo.listMediaFor('person', personId).filter(isVisibleMedia).length,
      };
    }
    return counts;
  }

  // --- history -------------------------------------------------------------

  undo(): UndoRedoState {
    const pending = this.queue.peekUndo();
    if (pending) {
      try {
        this.repo.transaction(() => {
          pending.inverse({ repo: this.repo });
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/no longer exists|cannot merge deleted|cannot be undone safely/.test(message)) {
          // The target vanished under the history entry; dropping it lets
          // older entries remain reachable instead of blocking undo forever.
          this.queue.discardUndo();
          return { ...this.historyState(), undoBlocked: true };
        }
        throw error;
      }
      // The inverse committed; only now move the entry between stacks so a
      // failed replay or commit can still be retried.
      this.queue.commitUndo();
    }
    return this.historyState();
  }

  redo(): UndoRedoState {
    const pending = this.queue.peekRedo();
    if (pending) {
      const applied = this.repo.transaction(() => {
        if (pending.redoSafe !== undefined && !pending.redoSafe({ repo: this.repo })) {
          return false;
        }
        for (const snapshot of pending.snapshots ?? []) {
          this.repo.bindSnapshots(snapshot);
        }
        pending.apply({ repo: this.repo });
        return true;
      });
      if (applied) {
        this.queue.commitRedo();
      } else {
        // The entry can never become safe again: drop it and report the
        // refusal so the caller can explain it (or offer a fresh action).
        this.queue.discardRedo(pending);
        return { ...this.historyState(), redoBlocked: true };
      }
    }
    return this.historyState();
  }

  // --- persons -------------------------------------------------------------

  addPerson(person: NewRecord<PersonRecord>): UndoRedoState {
    this.assertPersonFacts(person as PersonRecord);
    const normalized = this.normalizedPersonFacts(person as PersonRecord);
    this.assertFactAddressesAvailable(normalized.facts);
    return this.apply(addPersonOp(stampNewRecord(normalized, Date.now())));
  }

  updatePerson(
    before: NewRecord<PersonRecord>,
    after: NewRecord<PersonRecord>,
    options: { requireName?: boolean } = {},
  ): UndoRedoState {
    return this.applyAfterCommit(() => {
      const now = Date.now();
      // Snapshot the stored pre-write aggregate and merge only the edit onto
      // it, so facts/names added by another writer survive a stale draft.
      const current = this.repo.getPerson(before.id) ?? stampStoredRecord<PersonRecord>(before);
      const merged = this.mergePersonEdit(before, after, current);
      if (options.requireName) {
        const hasName = merged.names.some((name) => namePayload(name) !== '' || (name.nickname ?? '').trim() !== '');
        if (!hasName) {
          throw new Error('A person must keep at least one name; add a replacement name in the same call');
        }
      }
      this.assertPersonFacts(merged, current);
      const normalized = this.normalizedPersonFacts(merged);
      if (samePersonContent(current, normalized)) {
        return undefined;
      }
      this.assertFactAddressesAvailable(normalized.facts);
      const removed: NestedAttachments[] = [];
      const nextFacts = new Map(normalized.facts.map((fact) => [fact.id, fact]));
      const removedAddresses: Array<string | undefined> = [];
      for (const fact of current.facts) {
        const nextFact = nextFacts.get(fact.id);
        if (nextFact === undefined) {
          removed.push({
            targetType: 'fact',
            targetId: fact.id,
            attachments: this.repo.listAttachmentsFor('fact', fact.id),
          });
          removedAddresses.push(fact.addressId);
        } else if (nextFact.addressId !== fact.addressId) {
          removedAddresses.push(fact.addressId);
        }
      }
      return composeOps([
        updatePersonOp(current, stampRecordEdit(current, normalized, now), removed),
        ...this.addressDeletionOps(removedAddresses),
      ]);
    });
  }

  /**
   * Deletes the person together with their family links and every
   * attachment (notes, citations, media links, contacts, …) — one undo
   * step restores everything, attachments included. Families left with fewer
   * than two distinct members are deleted with the person.
   */
  deletePerson(person: NewRecord<PersonRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getPerson(person.id);
      if (current === undefined) {
        return undefined;
      }
      const links: Array<{ before: FamilyRecord; after: FamilyRecord }> = [];
      const deletedFamilies: FamilyRecord[] = [];
      for (const family of this.repo.listFamiliesForPerson(current.id)) {
        const after: FamilyRecord = {
          ...family,
          partners: family.partners.filter((id) => id !== current.id),
          children: family.children.filter((id) => id !== current.id),
          partnerLinks: family.partnerLinks?.filter((link) => link.personId !== current.id),
          childLinks: family.childLinks?.filter((link) => link.childId !== current.id),
        };
        const remaining = new Set([...after.partners, ...after.children]);
        if (remaining.size < 2) {
          deletedFamilies.push(family);
        } else {
          links.push({ before: family, after });
        }
      }
      const attachments = this.repo.listAttachmentsFor('person', current.id);
      const nested: NestedAttachments[] = [];
      for (const fact of current.facts) {
        nested.push({
          targetType: 'fact',
          targetId: fact.id,
          attachments: this.repo.listAttachmentsFor('fact', fact.id),
        });
      }
      return composeOps([
        ...deletedFamilies.flatMap((family) => this.familyDeletionOps(family)),
        deletePersonOp(
          current,
          links,
          attachments,
          nested,
          deletedFamilies.map((family) => family.id),
        ),
        ...this.addressDeletionOps(current.facts.map((fact) => fact.addressId)),
      ]);
    });
  }

  /**
   * Adds a new person linked to an anchor. The optional fourth argument
   * carries the chosen family/union; without it the service picks a safe
   * default (new union for a spouse, the existing parent family for a parent,
   * etc.). One undo step removes the person and the link.
   */
  addRelative(
    relation: RelativeRelation,
    anchorId: string,
    person: NewRecord<PersonRecord>,
    target?: FamilyTarget,
  ): UndoRedoState {
    const now = Date.now();
    if (this.repo.getPerson(anchorId) === undefined) {
      throw new Error(`Cannot add a relative: person ${anchorId} does not exist`);
    }
    const current = person as PersonRecord;
    this.assertPersonFacts(current);
    const normalized = this.normalizedPersonFacts(current);
    this.assertFactAddressesAvailable(normalized.facts);
    const resolved = target ?? this.defaultFamilyTarget(relation, anchorId);
    const plan = this.planRelative({ relation, anchorPersonId: anchorId, target: resolved }, person.id, now);
    return this.apply(addRelativeOp(stampNewRecord(normalized, now), plan.links, plan.created));
  }

  /**
   * Links an existing person to an anchor as a child, spouse, parent or
   * sibling without creating a new person record.
   */
  linkRelative(
    relation: RelativeRelation,
    anchorId: string,
    relativeId: string,
    target?: FamilyTarget,
  ): { familyId: string; state: UndoRedoState } {
    if (anchorId === relativeId) {
      throw new Error(`Cannot link ${relativeId} as their own ${relation}`);
    }
    if (this.repo.getPerson(anchorId) === undefined) {
      throw new Error(`Cannot add a relative: person ${anchorId} does not exist`);
    }
    if (this.repo.getPerson(relativeId) === undefined) {
      throw new Error(`Cannot link a relative: person ${relativeId} does not exist`);
    }
    if (relation === 'spouse') {
      this.assertSpousePairAvailable(anchorId, relativeId);
    }
    const resolved = target ?? this.defaultFamilyTarget(relation, anchorId);
    const now = Date.now();
    if (resolved.kind === 'family') {
      const familyId = resolved.familyId;
      let resolvedFamilyId = familyId;
      const state = this.applyAfterCommit(() => {
        const family = this.repo.getFamily(familyId);
        if (family === undefined) {
          throw new Error(`Cannot add a relative: family ${familyId} does not exist`);
        }
        if (this.repo.getPerson(anchorId) === undefined) {
          throw new Error(`Cannot add a relative: person ${anchorId} does not exist`);
        }
        if (this.repo.getPerson(relativeId) === undefined) {
          throw new Error(`Cannot link a relative: person ${relativeId} does not exist`);
        }
        const linkedAsChild = family.children.includes(relativeId);
        const linkedAsPartner = family.partners.includes(relativeId);
        if ((relation === 'child' || relation === 'sibling') && linkedAsChild) {
          throw new Error(`Person ${relativeId} is already a child in family ${family.id}`);
        }
        if ((relation === 'parent' || relation === 'spouse') && linkedAsPartner) {
          throw new Error(`Person ${relativeId} is already a partner in family ${family.id}`);
        }
        if (relation === 'spouse') {
          this.assertSpousePairAvailable(anchorId, relativeId);
        }
        if (relation === 'parent' && !family.children.includes(anchorId)) {
          throw new Error('A parent can only be added to a family where the anchor is a child');
        }
        if (relation === 'parent' && family.partners.length === 1) {
          const existingPartnerId = family.partners[0] as string;
          const pairFamily = this.spouseFamily(this.repo, existingPartnerId, relativeId);
          if (pairFamily !== undefined && pairFamily.id !== family.id) {
            const merged = this.linkParentIntoPairFamily(family, pairFamily, relativeId, now);
            resolvedFamilyId = merged.familyId;
            return merged.op;
          }
        }
        const plan = this.planRelative(
          { relation, anchorPersonId: anchorId, target: { kind: 'family', familyId } },
          relativeId,
          now,
        );
        const link = plan.links[0];
        if (link === undefined) {
          throw new Error(`Cannot link ${relativeId} to ${anchorId}: no family was resolved`);
        }
        return this.familyEditOp(family, link.after);
      });
      return { familyId: resolvedFamilyId, state };
    }
    const plan = this.planRelative({ relation, anchorPersonId: anchorId, target: resolved }, relativeId, now);
    if (plan.created !== undefined) {
      const created = stampNewRecord(plan.created, now);
      const state = this.addFamilyWithGuards(
        created,
        relation === 'spouse' ? () => this.assertSpousePairAvailable(anchorId, relativeId) : undefined,
        relation === 'spouse' ? (ctx) => this.spouseFamily(ctx.repo, anchorId, relativeId) === undefined : undefined,
      );
      return { familyId: created.id, state };
    }
    throw new Error(`Cannot link ${relativeId} to ${anchorId}: no family was resolved`);
  }

  private spouseFamily(repo: TreeRepository, anchorId: string, relativeId: string): FamilyRecord | undefined {
    return repo
      .listFamiliesForPerson(anchorId)
      .find((family) => family.partners.includes(anchorId) && family.partners.includes(relativeId));
  }

  private assertSpousePairAvailable(anchorId: string, relativeId: string): void {
    const existing = this.spouseFamily(this.repo, anchorId, relativeId);
    if (existing !== undefined) {
      throw new Error(`Persons ${anchorId} and ${relativeId} are already partners in family ${existing.id}`);
    }
  }

  private attachmentsEmpty(snapshot: AttachmentsSnapshot): boolean {
    return (
      snapshot.notes.length === 0 &&
      snapshot.citations.length === 0 &&
      snapshot.citationAttachments.length === 0 &&
      snapshot.mediaLinks.length === 0 &&
      snapshot.mediaAttachments.length === 0 &&
      snapshot.contacts.length === 0 &&
      snapshot.taskLinks.length === 0
    );
  }

  /** True when deleting the family would remove only its partner/child rows. */
  private familyIsDisposable(family: FamilyRecord): boolean {
    if (this.activeChildIds(family).length > 0) {
      return false;
    }
    if (this.repo.listFactsForFamily(family.id).length > 0) {
      return false;
    }
    if (this.repo.listFactsLinkedToFamily(family.id).length > 0) {
      return false;
    }
    if (!this.attachmentsEmpty(this.repo.listAttachmentsFor('family', family.id))) {
      return false;
    }
    for (const link of family.partnerLinks ?? []) {
      if (!this.attachmentsEmpty(this.repo.listAttachmentsFor('family_partner', link.id))) {
        return false;
      }
    }
    for (const link of family.childLinks ?? []) {
      if (!this.attachmentsEmpty(this.repo.listAttachmentsFor('family_child', link.id))) {
        return false;
      }
    }
    return true;
  }

  private familyChildLinksHaveAttachments(family: FamilyRecord): boolean {
    return (family.childLinks ?? []).some(
      (link) => !this.attachmentsEmpty(this.repo.listAttachmentsFor('family_child', link.id)),
    );
  }

  private familyDeletionOps(family: FamilyRecord): Op[] {
    const attachments = this.repo.listAttachmentsFor('family', family.id);
    const facts = this.repo.listFactsForFamily(family.id);
    const linkedFacts = this.repo.listFactsLinkedToFamily(family.id);
    const nested: NestedAttachments[] = facts.map((fact) => ({
      targetType: 'fact',
      targetId: fact.id,
      attachments: this.repo.listAttachmentsFor('fact', fact.id),
    }));
    return [
      deleteFamilyOp(family, attachments, nested, facts, linkedFacts),
      ...this.addressDeletionOps(facts.map((fact) => fact.addressId)),
    ];
  }

  /**
   * Adds `relativeId` as the second parent of `targetFamily` when that pair
   * already has another union. An empty duplicate union is removed and the
   * target family is completed; otherwise the children move to the existing
   * pair union so the couple keeps one union record and one undo step
   * restores the original layout.
   */
  private linkParentIntoPairFamily(
    targetFamily: FamilyRecord,
    pairFamily: FamilyRecord,
    relativeId: string,
    now: number,
  ): { familyId: string; op: Op | undefined } {
    if (this.familyIsDisposable(pairFamily)) {
      const targetOp = this.familyEditOp(targetFamily, this.familyWithPartner(targetFamily, relativeId, now), [], now);
      return {
        familyId: targetFamily.id,
        op: composeOps([...(targetOp === undefined ? [] : [targetOp]), ...this.familyDeletionOps(pairFamily)]),
      };
    }
    if (this.familyChildLinksHaveAttachments(targetFamily)) {
      throw new Error(
        `Cannot link parent ${relativeId}: family ${targetFamily.id} has attached child evidence; edit the families instead`,
      );
    }
    const pairChildLinks: FamilyChildLink[] = [
      ...(pairFamily.childLinks ??
        pairFamily.children.map((childId) => ({
          id: crypto.randomUUID(),
          childId,
          parent1Relation: 'birth',
          parent2Relation: 'birth',
        }))),
    ];
    const targetChildLinks: FamilyChildLink[] =
      targetFamily.childLinks ??
      targetFamily.children.map((childId) => ({
        id: crypto.randomUUID(),
        childId,
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      }));
    const targetLinks = new Map(targetChildLinks.map((link) => [link.childId, link]));
    const pairLinkIndex = new Map(pairChildLinks.map((link, index) => [link.childId, index]));
    const pairChildren = new Set(this.activeChildIds(pairFamily));
    const addedChildren: string[] = [];
    let pairChanged = false;
    const relationForParent = (family: FamilyRecord, link: FamilyChildLink, parentId: string): string | undefined => {
      const slot = family.partners.indexOf(parentId);
      return slot === 0 ? link.parent1Relation : slot === 1 ? link.parent2Relation : undefined;
    };
    for (const childId of this.activeChildIds(targetFamily)) {
      const source = targetLinks.get(childId);
      const sourceRelationForParent = (parentId: string | undefined): string | undefined => {
        if (parentId === undefined || source === undefined) {
          return undefined;
        }
        if (parentId === relativeId) {
          return targetFamily.partners.length === 1 ? source.parent2Relation : undefined;
        }
        return relationForParent(targetFamily, source, parentId);
      };
      if (pairChildren.has(childId)) {
        const pairIndex = pairLinkIndex.get(childId);
        const pairLink = pairIndex === undefined ? undefined : pairChildLinks[pairIndex];
        if (pairLink !== undefined) {
          let updatedLink = pairLink;
          for (const parentId of pairFamily.partners) {
            const slot = pairFamily.partners.indexOf(parentId);
            if (slot !== 0 && slot !== 1) {
              continue;
            }
            const sourceRelation = sourceRelationForParent(parentId);
            if (sourceRelation === undefined) {
              continue;
            }
            const pairRelation = relationForParent(pairFamily, updatedLink, parentId);
            if (pairRelation === sourceRelation) {
              continue;
            }
            if (pairRelation !== undefined) {
              throw new Error(
                `Cannot merge families ${targetFamily.id} and ${pairFamily.id}: child ${childId} has conflicting relation to parent ${parentId} ("${sourceRelation}" vs "${pairRelation}")`,
              );
            }
            updatedLink =
              slot === 0
                ? { ...updatedLink, parent1Relation: sourceRelation }
                : { ...updatedLink, parent2Relation: sourceRelation };
            pairChanged = true;
          }
          if (pairIndex !== undefined) {
            pairChildLinks[pairIndex] = updatedLink;
          }
        }
        continue;
      }
      const parent1Relation = sourceRelationForParent(pairFamily.partners[0]);
      const parent2Relation = sourceRelationForParent(pairFamily.partners[1]);
      pairChildLinks.push({
        id: crypto.randomUUID(),
        childId,
        ...(parent1Relation === undefined ? {} : { parent1Relation }),
        ...(parent2Relation === undefined ? {} : { parent2Relation }),
      });
      pairChildren.add(childId);
      addedChildren.push(childId);
    }
    const pairOp =
      addedChildren.length === 0 && !pairChanged
        ? undefined
        : this.familyEditOp(
            pairFamily,
            {
              ...pairFamily,
              children: addedChildren.length === 0 ? pairFamily.children : [...pairFamily.children, ...addedChildren],
              childLinks: pairChildLinks,
            },
            [],
            now,
          );
    const targetAfter = this.orderFamily({ ...targetFamily, children: [], childLinks: [] });
    if (this.familyIsDisposable(targetAfter)) {
      // Delete the original target after moving its children, so the delete
      // op keeps its own redo checks for facts, linked facts and attachments.
      return {
        familyId: pairFamily.id,
        op: composeOps([...(pairOp === undefined ? [] : [pairOp]), ...this.familyDeletionOps(targetFamily)]),
      };
    }
    const targetOp = this.familyEditOp(targetFamily, targetAfter, [], now);
    return {
      familyId: pairFamily.id,
      op: composeOps([...(targetOp === undefined ? [] : [targetOp]), ...(pairOp === undefined ? [] : [pairOp])]),
    };
  }

  private defaultFamilyTarget(relation: RelativeRelation, anchorId: string): FamilyTarget {
    if (relation === 'spouse') {
      return { kind: 'new-union', anchorPersonId: anchorId };
    }
    if (relation === 'sibling') {
      const parentFamily = this.repo
        .listFamiliesForPerson(anchorId)
        .find((family) => family.children.includes(anchorId));
      return parentFamily
        ? { kind: 'family', familyId: parentFamily.id }
        : { kind: 'new-parent-family', childId: anchorId };
    }
    if (relation === 'parent') {
      const candidates = this.repo
        .listFamiliesForPerson(anchorId)
        .filter((family) => family.children.includes(anchorId) && family.partners.length < 2);
      // Prefer completing a single-parent family over filling a parentless
      // one: the anchor already has one known parent there.
      const parentFamily = candidates.find((family) => family.partners.length === 1) ?? candidates[0];
      return parentFamily
        ? { kind: 'family', familyId: parentFamily.id }
        : { kind: 'new-parent-family', childId: anchorId };
    }
    const partnerFamily = this.repo
      .listFamiliesForPerson(anchorId)
      .find((family) => family.partners.includes(anchorId));
    return partnerFamily
      ? { kind: 'family', familyId: partnerFamily.id }
      : { kind: 'new-union', anchorPersonId: anchorId };
  }

  private planRelative(
    intent: RelativeIntent,
    relativeId: string,
    now: number,
  ): { links: Array<{ before: FamilyRecord; after: FamilyRecord }>; created: FamilyRecord | undefined } {
    if (intent.target.kind === 'new-parent-family') {
      return this.planNewParentFamily(intent, relativeId, now);
    }
    if (intent.target.kind === 'new-union') {
      return this.planNewUnion(intent, relativeId, now);
    }
    const family = this.repo.getFamily(intent.target.familyId);
    if (!family) {
      throw new Error(`Cannot add a relative: family ${intent.target.familyId} does not exist`);
    }
    const isPartner = family.partners.includes(intent.anchorPersonId);
    const isChild = family.children.includes(intent.anchorPersonId);
    let after: FamilyRecord;
    switch (intent.relation) {
      case 'child':
        if (!isPartner) {
          throw new Error('A child can only be added to a family where the anchor is a partner');
        }
        after = this.familyWithChild(family, relativeId, now);
        break;
      case 'sibling':
        if (!isChild) {
          throw new Error('A sibling can only be added to a family where the anchor is a child');
        }
        after = this.familyWithChild(family, relativeId, now);
        break;
      case 'parent':
        if (!isChild) {
          throw new Error('A parent can only be added to a family where the anchor is a child');
        }
        after = this.familyWithPartner(family, relativeId, now);
        break;
      case 'spouse':
        if (!isPartner) {
          throw new Error('A spouse can only be added to a family where the anchor is a partner');
        }
        after = this.familyWithPartner(family, relativeId, now);
        break;
    }
    return { links: [{ before: family, after }], created: undefined };
  }

  private planNewUnion(intent: RelativeIntent, relativeId: string, now: number): { links: []; created: FamilyRecord } {
    if (intent.relation !== 'child' && intent.relation !== 'spouse') {
      throw new Error('A new union can only be used for a child or a spouse');
    }
    const partners = intent.relation === 'spouse' ? [intent.anchorPersonId, relativeId] : [intent.anchorPersonId];
    const children = intent.relation === 'child' ? [relativeId] : [];
    return { links: [], created: stampNewRecord(this.newFamily(partners, children), now) };
  }

  private planNewParentFamily(
    intent: RelativeIntent,
    relativeId: string,
    now: number,
  ): { links: []; created: FamilyRecord } {
    if (intent.relation !== 'parent' && intent.relation !== 'sibling') {
      throw new Error('A new parent family can only be used for a parent or a sibling');
    }
    if (
      intent.relation === 'parent' &&
      intent.target.kind === 'new-parent-family' &&
      intent.target.childId !== intent.anchorPersonId
    ) {
      throw new Error(
        `Cannot add a parent: the target child ${intent.target.childId} does not match the anchor ${intent.anchorPersonId}`,
      );
    }
    const partners = intent.relation === 'parent' ? [relativeId] : [];
    const children = intent.relation === 'parent' ? [intent.anchorPersonId] : [intent.anchorPersonId, relativeId];
    return { links: [], created: stampNewRecord(this.newFamily(partners, children), now) };
  }

  private familyWithChild(family: FamilyRecord, childId: string, now: number): FamilyRecord {
    return stampRecordEdit(
      family,
      {
        ...family,
        children: [...family.children, childId],
        childLinks: [
          ...(family.childLinks ?? []),
          {
            id: crypto.randomUUID(),
            childId,
            parent1Relation: 'birth',
            parent2Relation: 'birth',
          },
        ],
      },
      now,
    );
  }

  private familyWithPartner(family: FamilyRecord, personId: string, now: number): FamilyRecord {
    if (family.partners.length >= 2) {
      throw new FamilyPartnerLimitError(family.id);
    }
    return stampRecordEdit(
      family,
      {
        ...family,
        partners: [...family.partners, personId],
        partnerLinks: [...(family.partnerLinks ?? []), { id: crypto.randomUUID(), personId }],
      },
      now,
    );
  }

  private newFamily(partners: string[], children: string[]): NewRecord<FamilyRecord> {
    return {
      id: crypto.randomUUID(),
      partners,
      children,
      partnerLinks: partners.map((personId) => ({ id: crypto.randomUUID(), personId })),
      childLinks: children.map((childId) => ({
        id: crypto.randomUUID(),
        childId,
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      })),
    };
  }

  // --- families ------------------------------------------------------------

  addFamily(family: NewRecord<FamilyRecord>): UndoRedoState {
    return this.addFamilyWithGuards(family);
  }

  private addFamilyWithGuards(
    family: NewRecord<FamilyRecord>,
    precheck?: () => void,
    redoGuard?: (ctx: { repo: TreeRepository }) => boolean,
  ): UndoRedoState {
    return this.applyAfterCommit(() => {
      precheck?.();
      const stamped = stampNewRecord(family, Date.now());
      this.assertPartnerLimit(stamped);
      this.assertFamilyAcyclic(stamped);
      for (const personId of this.familyMemberIds(stamped)) {
        if (this.repo.getPerson(personId) === undefined) {
          throw new Error(`Person not found: ${personId}`);
        }
      }
      return addFamilyOp(stamped, (ctx) => {
        for (const personId of this.familyMemberIds(stamped)) {
          if (ctx.repo.getPerson(personId) === undefined) {
            return false;
          }
        }
        if (redoGuard !== undefined && !redoGuard(ctx)) {
          return false;
        }
        const graph = [...ctx.repo.listFamiliesForGraph().filter((entry) => entry.id !== stamped.id), stamped];
        return !this.familyHasCycle(stamped, graph);
      });
    });
  }

  updateFamily(before: NewRecord<FamilyRecord>, after: NewRecord<FamilyRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const stored = this.repo.getFamily(before.id);
      const current = stored ?? this.orderFamily(stampStoredRecord<FamilyRecord>(before));
      // A caller that edits the flat partner/child lists while carrying the
      // old link rows unchanged means the flat list wins; rebuild the explicit
      // links so their metadata survives and concurrent additions are kept.
      const candidate: FamilyRecord = {
        ...after,
        createdAt: after.createdAt ?? current.createdAt,
        updatedAt: after.updatedAt ?? current.updatedAt,
      };
      if (
        after.partnerLinks !== undefined &&
        JSON.stringify(after.partnerLinks) === JSON.stringify(before.partnerLinks) &&
        JSON.stringify(after.partners) !== JSON.stringify(before.partners)
      ) {
        const links: FamilyPartnerLink[] =
          current.partnerLinks ?? current.partners.map((personId) => ({ id: crypto.randomUUID(), personId }));
        const kept: FamilyPartnerLink[] = [];
        for (const personId of after.partners) {
          const existing = links.find((link) => link.personId === personId);
          if (existing !== undefined) {
            kept.push(existing);
          } else if (!before.partners.includes(personId)) {
            // Only a member the draft added is created here; an unchanged id
            // whose link another writer removed stays removed.
            kept.push({ id: crypto.randomUUID(), personId });
          }
        }
        for (const link of links) {
          if (!before.partners.includes(link.personId) && !after.partners.includes(link.personId)) {
            kept.push(link);
          }
        }
        candidate.partnerLinks = kept;
        candidate.partners = kept.map((link) => link.personId);
      }
      if (
        after.childLinks !== undefined &&
        JSON.stringify(after.childLinks) === JSON.stringify(before.childLinks) &&
        JSON.stringify(after.children) !== JSON.stringify(before.children)
      ) {
        const links: FamilyChildLink[] =
          current.childLinks ??
          current.children.map((childId) => ({
            id: crypto.randomUUID(),
            childId,
            parent1Relation: 'birth',
            parent2Relation: 'birth',
          }));
        const kept: FamilyChildLink[] = [];
        for (const childId of after.children) {
          const existing = links.find((link) => link.childId === childId);
          if (existing !== undefined) {
            kept.push(existing);
          } else if (!before.children.includes(childId)) {
            kept.push({
              id: crypto.randomUUID(),
              childId,
              parent1Relation: 'birth',
              parent2Relation: 'birth',
            });
          }
        }
        for (const link of links) {
          const concurrent = !before.children.includes(link.childId) && !after.children.includes(link.childId);
          if (concurrent && !kept.some((entry) => entry.childId === link.childId)) {
            kept.push(link);
          }
        }
        candidate.childLinks = kept;
        candidate.children = kept.map((link) => link.childId);
      }
      // Preserve links another writer added even when the draft did not
      // touch the flat lists (for example, a metadata-only family edit).
      if (
        before.partnerLinks !== undefined &&
        after.partnerLinks !== undefined &&
        JSON.stringify(before.partnerLinks) === JSON.stringify(after.partnerLinks)
      ) {
        const knownPartnerIds = new Set([
          ...before.partnerLinks.map((link) => link.id),
          ...(candidate.partnerLinks ?? []).map((link) => link.id),
        ]);
        const extraPartners = (current.partnerLinks ?? []).filter((link) => !knownPartnerIds.has(link.id));
        if (extraPartners.length > 0) {
          const partnerLinks = [...(candidate.partnerLinks ?? []), ...extraPartners];
          candidate.partnerLinks = partnerLinks;
          candidate.partners = partnerLinks.map((link) => link.personId);
        }
      }
      if (
        before.childLinks !== undefined &&
        after.childLinks !== undefined &&
        JSON.stringify(before.childLinks) === JSON.stringify(after.childLinks)
      ) {
        const knownChildIds = new Set([
          ...before.childLinks.map((link) => link.id),
          ...(candidate.childLinks ?? []).map((link) => link.id),
        ]);
        const extraChildren = (current.childLinks ?? []).filter((link) => !knownChildIds.has(link.id));
        if (extraChildren.length > 0) {
          const childLinks = [...(candidate.childLinks ?? []), ...extraChildren];
          candidate.childLinks = childLinks;
          candidate.children = childLinks.map((link) => link.childId);
        }
      }
      return this.familyEditOp(current, candidate);
    });
  }

  /**
   * Applies targeted family membership and child-relation edits to the live
   * family inside one transaction, preserving concurrent additions and
   * identifying parents by their person id rather than by derived slot.
   */
  updateFamilyMembers(familyId: string, edit: FamilyMembershipEdit): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getFamily(familyId);
      if (current === undefined) {
        throw new Error(`Family not found: ${familyId}`);
      }
      const removePartnerRefs = edit.removePartners ?? [];
      const removeChildRefs = edit.removeChildren ?? [];
      const childRelations = edit.childRelations ?? [];
      if (removePartnerRefs.length === 0 && removeChildRefs.length === 0 && childRelations.length === 0) {
        throw new Error('family_update requires "removePartners", "removeChildren" or "childRelations"');
      }
      const removePartners = new Set<string>();
      for (const entry of removePartnerRefs) {
        if (removePartners.has(entry.personId)) {
          throw new Error(`Duplicate person id in removePartners: ${entry.personId}`);
        }
        const link = current.partnerLinks?.find((link) => link.personId === entry.personId);
        if (!current.partners.includes(entry.personId) || link === undefined) {
          throw new Error(`Person ${entry.personId} is not a partner in family ${current.id}`);
        }
        if (link.id !== entry.linkId) {
          throw new Error(`Partner link for ${entry.personId} in family ${current.id} changed; read family_get again`);
        }
        removePartners.add(entry.personId);
      }
      const removeChildren = new Set<string>();
      for (const entry of removeChildRefs) {
        if (removeChildren.has(entry.childId)) {
          throw new Error(`Duplicate person id in removeChildren: ${entry.childId}`);
        }
        const link = current.childLinks?.find((link) => link.childId === entry.childId);
        if (!current.children.includes(entry.childId) || link === undefined) {
          throw new Error(`Person ${entry.childId} is not a child in family ${current.id}`);
        }
        if (link.id !== entry.linkId) {
          throw new Error(`Child link for ${entry.childId} in family ${current.id} changed; read family_get again`);
        }
        removeChildren.add(entry.childId);
      }
      const partners = current.partners.filter((id) => !removePartners.has(id));
      const storedParents = partners.slice(0, 2);
      const relationByParent = new Map<string, Map<string, string | null>>();
      for (const entry of childRelations) {
        if (!current.children.includes(entry.childId)) {
          throw new Error(`Person ${entry.childId} is not a child in family ${current.id}`);
        }
        if (removeChildren.has(entry.childId)) {
          throw new Error(`Child ${entry.childId} cannot be updated and removed in the same call`);
        }
        if (!current.partners.includes(entry.parentId)) {
          throw new Error(`Person ${entry.parentId} is not a partner in family ${current.id}`);
        }
        if (removePartners.has(entry.parentId)) {
          throw new Error(
            `Child ${entry.childId} relation to removed partner ${entry.parentId} cannot be updated in the same call`,
          );
        }
        if (!storedParents.includes(entry.parentId)) {
          throw new Error(`Person ${entry.parentId} does not occupy a stored parent slot in family ${current.id}`);
        }
        if (entry.relation !== null && !(FAMILY_RELATION_TYPES as readonly string[]).includes(entry.relation)) {
          throw new Error(`Invalid child relation: ${entry.relation}`);
        }
        const byParent = relationByParent.get(entry.childId) ?? new Map<string, string | null>();
        if (byParent.has(entry.parentId)) {
          throw new Error(`Duplicate child relation for child ${entry.childId} and parent ${entry.parentId}`);
        }
        byParent.set(entry.parentId, entry.relation);
        relationByParent.set(entry.childId, byParent);
      }
      const children = current.children.filter((id) => !removeChildren.has(id));
      if (partners.length === 0 && children.length === 0) {
        throw new Error('family_update cannot leave a family with no partners or children');
      }
      const partnerLinks = current.partnerLinks?.filter((link) => !removePartners.has(link.personId));
      const beforeLinks = new Map((current.childLinks ?? []).map((link) => [link.childId, link]));
      let childLinks: FamilyChildLink[] | undefined;
      if (current.childLinks !== undefined) {
        childLinks = children.map((childId) =>
          this.remappedChildLink(current, beforeLinks.get(childId), childId, partners, relationByParent.get(childId)),
        );
      } else if (childRelations.length > 0) {
        childLinks = children.map((childId) =>
          this.remappedChildLink(current, undefined, childId, partners, relationByParent.get(childId)),
        );
      }
      const candidate: FamilyRecord = {
        ...current,
        partners,
        children,
        ...(partnerLinks !== undefined ? { partnerLinks } : {}),
        ...(childLinks !== undefined ? { childLinks } : {}),
      };
      const relationEdits = childRelations.map((entry) => ({
        childId: entry.childId,
        parentId: entry.parentId,
        relation: entry.relation,
      }));
      return this.familyEditOp(current, candidate, relationEdits);
    });
  }

  private remappedChildLink(
    current: FamilyRecord,
    previous: FamilyChildLink | undefined,
    childId: string,
    partners: readonly string[],
    relationUpdates: ReadonlyMap<string, string | null> | undefined,
  ): FamilyChildLink {
    const relationFor = (partnerId: string): string | undefined => {
      const oldSlot = current.partners.indexOf(partnerId);
      const original =
        oldSlot === 0 ? previous?.parent1Relation : oldSlot === 1 ? previous?.parent2Relation : undefined;
      const update = relationUpdates?.get(partnerId);
      if (update !== undefined) {
        return update === null ? undefined : update;
      }
      return original;
    };
    const parent1Relation =
      partners[0] !== undefined
        ? relationFor(partners[0])
        : current.partners[0] === undefined
          ? previous?.parent1Relation
          : undefined;
    const parent2Relation =
      partners[1] !== undefined
        ? relationFor(partners[1])
        : current.partners[1] === undefined
          ? previous?.parent2Relation
          : undefined;
    return {
      id: previous?.id ?? crypto.randomUUID(),
      childId,
      ...(parent1Relation !== undefined ? { parent1Relation } : {}),
      ...(parent2Relation !== undefined ? { parent2Relation } : {}),
    };
  }

  private removedFamilyLinkAttachments(before: FamilyRecord, after: FamilyRecord): NestedAttachments[] {
    const removed: NestedAttachments[] = [];
    const afterPartnerLinks = new Set((after.partnerLinks ?? []).map((link) => link.id));
    for (const link of before.partnerLinks ?? []) {
      if (!afterPartnerLinks.has(link.id)) {
        removed.push({
          targetType: 'family_partner',
          targetId: link.id,
          attachments: this.repo.listAttachmentsFor('family_partner', link.id),
        });
      }
    }
    const afterChildLinks = new Set((after.childLinks ?? []).map((link) => link.id));
    for (const link of before.childLinks ?? []) {
      if (!afterChildLinks.has(link.id)) {
        removed.push({
          targetType: 'family_child',
          targetId: link.id,
          attachments: this.repo.listAttachmentsFor('family_child', link.id),
        });
      }
    }
    return removed;
  }

  private familyEditOp(
    current: FamilyRecord,
    candidateInput: FamilyRecord,
    relationEdits: readonly FamilyChildRelationEditInput[] = [],
    now: number = Date.now(),
  ): Op | undefined {
    const candidate = this.orderFamily(candidateInput);
    // Validate against the graph inside the write transaction: another
    // connection must not close a cycle between the check and the write.
    this.assertPartnerUpdateLimit(current, candidate);
    this.assertFamilyAcyclic(candidate);
    if (sameRecordContent(current, candidate)) {
      return undefined;
    }
    return updateFamilyOp(
      current,
      stampRecordEdit(current, candidate, now),
      this.removedFamilyLinkAttachments(current, candidate),
      relationEdits,
    );
  }

  deleteFamily(family: NewRecord<FamilyRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getFamily(family.id);
      if (current === undefined) {
        return undefined;
      }
      return composeOps(this.familyDeletionOps(current));
    });
  }

  // --- places ---------------------------------------------------------------

  listPlaces(): PlaceRecord[] {
    return this.repo.listPlaces();
  }

  getPlace(id: string): PlaceRecord | undefined {
    return this.repo.getPlace(id);
  }

  /** The facts that happened at the place. */
  listFactsForPlace(placeId: string): FactRecord[] {
    return this.repo.listFactsForPlace(placeId);
  }

  addPlace(place: NewRecord<PlaceRecord>): UndoRedoState {
    return this.apply(addPlaceOp(stampNewRecord(place, Date.now())));
  }

  updatePlace(before: NewRecord<PlaceRecord>, after: NewRecord<PlaceRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getPlace(before.id) ?? stampStoredRecord<PlaceRecord>(before);
      if (sameRecordContent(current, after)) {
        return undefined;
      }
      return updatePlaceOp(current, stampRecordEdit(current, after, Date.now()));
    });
  }

  /**
   * Deletes the place, detaching the facts and marriage statuses that
   * reference it, and restores every affected link and attachment on undo.
   */
  deletePlace(place: NewRecord<PlaceRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getPlace(place.id);
      if (current === undefined) {
        return undefined;
      }
      const facts = this.repo.listFactsForPlace(current.id).map((fact) => {
        const after: FactRecord = { ...fact };
        delete after.placeId;
        return { before: fact, after };
      });
      const attachments = this.repo.listAttachmentsFor('place', current.id);
      return deletePlaceOp(current, facts, attachments);
    });
  }

  /**
   * Changes only one fact's place link. `expectedPlaceId` makes an unlink a
   * no-op when another writer already moved the fact elsewhere.
   */
  setFactPlace(factId: string, placeId: string | undefined, expectedPlaceId?: string): string | undefined {
    this.applyAfterCommit(() => {
      const current = this.repo.getFact(factId);
      if (
        current === undefined ||
        (expectedPlaceId !== undefined && current.placeId !== expectedPlaceId) ||
        current.placeId === placeId
      ) {
        return undefined;
      }
      if (placeId !== undefined && this.repo.getPlace(placeId) === undefined) {
        throw new Error(`place ${placeId} no longer exists`);
      }
      return setFactPlaceOp(factId, placeId, this.factOwnerStamps([current], Date.now()));
    });
    return this.repo.getFact(factId)?.placeId;
  }

  // --- sources and citations ------------------------------------------------

  addSource(
    source: NewRecord<SourceRecord>,
    targetType?: string,
    targetId?: string,
    details?: CitationDetails,
  ): UndoRedoState {
    assertValidDateValue(source.publicationDate);
    return this.applyAfterCommit(() => {
      if ((targetType === undefined) !== (targetId === undefined)) {
        throw new Error('A citation needs both targetType and targetId.');
      }
      if (targetType !== undefined && targetId !== undefined) {
        assertTargetAllowed('citation', targetType);
        this.assertTargetExists(targetType, targetId);
      }
      assertCitationQuality(details?.quality);
      const now = Date.now();
      const citation: CitationRecord | undefined =
        targetType && targetId
          ? {
              id: crypto.randomUUID(),
              sourceId: source.id,
              targetType,
              targetId,
              page: details?.page,
              text: details?.text,
              quality: details?.quality,
              createdAt: now,
              updatedAt: now,
            }
          : undefined;
      return addSourceOp(stampNewRecord(source, now), citation);
    });
  }

  updateSource(before: NewRecord<SourceRecord>, after: NewRecord<SourceRecord>): UndoRedoState {
    assertValidDateChange(before.publicationDate, after.publicationDate);
    return this.applyAfterCommit(() => {
      const current = this.repo.getSource(before.id) ?? stampStoredRecord<SourceRecord>(before);
      // Merge only the fields this caller changed. A relation-only edit from
      // the repository tab must not write stale title/author values over a
      // concurrent source edit.
      const merged: SourceRecord = { ...current };
      for (const key of Object.keys(after) as Array<keyof SourceRecord>) {
        if (key === 'id' || key === 'createdAt' || key === 'updatedAt') {
          continue;
        }
        if (JSON.stringify(after[key]) !== JSON.stringify(before[key])) {
          (merged as unknown as Record<string, unknown>)[key] = after[key];
        }
      }
      assertValidDateChange(current.publicationDate, merged.publicationDate);
      if (sameRecordContent(current, merged)) {
        return undefined;
      }
      return updateSourceOp(current, stampRecordEdit(current, merged, Date.now()));
    });
  }

  deleteSource(source: NewRecord<SourceRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getSource(source.id);
      if (current === undefined) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('source', current.id);
      const citations = this.repo.listAllCitations().filter((citation) => citation.sourceId === current.id);
      const citationAttachments = citations.map((citation) => ({
        targetType: 'citation',
        targetId: citation.id,
        attachments: this.repo.listAttachmentsFor('citation', citation.id),
      }));
      return deleteSourceOp(current, attachments, citations, citationAttachments);
    });
  }

  attachSource(sourceId: string, targetType: string, targetId: string, details?: CitationDetails): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('citation', targetType);
      this.assertTargetExists(targetType, targetId);
      assertCitationQuality(details?.quality);
      const now = Date.now();
      const citation: CitationRecord = {
        id: crypto.randomUUID(),
        sourceId,
        targetType,
        targetId,
        page: details?.page,
        text: details?.text,
        quality: details?.quality,
        createdAt: now,
        updatedAt: now,
      };
      return attachCitationOp(citation);
    });
  }

  /** Attaches one source to several targets with a separate citation per target. */
  attachSourceToTargets(sourceId: string, targets: readonly TargetRef[]): UndoRedoState {
    return this.applyAfterCommit(() => {
      const citations = this.citationsForTargets(sourceId, targets);
      return citations.length === 0 ? undefined : attachCitationsOp(citations);
    });
  }

  private citationsForTargets(sourceId: string, targets: readonly TargetRef[]): CitationRecord[] {
    const seen = new Set<string>();
    const citations: CitationRecord[] = [];
    const now = Date.now();
    for (const target of targets) {
      assertTargetAllowed('citation', target.targetType);
      this.assertTargetExists(target.targetType, target.targetId);
      const key = `${target.targetType}\u0000${target.targetId}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      citations.push({
        id: crypto.randomUUID(),
        sourceId,
        targetType: target.targetType,
        targetId: target.targetId,
        createdAt: now,
        updatedAt: now,
      });
    }
    return citations;
  }

  updateCitation(before: NewRecord<CitationRecord>, after: NewRecord<CitationRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('citation', after.targetType);
      this.assertTargetExists(after.targetType, after.targetId);
      assertCitationQuality(after.quality);
      const current = this.repo.getCitation(before.id) ?? stampStoredRecord<CitationRecord>(before);
      if (sameRecordContent(current, after)) {
        return undefined;
      }
      return updateCitationOp(current, stampRecordEdit(current, after, Date.now()));
    });
  }

  detachCitation(citationId: string): UndoRedoState {
    return this.applyAfterCommit(() => {
      const citation = this.repo.getCitation(citationId);
      if (!citation) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('citation', citation.id);
      return detachCitationOp(citation, attachments);
    });
  }

  // --- facts, notes, media ---------------------------------------------------

  addFact(fact: FactRecord, adoption?: FactAdoptionBinding): UndoRedoState {
    this.assertFactType(fact);
    this.assertFactOwnerExists(fact);
    assertValidDateValue(fact.date);
    this.assertFactAdoptionInput(fact);
    return this.applyAfterCommit(() => {
      const now = Date.now();
      const bound = adoption === undefined ? fact : this.withBoundAdopters(fact, adoption);
      this.assertFactType(bound);
      this.assertFactOwnerExists(bound);
      assertValidDateValue(bound.date);
      this.assertFactAdoptionInput(bound);
      const next = this.withExistingEventFamily(this.normalizedFactMetadata(bound));
      assertValidDateValue(next.date);
      this.assertFactAddressesAvailable([next]);
      return addFactOp(next, this.factOwnerStamps([next], now));
    });
  }

  updateFact(before: FactRecord, after: FactRecord, adoption?: FactAdoptionBinding): UndoRedoState {
    if (adoption === undefined && sameRecord(before, after)) {
      return this.historyState();
    }
    this.assertFactType(after);
    this.assertFactOwnerExists(after);
    assertValidDateChange(before.date, after.date);
    this.assertFactAdoptionInput(after, before);
    return this.applyAfterCommit(() => {
      const stored = this.repo.getFact(before.id) ?? before;
      const current = this.withExistingEventFamily(this.normalizedFactMetadata(stored));
      // Compute the delta from the raw baseline and draft first. Sanitizing
      // the draft before merging would turn a stale reference into an explicit
      // clear and overwrite a concurrent retarget (F1 -> F2) on an unrelated edit.
      let merged = this.mergeFactEdit(before, after, stored);
      if (adoption !== undefined) {
        merged = this.withBoundAdopters(merged, adoption);
      }
      assertValidDateChange(stored.date, merged.date);
      this.assertFactAdoptionInput(merged, stored);
      const next = this.withExistingEventFamily(this.normalizedFactMetadata(merged));
      this.assertFactType(next);
      this.assertFactOwnerExists(next);
      assertValidDateChange(stored.date, next.date);
      if (sameRecord(current, next)) {
        return undefined;
      }
      this.assertFactAddressesAvailable([next]);
      const now = Date.now();
      return composeOps([
        updateFactOp(current, next, this.factOwnerStamps([current, next], now)),
        ...this.addressDeletionOps(current.addressId === next.addressId ? [] : [current.addressId]),
      ]);
    });
  }

  /**
   * Saves a fact together with a newly created place in one undo step. The
   * place is created before the fact update so the updated place_id has a
   * target, but neither row survives if the other write fails.
   */
  updateFactWithPlace(
    before: FactRecord,
    after: FactRecord,
    place: NewRecord<PlaceRecord>,
    adoption?: FactAdoptionBinding,
  ): UndoRedoState {
    this.assertFactType(after);
    this.assertFactOwnerExists(after);
    assertValidDateChange(before.date, after.date);
    this.assertFactAdoptionInput(after, before);
    return this.applyAfterCommit(() => {
      const stored = this.repo.getFact(before.id) ?? before;
      const current = this.withExistingEventFamily(this.normalizedFactMetadata(stored));
      let merged = this.mergeFactEdit(before, { ...after, placeId: place.id }, stored);
      if (adoption !== undefined) {
        merged = this.withBoundAdopters(merged, adoption);
      }
      assertValidDateChange(stored.date, merged.date);
      this.assertFactAdoptionInput(merged, stored);
      const next = this.withExistingEventFamily(this.normalizedFactMetadata(merged));
      this.assertFactType(next);
      this.assertFactOwnerExists(next);
      assertValidDateChange(stored.date, next.date);
      if (sameRecord(current, next)) {
        return undefined;
      }
      this.assertFactAddressesAvailable([next]);
      const now = Date.now();
      return composeOps([
        addPlaceOp(stampNewRecord(place, now)),
        updateFactOp(current, next, this.factOwnerStamps([current, next], now)),
        ...this.addressDeletionOps(current.addressId === next.addressId ? [] : [current.addressId]),
      ]);
    });
  }

  deleteFact(fact: FactRecord): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getFact(fact.id);
      if (current === undefined) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('fact', current.id);
      return composeOps([
        deleteFactOp(current, attachments, this.factOwnerStamps([current], Date.now())),
        ...this.addressDeletionOps([current.addressId]),
      ]);
    });
  }

  /**
   * Resolves agent-supplied adopter person ids against the family's current
   * partner order inside the write transaction. If a selected partner was
   * removed or reordered after the agent read the family, the marker is
   * derived from the live membership or the write is rejected, so a slot
   * marker can never silently attach to a different person.
   */
  private withBoundAdopters(fact: FactRecord, adoption: FactAdoptionBinding): FactRecord {
    if (fact.personId === undefined || fact.type !== 'ADOP') {
      throw new Error('adoptedByPersonIds is only valid for a person ADOP fact');
    }
    const requestedFamilyId = adoption.eventFamilyId;
    if (fact.eventFamilyId === undefined || requestedFamilyId === undefined) {
      throw new Error('adoptedByPersonIds requires an eventFamilyId');
    }
    if (fact.eventFamilyId !== requestedFamilyId) {
      throw new Error(
        `Event family changed from ${requestedFamilyId} to ${fact.eventFamilyId}; read the fact again before saving`,
      );
    }
    const family = this.repo.getFamily(requestedFamilyId);
    if (family === undefined) {
      throw new Error(`Family not found: ${requestedFamilyId}`);
    }
    const adopterIds = adoption.adopterIds;
    const partners =
      family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
    const ids = [...new Set(adopterIds)];
    if (ids.length !== adopterIds.length || ids.length === 0 || ids.length > 2) {
      throw new Error('adoptedByPersonIds must contain one or two distinct person ids');
    }
    const slots = ids.map((id) => partners.indexOf(id));
    if (slots.some((index) => index < 0 || index > 1)) {
      throw new Error(`Adopter is not a current partner of family ${family.id}; read family_get again`);
    }
    if (ids.length === 2) {
      if (partners.length < 2 || !slots.includes(0) || !slots.includes(1)) {
        throw new Error(`Both adopters must be the two current partners of family ${family.id}; read family_get again`);
      }
      return { ...fact, adoptedBy: 'BOTH' };
    }
    const adoptedBy = partners.length === 1 || slots[0] === 0 ? 'HUSB' : 'WIFE';
    return { ...fact, adoptedBy };
  }

  private normalizedFactMetadata(fact: FactRecord): FactRecord {
    const next: FactRecord = { ...fact };
    if (next.personId === undefined || (next.type !== 'ADOP' && next.type !== 'BIRT' && next.type !== 'CHR')) {
      delete next.eventFamilyId;
    }
    if (next.personId === undefined || next.type !== 'ADOP' || next.eventFamilyId === undefined) {
      delete next.adoptedBy;
      delete next.adoptionPhrase;
    }
    return next;
  }

  /**
   * Rejects newly supplied adoption/event-family metadata that does not fit a
   * person ADOP/BIRT/CHR event (or an ADOP fact for adoptedBy/adoptionPhrase).
   * Fields carried unchanged from the stored baseline are left to
   * `normalizedFactMetadata`, which strips them when a draft changes type or
   * clears the event family.
   */
  private assertFactAdoptionInput(fact: FactRecord, previous?: FactRecord): void {
    const unchanged = (key: 'eventFamilyId' | 'adoptedBy' | 'adoptionPhrase'): boolean =>
      previous !== undefined && previous[key] === fact[key];
    if (fact.eventFamilyId !== undefined) {
      const allowed =
        fact.personId !== undefined && (fact.type === 'ADOP' || fact.type === 'BIRT' || fact.type === 'CHR');
      if (!allowed) {
        if (!unchanged('eventFamilyId')) {
          throw new Error('eventFamilyId is only valid for a person ADOP, BIRT or CHR fact');
        }
      }
    }
    const adoptionOnly = fact.personId !== undefined && fact.type === 'ADOP' && fact.eventFamilyId !== undefined;
    if (fact.adoptedBy !== undefined) {
      if (!adoptionOnly) {
        if (!unchanged('adoptedBy')) {
          throw new Error('adoptedBy is only valid for a person ADOP fact with an eventFamilyId');
        }
      } else if (!['HUSB', 'WIFE', 'BOTH'].includes(fact.adoptedBy)) {
        throw new Error(`Invalid adoptedBy value: ${fact.adoptedBy}`);
      }
    }
    if (fact.adoptionPhrase !== undefined && !adoptionOnly && !unchanged('adoptionPhrase')) {
      throw new Error('adoptionPhrase is only valid for a person ADOP fact with an eventFamilyId');
    }
  }

  private mergeFactEdit(before: FactRecord, after: FactRecord, current: FactRecord): FactRecord {
    const merged: FactRecord = { ...current };
    const keys = new Set<keyof FactRecord>([
      ...(Object.keys(before) as Array<keyof FactRecord>),
      ...(Object.keys(after) as Array<keyof FactRecord>),
    ]);
    for (const key of keys) {
      if (key === 'id') {
        continue;
      }
      if (JSON.stringify(before[key]) === JSON.stringify(after[key])) {
        continue;
      }
      if (after[key] === undefined) {
        Reflect.deleteProperty(merged, key);
      } else {
        (merged as unknown as Record<string, unknown>)[key] = after[key];
      }
    }
    return merged;
  }

  private assertFactOwnerExists(fact: FactRecord): void {
    if (fact.personId !== undefined && this.repo.getPerson(fact.personId) === undefined) {
      throw new Error(`Person not found: ${fact.personId}`);
    }
    if (fact.familyId !== undefined && this.repo.getFamily(fact.familyId) === undefined) {
      throw new Error(`Family not found: ${fact.familyId}`);
    }
  }

  /** Validates the facts stored inside a person aggregate. */
  private assertPersonFacts(person: PersonRecord, previous?: PersonRecord): void {
    const previousFacts = new Map((previous?.facts ?? []).map((fact) => [fact.id, fact]));
    const seen = new Set<string>();
    for (const fact of person.facts) {
      if (typeof fact.id !== 'string' || fact.id === '') {
        throw new Error('A fact must have an id.');
      }
      if (seen.has(fact.id)) {
        throw new Error(`Duplicate fact id ${fact.id}.`);
      }
      seen.add(fact.id);
      if (fact.personId !== person.id) {
        throw new Error(`Fact ${fact.id} must belong to person ${person.id}.`);
      }
      this.assertFactType(fact);
      const previousFact = previousFacts.get(fact.id);
      if (previousFact === undefined || !sameDateContent(previousFact.date, fact.date)) {
        assertValidDateValue(fact.date);
      }
      this.assertFactAdoptionInput(fact, previousFact);
    }
  }

  /** Strips incompatible or stale adoption metadata from aggregate facts. */
  private normalizedPersonFacts(person: PersonRecord): PersonRecord {
    return {
      ...person,
      facts: person.facts.map((fact) => this.withExistingEventFamily(this.normalizedFactMetadata(fact))),
    };
  }

  /**
   * Rejects positive kinds outside the closed owner-specific list and
   * negated kinds that are not global events. A negated family event on a
   * person is a valid `NO MARR`-style claim.
   */
  private assertFactType(fact: FactRecord): void {
    const hasPerson = fact.personId !== undefined;
    const hasFamily = fact.familyId !== undefined;
    if (hasPerson === hasFamily) {
      throw new Error('fact must have exactly one owner');
    }
    const owner = hasPerson ? 'person' : 'family';
    const type: string = fact.type;
    const negatedEvent = fact.negation === true && isEventFactType(type);
    if (!isFactTypeForOwner(type, owner) && !negatedEvent) {
      throw new Error(`fact type ${type} is not valid for ${owner} facts`);
    }
    if (fact.negation === true && !isEventFactType(type)) {
      throw new Error(`fact type ${type} cannot carry a negation`);
    }
  }

  /**
   * A stale editor can name an event family that no longer exists. Clearing
   * the reference at write time keeps the save from failing the foreign key,
   * while a family restored by undo is preserved.
   */
  private withExistingEventFamily(fact: FactRecord): FactRecord {
    if (fact.eventFamilyId === undefined || this.repo.getFamily(fact.eventFamilyId) !== undefined) {
      return fact;
    }
    const rest = { ...fact };
    delete rest.eventFamilyId;
    delete rest.adoptedBy;
    delete rest.adoptionPhrase;
    return rest;
  }

  /**
   * The person/family aggregates whose edit instant a fact change moves. A
   * fact update can move a fact between owners, so the caller passes both
   * sides; duplicates collapse to one stamp per owner.
   */
  private factOwnerStamps(facts: readonly FactRecord[], now: number): FactOwnerStamp[] {
    const stamps = new Map<string, FactOwnerStamp>();
    for (const fact of facts) {
      if (fact.personId !== undefined) {
        const key = `person\u0000${fact.personId}`;
        if (!stamps.has(key)) {
          stamps.set(key, {
            targetType: 'person',
            targetId: fact.personId,
            before: this.repo.getPerson(fact.personId)?.updatedAt ?? now,
            after: now,
          });
        }
      } else if (fact.familyId !== undefined) {
        const key = `family\u0000${fact.familyId}`;
        if (!stamps.has(key)) {
          stamps.set(key, {
            targetType: 'family',
            targetId: fact.familyId,
            before: this.repo.getFamily(fact.familyId)?.updatedAt ?? now,
            after: now,
          });
        }
      }
    }
    return [...stamps.values()];
  }

  addNote(note: NewRecord<NoteRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      if (!note.targetType || !note.targetId) {
        throw new Error('A note must have a target.');
      }
      assertTargetAllowed('note', note.targetType);
      this.assertTargetExists(note.targetType, note.targetId);
      const now = Date.now();
      return addNoteOp({ ...note, createdAt: note.createdAt ?? now, updatedAt: now });
    });
  }

  /** Updates the note text; the owning target never changes. */
  updateNote(before: NewRecord<NoteRecord>, after: NewRecord<NoteRecord>): UndoRedoState {
    const stored = this.repo.getNote(before.id);
    if (stored === undefined) {
      return this.historyState();
    }
    const now = Date.now();
    return this.apply(updateNoteOp(stored, { ...stored, text: after.text, updatedAt: now }));
  }

  deleteNote(note: NewRecord<NoteRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getNote(note.id);
      if (current === undefined) {
        return undefined;
      }
      return deleteNoteOp(current);
    });
  }

  addMedia(media: NewMediaRecord): UndoRedoState {
    assertValidDateValue(media.date);
    return this.applyAfterCommit(() => {
      if ((media.targetType === undefined) !== (media.targetId === undefined)) {
        throw new Error('A media target needs both targetType and targetId.');
      }
      if (media.targetType !== undefined && media.targetId !== undefined) {
        assertTargetAllowed('mediaLink', media.targetType);
        this.assertTargetExists(media.targetType, media.targetId);
      }
      for (const link of media.links ?? []) {
        assertTargetAllowed('mediaLink', link.targetType);
        this.assertTargetExists(link.targetType, link.targetId);
      }
      const now = Date.now();
      const stamped = stampNewRecord(media as unknown as NewRecord<MediaRecord>, now);
      const seenTargets = new Set<string>();
      const links = media.links
        ?.filter((link) => {
          const key = `${link.targetType}\u0000${link.targetId}`;
          if (seenTargets.has(key)) {
            return false;
          }
          seenTargets.add(key);
          return true;
        })
        .map((link) => stampNewRecord(link, now));
      return addMediaOp(links === undefined ? stamped : { ...stamped, links });
    });
  }

  getMedia(id: string): MediaRecord | undefined {
    return this.repo.getMedia(id);
  }

  updateMedia(before: NewMediaRecord, after: NewMediaRecord): UndoRedoState {
    // Links are not persisted by this update path: attach, detach and relink
    // operations own the media_link rows and enforce the target policy there.
    assertValidDateChange(before.date, after.date);
    return this.applyAfterCommit(() => {
      const now = Date.now();
      const current =
        this.repo.getMedia(before.id) ?? stampStoredRecord<MediaRecord>(before as unknown as NewRecord<MediaRecord>);
      const merged: MediaRecord = { ...current };
      for (const key of ['title', 'path', 'date'] as const) {
        if (JSON.stringify(after[key]) !== JSON.stringify(before[key])) {
          (merged as unknown as Record<string, unknown>)[key] = after[key];
        }
      }
      assertValidDateChange(current.date, merged.date);
      if (sameRecordContent(current, merged)) {
        return undefined;
      }
      return updateMediaOp(current, stampRecordEdit(current, merged, now));
    });
  }

  deleteMedia(media: NewMediaRecord): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getMedia(media.id);
      if (current === undefined) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('media', current.id);
      return deleteMediaOp(current, attachments);
    });
  }

  attachMedia(link: NewMediaLinkRecord): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('mediaLink', link.targetType);
      this.assertTargetExists(link.targetType, link.targetId);
      const media = this.repo.getMedia(link.mediaId);
      if (
        media?.links?.some((existing) => existing.targetType === link.targetType && existing.targetId === link.targetId)
      ) {
        return undefined;
      }
      const primaryBefore = this.repo.listMediaLinksFor(link.targetType, link.targetId).map((entry) => entry.link);
      return attachMediaOp(stampNewRecord(link, Date.now()), primaryBefore);
    });
  }

  /** Attaches one media record to several targets in a single undo step. */
  attachMediaToTargets(mediaId: string, targets: readonly TargetRef[]): UndoRedoState {
    return this.applyAfterCommit(() => {
      const media = this.repo.getMedia(mediaId);
      if (media === undefined) {
        throw new Error(`media ${mediaId} no longer exists`);
      }
      for (const target of targets) {
        assertTargetAllowed('mediaLink', target.targetType);
        this.assertTargetExists(target.targetType, target.targetId);
      }
      const existing = new Set(media.links?.map((link) => `${link.targetType}\u0000${link.targetId}`) ?? []);
      const links: MediaLinkRecord[] = [];
      const now = Date.now();
      for (const target of targets) {
        const key = `${target.targetType}\u0000${target.targetId}`;
        if (existing.has(key)) {
          continue;
        }
        existing.add(key);
        links.push({
          id: crypto.randomUUID(),
          mediaId,
          targetType: target.targetType,
          targetId: target.targetId,
          createdAt: now,
          updatedAt: now,
        });
      }
      return links.length === 0 ? undefined : attachMediaLinksOp(links);
    });
  }

  updateMediaLink(before: NewRecord<MediaLinkRecord>, after: NewRecord<MediaLinkRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('mediaLink', after.targetType);
      this.assertTargetExists(after.targetType, after.targetId);
      const media = this.repo.getMedia(before.mediaId);
      const stored = media?.links?.find((link) => link.id === before.id);
      if (stored === undefined) {
        return undefined;
      }
      // The renderer supplies the full row; never let a mismatched id move the
      // update set to a different link while the target's primary flags change.
      const desired: NewRecord<MediaLinkRecord> = { ...after, id: stored.id, mediaId: stored.mediaId };
      if (
        (stored.targetType !== desired.targetType || stored.targetId !== desired.targetId) &&
        (media?.links ?? []).some(
          (link) =>
            link.id !== stored.id && link.targetType === desired.targetType && link.targetId === desired.targetId,
        )
      ) {
        return undefined;
      }
      if (
        stored.targetType === desired.targetType &&
        stored.targetId === desired.targetId &&
        JSON.stringify(stored.crop) === JSON.stringify(desired.crop) &&
        Boolean(stored.primary) === Boolean(desired.primary)
      ) {
        return undefined;
      }
      const stamped = stampRecordEdit(stored, desired, Date.now());
      if (stored.targetType !== stamped.targetType || stored.targetId !== stamped.targetId) {
        // Moving a link between targets keeps the repository's normalization
        // path; capture both targets so undo can restore their sibling flags.
        return updateMediaLinkOp(stored, stamped, {
          oldTarget: this.repo.listMediaLinksFor(stored.targetType, stored.targetId).map((entry) => entry.link),
          newTarget: this.repo.listMediaLinksFor(stamped.targetType, stamped.targetId).map((entry) => entry.link),
        });
      }
      const currentLinks = this.repo.listMediaLinksFor(stored.targetType, stored.targetId).map((entry) => entry.link);
      const nextLinks = currentLinks.map((link) => (link.id === stored.id ? { ...stamped } : { ...link }));
      if (desired.primary === true) {
        for (const link of nextLinks) {
          link.primary = link.id === stored.id ? true : false;
        }
      } else {
        const primary = nextLinks.find((link) => link.primary === true);
        if (primary === undefined) {
          const first = nextLinks[0];
          if (first !== undefined) {
            first.primary = true;
          }
        } else {
          for (const link of nextLinks) {
            if (link.id !== primary.id) {
              link.primary = false;
            }
          }
        }
      }
      const nextById = new Map(nextLinks.map((link) => [link.id, link]));
      const pairs = currentLinks.flatMap((link) => {
        const next = nextById.get(link.id);
        return next === undefined || JSON.stringify(next) === JSON.stringify(link)
          ? []
          : [{ before: link, after: next }];
      });
      return pairs.length === 0 ? undefined : updateMediaLinksOp(pairs);
    });
  }

  detachMedia(link: NewRecord<MediaLinkRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const media = this.repo.getMedia(link.mediaId);
      const stored = media?.links?.find((entry) => entry.id === link.id);
      if (media === undefined || stored === undefined) {
        return undefined;
      }
      return detachMediaOp(stored);
    });
  }

  // --- universal attachments --------------------------------------------------

  listContactsFor(targetType: string, targetId: string): ContactRecord[] {
    return this.repo.listContactsFor(targetType, targetId);
  }

  listAllContacts(): ContactRecord[] {
    return this.repo.listAllContacts();
  }

  addContact(contact: NewRecord<ContactRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('contact', contact.targetType);
      this.assertTargetExists(contact.targetType, contact.targetId);
      return addContactOp(stampNewRecord(contact, Date.now()));
    });
  }

  deleteContact(contact: NewRecord<ContactRecord>): UndoRedoState {
    const current =
      this.repo.listAllContacts().find((entry) => entry.id === contact.id) ?? stampStoredRecord<ContactRecord>(contact);
    return this.apply(deleteContactOp(current));
  }

  updateContact(before: NewRecord<ContactRecord>, after: NewRecord<ContactRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('contact', after.targetType);
      this.assertTargetExists(after.targetType, after.targetId);
      const current =
        this.repo.listAllContacts().find((entry) => entry.id === before.id) ?? stampStoredRecord<ContactRecord>(before);
      return updateContactOp(current, stampRecordEdit(current, after, Date.now()));
    });
  }

  // --- registries: repositories, addresses, fact types, header -----------------

  listRepositories(): RepositoryRecord[] {
    return this.repo.listRepositories();
  }

  addRepository(repository: NewRecord<RepositoryRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      this.assertAddressOwnerAvailable(repository.addressId, 'repository', repository.id);
      return addRepositoryOp(stampNewRecord(repository, Date.now()));
    });
  }

  updateRepository(before: NewRecord<RepositoryRecord>, after: NewRecord<RepositoryRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getRepository(before.id) ?? stampStoredRecord<RepositoryRecord>(before);
      if (sameRecordContent(current, after)) {
        return undefined;
      }
      this.assertAddressOwnerAvailable(after.addressId, 'repository', current.id);
      return composeOps([
        updateRepositoryOp(current, stampRecordEdit(current, after, Date.now())),
        ...this.addressDeletionOps(current.addressId === after.addressId ? [] : [current.addressId]),
      ]);
    });
  }

  deleteRepository(repository: NewRecord<RepositoryRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getRepository(repository.id);
      if (current === undefined) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('repository', current.id);
      const consumers = {
        sources: this.repo.listSourcesForRepository(current.id),
      };
      return composeOps([
        deleteRepositoryOp(current, attachments, consumers),
        ...this.addressDeletionOps([current.addressId]),
      ]);
    });
  }

  addAddress(address: NewRecord<AddressRecord>): UndoRedoState {
    return this.apply(addAddressOp(stampNewRecord(address, Date.now())));
  }

  getAddress(id: string): AddressRecord | undefined {
    return this.repo.getAddress(id);
  }

  listAddresses(): AddressRecord[] {
    return this.repo.listAddresses();
  }

  updateAddress(before: NewRecord<AddressRecord>, after: NewRecord<AddressRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getAddress(before.id) ?? stampStoredRecord<AddressRecord>(before);
      if (sameRecordContent(current, after)) {
        return undefined;
      }
      return updateAddressOp(current, stampRecordEdit(current, after, Date.now()));
    });
  }

  deleteAddress(address: NewRecord<AddressRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getAddress(address.id);
      if (current === undefined) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('address', current.id);
      const consumers = {
        repositories: this.repo.listRepositories().filter((entry) => entry.addressId === current.id),
        factIds: this.repo.listFactIdsForAddress(current.id),
      };
      return deleteAddressOp(current, attachments, consumers);
    });
  }

  addTask(task: NewRecord<TaskRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      for (const link of task.targets) {
        assertTargetAllowed('taskLink', link.targetType);
        this.assertTargetExists(link.targetType, link.targetId);
      }
      const now = Date.now();
      return addTaskOp({
        ...task,
        priority: normalizeTaskPriority(task.priority),
        status: normalizeTaskStatus(task.status),
        createdAt: task.createdAt ?? now,
        updatedAt: now,
      });
    });
  }

  listTasks(): TaskRecord[] {
    return this.repo.listTasks();
  }

  listTasksFor(targetType: string, targetId: string): TaskRecord[] {
    return this.repo.listTasksFor(targetType, targetId);
  }

  listTaskLinksFor(targetType: string, targetId: string): TaskTargetLink[] {
    return this.repo.listTaskLinksFor(targetType, targetId);
  }

  addTaskLink(link: TaskTargetLink): UndoRedoState {
    return this.applyAfterCommit(() => {
      assertTargetAllowed('taskLink', link.targetType);
      this.assertTargetExists(link.targetType, link.targetId);
      if (this.repo.getTask(link.taskId) === undefined) {
        throw new Error(`task ${link.taskId} no longer exists`);
      }
      if (this.repo.listTaskLinksFor(link.targetType, link.targetId).some((entry) => entry.taskId === link.taskId)) {
        return undefined;
      }
      return addTaskLinkOp(link);
    });
  }

  deleteTaskLink(link: TaskTargetLink): UndoRedoState {
    const current = this.repo.getTaskLink(link.id);
    if (current === undefined) {
      return this.historyState();
    }
    return this.apply(deleteTaskLinkOp(current));
  }

  updateTask(before: NewRecord<TaskRecord>, after: NewRecord<TaskRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      for (const link of after.targets) {
        assertTargetAllowed('taskLink', link.targetType);
        this.assertTargetExists(link.targetType, link.targetId);
      }
      const current = this.repo.getTask(before.id);
      if (current === undefined) {
        return undefined;
      }
      return updateTaskOp(current, {
        ...after,
        priority: normalizeTaskPriority(after.priority),
        status: normalizeTaskStatus(after.status),
        createdAt: current.createdAt,
        updatedAt: Date.now(),
      });
    });
  }

  deleteTask(task: NewRecord<TaskRecord>): UndoRedoState {
    return this.applyAfterCommit(() => {
      const current = this.repo.getTask(task.id);
      if (current === undefined) {
        return undefined;
      }
      const attachments = this.repo.listAttachmentsFor('task', current.id);
      return deleteTaskOp(current, attachments);
    });
  }

  // --- plumbing -------------------------------------------------------------

  /**
   * Deletes the private addresses owned by rows that are about to disappear.
   * Compose the returned ops before the owner delete: the inverse restores the
   * owner first, then its address and attachments.
   */
  private assertAddressOwnerAvailable(
    addressId: string | undefined,
    ownerKind: 'fact' | 'repository',
    ownerId: string,
  ): void {
    if (addressId === undefined) {
      return;
    }
    if (this.repo.getAddress(addressId) === undefined) {
      throw new Error(`address ${addressId} no longer exists`);
    }
    const otherFactId = this.repo
      .listFactIdsForAddress(addressId)
      .find((factId) => !(ownerKind === 'fact' && factId === ownerId));
    if (otherFactId !== undefined) {
      throw new Error(`address ${addressId} is already used by fact ${otherFactId}`);
    }
    const otherRepository = this.repo
      .listRepositories()
      .find((entry) => entry.addressId === addressId && !(ownerKind === 'repository' && entry.id === ownerId));
    if (otherRepository !== undefined) {
      throw new Error(`address ${addressId} is already used by repository ${otherRepository.id}`);
    }
  }

  private assertFactAddressesAvailable(facts: readonly FactRecord[]): void {
    const seen = new Set<string>();
    for (const fact of facts) {
      const addressId = fact.addressId;
      if (addressId === undefined) {
        continue;
      }
      if (seen.has(addressId)) {
        throw new Error(`address ${addressId} is already used by another fact`);
      }
      seen.add(addressId);
      this.assertAddressOwnerAvailable(addressId, 'fact', fact.id);
    }
  }

  private addressDeletionOps(addressIds: readonly (string | undefined)[]): Op[] {
    const ops: Op[] = [];
    const seen = new Set<string>();
    for (const id of addressIds) {
      if (id === undefined || seen.has(id)) {
        continue;
      }
      seen.add(id);
      const address = this.repo.getAddress(id);
      if (address === undefined) {
        continue;
      }
      const attachments = this.repo.listAttachmentsFor('address', address.id);
      const consumers = {
        repositories: this.repo.listRepositories().filter((entry) => entry.addressId === address.id),
        factIds: this.repo.listFactIdsForAddress(address.id),
      };
      ops.push(deleteAddressOp(address, attachments, consumers));
    }
    return ops;
  }

  /** Rejects a family with more than the two supported partner slots. */
  private familyMemberIds(family: FamilyRecord): string[] {
    return [
      ...new Set([
        ...family.partners,
        ...family.children,
        ...(family.partnerLinks ?? []).map((link) => link.personId),
        ...(family.childLinks ?? []).map((link) => link.childId),
      ]),
    ];
  }

  private assertPartnerLimit(family: FamilyRecord): void {
    if (family.partners.length > 2 || (family.partnerLinks?.length ?? 0) > 2) {
      throw new FamilyPartnerLimitError(family.id);
    }
  }

  /**
   * Updates may keep a legacy family that already has more than two partners,
   * but only for metadata edits and membership reductions. Introducing a new
   * partner (even by swapping one out) or growing the link set stays rejected.
   */
  private assertPartnerUpdateLimit(current: FamilyRecord, next: FamilyRecord): void {
    const currentPartners = this.partnerIds(current);
    const nextPartners = this.partnerIds(next);
    const currentLinks = current.partnerLinks?.length ?? 0;
    const nextLinks = next.partnerLinks?.length ?? 0;
    const currentSet = new Set(currentPartners);
    const introducesPartner = nextPartners.some((personId) => !currentSet.has(personId));
    const currentOverLimit = currentPartners.length > 2 || currentLinks > 2;
    // A legacy over-limit family may only be metadata-edited or reduced, so a
    // swap such as [P1, P2, P3] -> [P1, P4] is rejected even though the
    // candidate itself is within the limit.
    if (currentOverLimit && introducesPartner) {
      throw new FamilyPartnerLimitError(next.id);
    }
    if (nextPartners.length <= 2 && nextLinks <= 2) {
      return;
    }
    if (currentOverLimit && nextLinks <= currentLinks) {
      return;
    }
    throw new FamilyPartnerLimitError(next.id);
  }

  /**
   * Rejects a family whose partner/child links would close a parent cycle.
   * The family itself is part of the graph so a single update that reverses
   * an existing parent/child pair is caught too.
   */
  private assertFamilyAcyclic(family: FamilyRecord): void {
    const graph = [...this.repo.listFamiliesForGraph().filter((entry) => entry.id !== family.id), family];
    for (const childId of this.activeChildIds(family)) {
      for (const parentId of this.partnerIds(family)) {
        if (this.isAncestor(childId, parentId, graph)) {
          throw new ParentCycleError(childId, parentId);
        }
      }
    }
  }

  private familyHasCycle(family: FamilyRecord, graph: FamilyRecord[]): boolean {
    for (const childId of this.activeChildIds(family)) {
      for (const parentId of this.partnerIds(family)) {
        if (this.isAncestor(childId, parentId, graph)) {
          return true;
        }
      }
    }
    return false;
  }

  /** True when `ancestorId` is `personId` itself or one of their ancestors. */
  private isAncestor(ancestorId: string, personId: string, families: FamilyRecord[]): boolean {
    if (ancestorId === personId) {
      return true;
    }
    const seen = new Set<string>();
    const stack = [personId];
    while (stack.length > 0) {
      const current = stack.pop() as string;
      for (const family of families) {
        if (!this.activeChildIds(family).includes(current)) {
          continue;
        }
        for (const parent of this.partnerIds(family)) {
          if (parent === ancestorId) {
            return true;
          }
          if (!seen.has(parent)) {
            seen.add(parent);
            stack.push(parent);
          }
        }
      }
    }
    return false;
  }

  private mergeChangedFields(before: unknown, after: unknown, stored: unknown): unknown {
    if (JSON.stringify(before) === JSON.stringify(after)) {
      return stored;
    }
    if (Array.isArray(after) && before === undefined) {
      // An optional ID-bearing collection that was absent in the draft's
      // baseline: the stored rows are concurrent additions, not removals, so
      // keep them next to the draft's own new rows.
      const afterRows: unknown[] = after;
      const storedRows: unknown[] = Array.isArray(stored) ? stored : [];
      const afterIds = new Set<string>(
        afterRows.flatMap((entry) =>
          typeof entry === 'object' && entry !== null && 'id' in entry ? [(entry as { id: string }).id] : [],
        ),
      );
      const merged: unknown[] = [...afterRows];
      for (const entry of storedRows) {
        if (typeof entry === 'object' && entry !== null && 'id' in entry) {
          if (!afterIds.has((entry as { id: string }).id)) {
            merged.push(entry);
          }
        }
      }
      return merged;
    }
    if (Array.isArray(before) && Array.isArray(after)) {
      const beforeRows: unknown[] = before;
      const afterRows: unknown[] = after;
      const storedRows: unknown[] = Array.isArray(stored) ? stored : [];
      const beforeById = new Map<string, unknown>(
        beforeRows.flatMap((entry) =>
          typeof entry === 'object' && entry !== null && 'id' in entry
            ? [[(entry as { id: string }).id, entry] as const]
            : [],
        ),
      );
      const storedById = new Map<string, unknown>(
        storedRows.flatMap((entry) =>
          typeof entry === 'object' && entry !== null && 'id' in entry
            ? [[(entry as { id: string }).id, entry] as const]
            : [],
        ),
      );
      const afterIds = new Set<string>(
        afterRows.flatMap((entry) =>
          typeof entry === 'object' && entry !== null && 'id' in entry ? [(entry as { id: string }).id] : [],
        ),
      );
      const merged: unknown[] = afterRows.flatMap((entry) => {
        if (typeof entry !== 'object' || entry === null || !('id' in entry)) {
          return [entry];
        }
        const id = (entry as { id: string }).id;
        const previous = beforeById.get(id);
        const storedEntry = storedById.get(id);
        if (previous === undefined) {
          return [entry];
        }
        if (JSON.stringify(previous) === JSON.stringify(entry)) {
          return storedEntry === undefined ? [] : [storedEntry];
        }
        if (storedEntry === undefined) {
          throw new Error(`cannot merge deleted row ${id}`);
        }
        return [this.mergeChangedFields(previous, entry, storedEntry)];
      });
      for (const entry of storedRows) {
        if (typeof entry === 'object' && entry !== null && 'id' in entry) {
          const id = (entry as { id: string }).id;
          if (!beforeById.has(id) && !afterIds.has(id)) {
            merged.push(entry);
          }
        }
      }
      return merged;
    }
    if (
      typeof before === 'object' &&
      before !== null &&
      typeof after === 'object' &&
      after !== null &&
      !Array.isArray(before) &&
      !Array.isArray(after) &&
      typeof stored === 'object' &&
      stored !== null &&
      !Array.isArray(stored)
    ) {
      const beforeRecord = before as Record<string, unknown>;
      const afterRecord = after as Record<string, unknown>;
      const storedRecord = stored as Record<string, unknown>;
      const merged: Record<string, unknown> = { ...storedRecord };
      for (const key of new Set([...Object.keys(beforeRecord), ...Object.keys(afterRecord)])) {
        merged[key] = this.mergeChangedFields(beforeRecord[key], afterRecord[key], storedRecord[key]);
      }
      // The adoption marker is meaningful only with an event family. A stale
      // draft can clear eventFamilyId while its adoption fields still equal
      // the baseline and therefore survive the merge; drop them together.
      if (merged['eventFamilyId'] === undefined || merged['eventFamilyId'] === null) {
        delete merged['adoptedBy'];
        delete merged['adoptionPhrase'];
      }
      return merged;
    }
    return after;
  }

  private mergePersonEdit(
    before: NewRecord<PersonRecord>,
    after: NewRecord<PersonRecord>,
    current: PersonRecord,
  ): PersonRecord {
    const previousNames = new Map(before.names.map((name) => [name.id, name]));
    const currentNames = new Map(current.names.map((name) => [name.id, name]));
    const afterNameIds = new Set(after.names.map((name) => name.id));
    const names: PersonRecord['names'] = [];
    for (const name of after.names) {
      const previous = previousNames.get(name.id);
      const stored = currentNames.get(name.id);
      if (previous === undefined) {
        names.push(name);
      } else if (JSON.stringify(previous) === JSON.stringify(name)) {
        if (stored !== undefined) {
          names.push(stored);
        }
      } else {
        if (stored === undefined) {
          throw new Error(`cannot merge deleted name ${name.id}`);
        }
        names.push(this.mergeChangedFields(previous, name, stored) as PersonRecord['names'][number]);
      }
    }
    for (const name of current.names) {
      if (!previousNames.has(name.id) && !afterNameIds.has(name.id)) {
        names.push(name);
      }
    }
    const previousFacts = new Map(before.facts.map((fact) => [fact.id, fact]));
    const currentFacts = new Map(current.facts.map((fact) => [fact.id, fact]));
    const afterFactIds = new Set(after.facts.map((fact) => fact.id));
    const facts: PersonRecord['facts'] = [];
    for (const fact of after.facts) {
      const previous = previousFacts.get(fact.id);
      const stored = currentFacts.get(fact.id);
      if (previous === undefined) {
        facts.push(fact);
      } else if (JSON.stringify(previous) === JSON.stringify(fact)) {
        if (stored !== undefined) {
          facts.push(stored);
        }
      } else {
        if (stored === undefined) {
          throw new Error(`cannot merge deleted fact ${fact.id}`);
        }
        facts.push(this.mergeChangedFields(previous, fact, stored) as PersonRecord['facts'][number]);
      }
    }
    for (const fact of current.facts) {
      if (!previousFacts.has(fact.id) && !afterFactIds.has(fact.id)) {
        facts.push(fact);
      }
    }

    return {
      id: current.id,
      sex: after.sex === before.sex ? current.sex : after.sex,
      names,
      facts,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
    };
  }

  /** Applies the derived partner/child order used by every family view. */
  private orderFamily(family: FamilyRecord): FamilyRecord {
    const personById = new Map<string, PersonRecord>();
    for (const personId of new Set([
      ...family.partners,
      ...family.children,
      ...(family.partnerLinks ?? []).map((link) => link.personId),
      ...(family.childLinks ?? []).map((link) => link.childId),
    ])) {
      const person = this.repo.getPerson(personId);
      if (person !== undefined) {
        personById.set(personId, person);
      }
    }
    return sortFamilyLinks(family, personById);
  }

  /** Parent ids from explicit partner links when present, else the flat list. */
  private partnerIds(family: FamilyRecord): string[] {
    return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
  }

  private activeChildIds(family: FamilyRecord): string[] {
    return family.childLinks !== undefined ? family.childLinks.map((link) => link.childId) : family.children;
  }

  private apply(op: Op): UndoRedoState {
    // The mutation and the undo entry must commit together; the op joins the
    // undo stack only after COMMIT so a failed write leaves no phantom entry.
    this.repo.transaction(() => {
      op.apply({ repo: this.repo });
    });
    this.queue.push(op);
    return this.historyState();
  }

  /**
   * Applies a mutation inside one transaction and publishes it to the undo
   * stack only after COMMIT succeeds. A failed save must not leave a phantom
   * undo entry or discard the redo history.
   */
  private applyAfterCommit(build: () => Op | undefined): UndoRedoState {
    let op: Op | undefined;
    this.repo.transaction(() => {
      op = build();
      if (op === undefined) {
        return;
      }
      op.apply({ repo: this.repo });
    });
    if (op !== undefined) {
      this.queue.push(op);
    }
    return this.historyState();
  }

  private historyState(): UndoRedoState {
    return { canUndo: this.queue.canUndo(), canRedo: this.queue.canRedo() };
  }
}
