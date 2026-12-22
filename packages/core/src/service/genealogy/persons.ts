import type {
  FamilyRecord,
  FamilyTarget,
  NewRecord,
  PersonRecord,
  RelativeIntent,
  RelativeRelation,
} from '@doru/domain';
import {
  duplicateError,
  invalidError,
  normalizeFamilyInput,
  normalizeOptionalId,
  normalizePersonInput,
  normalizePersonName,
  normalizeRequiredId,
  normalizeSex,
  normalizeText,
  notFoundError,
  staleError,
  stampStoredRecord,
  stampNewRecord,
  stampRecordEdit,
  NAME_FIELDS,
} from '@doru/domain';
import {
  addPersonOp,
  addRelativeOp,
  composeOps,
  deletePersonOp,
  updatePersonOp,
  type NestedAttachments,
} from '@doru/store/internal';
import {
  addressDeletionOps,
  applyAfterCommit,
  assertFactAddressesAvailable,
  assertPartnerLimit,
  assertFamilyAcyclic,
  familyDeletionOps,
  familyMemberIdsOf,
  historyState,
  samePersonContent,
  type ServiceContext,
} from './context';
import {
  addFamilyRecord,
  assertSpousePairAvailable,
  familyEditOp,
  familyWithChild,
  familyWithPartner,
  linkParentIntoPairFamily,
  newFamily,
  spouseFamily,
} from './families';
import { assertPlaceExists } from './context';

function validatePersonReferences(ctx: ServiceContext, person: NewRecord<PersonRecord>): void {
  const facts = person.facts;
  for (const fact of facts) {
    if (fact.placeId !== undefined) {
      assertPlaceExists(ctx, fact.placeId);
    }
    if (fact.eventFamilyId !== undefined && ctx.repo.getFamily(fact.eventFamilyId) === undefined) {
      throw notFoundError('eventFamilyId', `Family not found: ${fact.eventFamilyId}`, { familyId: fact.eventFamilyId });
    }
  }
  assertFactAddressesAvailable(ctx, facts);
}

function mergeChangedFields(before: unknown, after: unknown, stored: unknown): unknown {
  if (JSON.stringify(before) === JSON.stringify(after)) {
    return stored;
  }
  if (Array.isArray(after) && before === undefined) {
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
        throw staleError('id', `cannot merge deleted row ${id}`);
      }
      return [mergeChangedFields(previous, entry, storedEntry)];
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
      merged[key] = mergeChangedFields(beforeRecord[key], afterRecord[key], storedRecord[key]);
    }
    if (merged['eventFamilyId'] === undefined || merged['eventFamilyId'] === null) {
      delete merged['adoptedBy'];
      delete merged['adoptionPhrase'];
    }
    return merged;
  }
  return after;
}

function mergePersonEdit(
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
        throw staleError('names', `cannot merge deleted name ${name.id}`);
      }
      names.push(mergeChangedFields(previous, name, stored) as PersonRecord['names'][number]);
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
        throw staleError('facts', `cannot merge deleted fact ${fact.id}`);
      }
      facts.push(mergeChangedFields(previous, fact, stored) as PersonRecord['facts'][number]);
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

export function addPerson(ctx: ServiceContext, personInput: NewRecord<PersonRecord>) {
  return applyAfterCommit(ctx, () => {
    const normalized = normalizePersonInput(personInput);
    validatePersonReferences(ctx, normalized);
    const now = Date.now();
    const stamped = stampNewRecord(normalized, now);
    return addPersonOp({ ...stamped, createdAt: now, updatedAt: now });
  });
}

export function updatePerson(
  ctx: ServiceContext,
  beforeInput: NewRecord<PersonRecord>,
  afterInput: NewRecord<PersonRecord>,
) {
  return applyAfterCommit(ctx, () => {
    const now = Date.now();
    const rawBefore = normalizePersonInput(beforeInput);
    const rawAfter = normalizePersonInput(afterInput, { previous: ctx.repo.getPerson(beforeInput.id) });
    const current = ctx.repo.getPerson(beforeInput.id) ?? stampStoredRecord<PersonRecord>(rawBefore);
    const merged = mergePersonEdit(rawBefore, rawAfter, current);
    const normalized = normalizePersonInput(merged, { previous: current });
    validatePersonReferences(ctx, normalized);
    if (samePersonContent(current, normalized)) {
      return undefined;
    }
    const removed: NestedAttachments[] = [];
    const nextFacts = new Map(normalized.facts.map((fact) => [fact.id, fact]));
    const removedAddresses: Array<string | undefined> = [];
    for (const fact of current.facts) {
      const nextFact = nextFacts.get(fact.id);
      if (nextFact === undefined) {
        removed.push({
          targetType: 'fact',
          targetId: fact.id,
          attachments: ctx.repo.listAttachmentsFor('fact', fact.id),
        });
        removedAddresses.push(fact.addressId);
      } else if (nextFact.addressId !== fact.addressId) {
        removedAddresses.push(fact.addressId);
      }
    }
    return composeOps([
      updatePersonOp(current, stampRecordEdit(current, normalized, now), removed),
      ...addressDeletionOps(ctx, removedAddresses),
    ]);
  });
}

export interface PersonNamePatch {
  id?: string | undefined;
  type?: string | undefined;
  namePrefix?: string | undefined;
  givenName?: string | undefined;
  middleName?: string | undefined;
  patronymic?: string | undefined;
  surnamePrefix?: string | undefined;
  surname?: string | undefined;
  nameSuffix?: string | undefined;
  nickname?: string | undefined;
}

export interface PersonUpdatePatch {
  sex?: string | undefined;
  names?: readonly PersonNamePatch[] | undefined;
  removeNameIds?: readonly string[] | undefined;
}

/**
 * Applies an agent/tool-shaped person patch (sex, name edits/additions and
 * name removals by id) to the live record. The facade validates the final
 * person with the same rules as a full update.
 */
export function patchPerson(ctx: ServiceContext, personId: string, patch: PersonUpdatePatch) {
  const id = normalizeOptionalId(personId, 'personId');
  if (id === undefined) {
    throw invalidError('personId', 'A person id is required.');
  }
  const current = ctx.repo.getPerson(id);
  if (current === undefined) {
    throw notFoundError('personId', `Person not found: ${id}`, { personId: id });
  }
  if (patch.sex === undefined && patch.names === undefined && patch.removeNameIds === undefined) {
    throw invalidError('update_person', 'update_person requires "sex", "names" or "removeNameIds" to change');
  }
  let names = current.names;
  if (patch.names !== undefined || patch.removeNameIds !== undefined) {
    const existingById = new Map(current.names.map((name) => [name.id, name]));
    const removeIds = new Set<string>();
    for (const rawId of patch.removeNameIds ?? []) {
      const removeId = normalizeText(rawId, 'removeNameIds');
      if (removeId === undefined) {
        throw invalidError('removeNameIds', 'Name ids must not be empty.');
      }
      if (removeIds.has(removeId)) {
        throw duplicateError('removeNameIds', `Duplicate name id in removeNameIds: ${removeId}`);
      }
      if (!existingById.has(removeId)) {
        throw notFoundError('removeNameIds', `Unknown name id "${removeId}" for person ${current.id}`);
      }
      removeIds.add(removeId);
    }
    const edited = new Map<string, ReturnType<typeof normalizePersonName>>();
    const added: PersonRecord['names'] = [];
    const seenIds = new Set<string>();
    for (const input of patch.names ?? []) {
      const rawId = input.id !== undefined && input.id.trim() !== '' ? input.id.trim() : undefined;
      if (rawId !== undefined) {
        if (removeIds.has(rawId)) {
          throw invalidError('names', `Name id "${rawId}" cannot be edited and removed in the same call`);
        }
        if (seenIds.has(rawId)) {
          throw duplicateError('names', `Duplicate name id in update_person: ${rawId}`);
        }
        seenIds.add(rawId);
        const existing = existingById.get(rawId);
        if (existing === undefined) {
          throw notFoundError(
            'names',
            `Unknown name id "${rawId}" for person ${current.id}; omit id to add a new name`,
          );
        }
        const candidate: Record<string, unknown> = { id: rawId };
        if (input.type !== undefined) {
          candidate['type'] = input.type;
        } else if (existing.type !== undefined) {
          candidate['type'] = existing.type;
        }
        for (const field of NAME_FIELDS) {
          if (input[field] !== undefined) {
            candidate[field] = input[field];
          } else if (existing[field] !== undefined) {
            candidate[field] = existing[field];
          }
        }
        edited.set(rawId, normalizePersonName(candidate, `names.${rawId}`));
      } else {
        const candidate: Record<string, unknown> = { id: crypto.randomUUID() };
        if (input.type !== undefined) {
          candidate['type'] = input.type;
        }
        for (const field of NAME_FIELDS) {
          if (input[field] !== undefined) {
            candidate[field] = input[field];
          }
        }
        const created = normalizePersonName(candidate, 'names');
        if (created !== undefined) {
          added.push(created);
        }
      }
    }
    names = [
      ...current.names.flatMap((name) => {
        if (removeIds.has(name.id)) {
          return [];
        }
        if (edited.has(name.id)) {
          const next = edited.get(name.id);
          return next === undefined ? [] : [next];
        }
        return [name];
      }),
      ...added,
    ];
  }
  const sex = patch.sex !== undefined ? normalizeSex(patch.sex) : current.sex;
  return updatePerson(ctx, current, { ...current, sex, names });
}

/**
 * Deletes the person together with their family links and every attachment
 * (notes, citations, media links, contacts, …) — one undo step restores
 * everything, attachments included. Families left with fewer than two
 * distinct members are deleted with the person.
 */
export function deletePerson(ctx: ServiceContext, person: NewRecord<PersonRecord>) {
  return applyAfterCommit(ctx, () => {
    const current = ctx.repo.getPerson(person.id);
    if (current === undefined) {
      return undefined;
    }
    const links: Array<{ before: FamilyRecord; after: FamilyRecord }> = [];
    const deletedFamilies: FamilyRecord[] = [];
    for (const family of ctx.repo.listFamiliesForPerson(current.id)) {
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
    const attachments = ctx.repo.listAttachmentsFor('person', current.id);
    const nested: NestedAttachments[] = [];
    for (const fact of current.facts) {
      nested.push({
        targetType: 'fact',
        targetId: fact.id,
        attachments: ctx.repo.listAttachmentsFor('fact', fact.id),
      });
    }
    return composeOps([
      ...deletedFamilies.flatMap((family) => familyDeletionOps(ctx, family)),
      deletePersonOp(
        current,
        links,
        attachments,
        nested,
        deletedFamilies.map((family) => family.id),
      ),
      ...addressDeletionOps(
        ctx,
        current.facts.map((fact) => fact.addressId),
      ),
    ]);
  });
}

function validateRelativeRelation(relation: string): RelativeRelation {
  if (relation !== 'child' && relation !== 'spouse' && relation !== 'parent' && relation !== 'sibling') {
    throw invalidError('relation', `Unknown relative relation: ${relation}`);
  }
  return relation;
}

function normalizeFamilyTarget(target: FamilyTarget | undefined): FamilyTarget | undefined {
  if (target === undefined) {
    return undefined;
  }
  switch (target.kind) {
    case 'family': {
      const familyId = normalizeText(target.familyId, 'familyId');
      return familyId === undefined ? undefined : { kind: 'family', familyId };
    }
    case 'new-union':
      return { kind: 'new-union', anchorPersonId: normalizeRequiredId(target.anchorPersonId, 'anchorPersonId') };
    case 'new-parent-family':
      return { kind: 'new-parent-family', childId: normalizeRequiredId(target.childId, 'childId') };
    default:
      throw invalidError('target', 'Unknown family target.');
  }
}

function validateCreatedFamily(
  ctx: ServiceContext,
  family: NewRecord<FamilyRecord>,
  allowedMissingPersonId: string,
): void {
  const normalized = normalizeFamilyInput(family);
  for (const personId of familyMemberIdsOf(normalized)) {
    if (personId === allowedMissingPersonId) {
      continue;
    }
    if (ctx.repo.getPerson(personId) === undefined) {
      throw notFoundError('personId', `Person not found: ${personId}`, { personId });
    }
  }
  assertPartnerLimit(normalized);
  const asStored: FamilyRecord = {
    ...normalized,
    createdAt: 0,
    updatedAt: 0,
  };
  assertFamilyAcyclic(ctx, asStored);
}

export function addRelative(
  ctx: ServiceContext,
  relationInput: RelativeRelation,
  anchorId: string,
  personInput: NewRecord<PersonRecord>,
  target?: FamilyTarget,
) {
  const relation = validateRelativeRelation(relationInput);
  const normalizedTarget = normalizeFamilyTarget(target);
  return applyAfterCommit(ctx, () => {
    if (ctx.repo.getPerson(anchorId) === undefined) {
      throw notFoundError('anchorId', `Cannot add a relative: person ${anchorId} does not exist`, {
        personId: anchorId,
      });
    }
    const normalized = normalizePersonInput(personInput);
    validatePersonReferences(ctx, normalized);
    const now = Date.now();
    const resolved = normalizedTarget ?? defaultFamilyTarget(ctx, relation, anchorId);
    const plan = planRelative(ctx, { relation, anchorPersonId: anchorId, target: resolved }, normalized.id, now);
    for (const link of plan.links) {
      validateCreatedFamily(ctx, link.after, normalized.id);
    }
    if (plan.created !== undefined) {
      validateCreatedFamily(ctx, plan.created, normalized.id);
    }
    const stampedPerson = stampNewRecord(normalized, now);
    return addRelativeOp({ ...stampedPerson, createdAt: now, updatedAt: now }, plan.links, plan.created);
  });
}

/**
 * Links an existing person to an anchor as a child, spouse, parent or
 * sibling without creating a new person record.
 */
export function linkRelative(
  ctx: ServiceContext,
  relationInput: RelativeRelation,
  anchorId: string,
  relativeId: string,
  target?: FamilyTarget,
): { familyId: string; state: ReturnType<typeof historyState> } {
  const relation = validateRelativeRelation(relationInput);
  const normalizedTarget = normalizeFamilyTarget(target);
  if (anchorId === relativeId) {
    throw invalidError('relativeId', `Cannot link ${relativeId} as their own ${relation}`);
  }
  if (ctx.repo.getPerson(anchorId) === undefined) {
    throw notFoundError('anchorId', `Cannot add a relative: person ${anchorId} does not exist`, { personId: anchorId });
  }
  if (ctx.repo.getPerson(relativeId) === undefined) {
    throw notFoundError('relativeId', `Cannot link a relative: person ${relativeId} does not exist`, {
      personId: relativeId,
    });
  }
  if (relation === 'spouse') {
    assertSpousePairAvailable(ctx, anchorId, relativeId);
  }
  const resolved = normalizedTarget ?? defaultFamilyTarget(ctx, relation, anchorId);
  const now = Date.now();
  if (resolved.kind === 'family') {
    const familyId = resolved.familyId;
    let resolvedFamilyId = familyId;
    const state = applyAfterCommit(ctx, () => {
      const family = ctx.repo.getFamily(familyId);
      if (family === undefined) {
        throw notFoundError('familyId', `Cannot add a relative: family ${familyId} does not exist`, { familyId });
      }
      if (ctx.repo.getPerson(anchorId) === undefined) {
        throw notFoundError('anchorId', `Cannot add a relative: person ${anchorId} does not exist`, {
          personId: anchorId,
        });
      }
      if (ctx.repo.getPerson(relativeId) === undefined) {
        throw notFoundError('relativeId', `Cannot link a relative: person ${relativeId} does not exist`, {
          personId: relativeId,
        });
      }
      const linkedAsChild = family.children.includes(relativeId);
      const linkedAsPartner = family.partners.includes(relativeId);
      if ((relation === 'child' || relation === 'sibling') && linkedAsChild) {
        throw duplicateError('relativeId', `Person ${relativeId} is already a child in family ${family.id}`);
      }
      if ((relation === 'parent' || relation === 'spouse') && linkedAsPartner) {
        throw duplicateError('relativeId', `Person ${relativeId} is already a partner in family ${family.id}`);
      }
      if (relation === 'spouse') {
        assertSpousePairAvailable(ctx, anchorId, relativeId);
      }
      if (relation === 'parent' && !family.children.includes(anchorId)) {
        throw invalidError('relation', 'A parent can only be added to a family where the anchor is a child');
      }
      if (relation === 'parent' && family.partners.length === 1) {
        const existingPartnerId = family.partners[0] as string;
        const pairFamily = spouseFamily(ctx, existingPartnerId, relativeId);
        if (pairFamily !== undefined && pairFamily.id !== family.id) {
          const merged = linkParentIntoPairFamily(ctx, family, pairFamily, relativeId, now);
          resolvedFamilyId = merged.familyId;
          return merged.op;
        }
      }
      const plan = planRelative(
        ctx,
        { relation, anchorPersonId: anchorId, target: { kind: 'family', familyId } },
        relativeId,
        now,
      );
      const link = plan.links[0];
      if (link === undefined) {
        throw invalidError('familyId', `Cannot link ${relativeId} to ${anchorId}: no family was resolved`);
      }
      return familyEditOp(ctx, family, link.after);
    });
    return { familyId: resolvedFamilyId, state };
  }
  const plan = planRelative(ctx, { relation, anchorPersonId: anchorId, target: resolved }, relativeId, now);
  if (plan.created !== undefined) {
    const created = stampNewRecord(plan.created, now);
    const state = addFamilyRecord(ctx, created, {
      ...(relation === 'spouse' ? { precheck: () => assertSpousePairAvailable(ctx, anchorId, relativeId) } : {}),
      ...(relation === 'spouse' ? { redoGuard: () => spouseFamily(ctx, anchorId, relativeId) === undefined } : {}),
    });
    return { familyId: created.id, state };
  }
  throw invalidError('familyId', `Cannot link ${relativeId} to ${anchorId}: no family was resolved`);
}

function defaultFamilyTarget(ctx: ServiceContext, relation: RelativeRelation, anchorId: string): FamilyTarget {
  if (relation === 'spouse') {
    return { kind: 'new-union', anchorPersonId: anchorId };
  }
  if (relation === 'sibling') {
    const parentFamily = ctx.repo.listFamiliesForPerson(anchorId).find((family) => family.children.includes(anchorId));
    return parentFamily
      ? { kind: 'family', familyId: parentFamily.id }
      : { kind: 'new-parent-family', childId: anchorId };
  }
  if (relation === 'parent') {
    const candidates = ctx.repo
      .listFamiliesForPerson(anchorId)
      .filter((family) => family.children.includes(anchorId) && family.partners.length < 2);
    const parentFamily = candidates.find((family) => family.partners.length === 1) ?? candidates[0];
    return parentFamily
      ? { kind: 'family', familyId: parentFamily.id }
      : { kind: 'new-parent-family', childId: anchorId };
  }
  const partnerFamily = ctx.repo.listFamiliesForPerson(anchorId).find((family) => family.partners.includes(anchorId));
  return partnerFamily
    ? { kind: 'family', familyId: partnerFamily.id }
    : { kind: 'new-union', anchorPersonId: anchorId };
}

function planRelative(
  ctx: ServiceContext,
  intent: RelativeIntent,
  relativeId: string,
  now: number,
): { links: Array<{ before: FamilyRecord; after: FamilyRecord }>; created: FamilyRecord | undefined } {
  if (intent.target.kind === 'new-parent-family') {
    return planNewParentFamily(intent, relativeId, now);
  }
  if (intent.target.kind === 'new-union') {
    return planNewUnion(intent, relativeId, now);
  }
  const family = ctx.repo.getFamily(intent.target.familyId);
  if (!family) {
    throw notFoundError('familyId', `Cannot add a relative: family ${intent.target.familyId} does not exist`, {
      familyId: intent.target.familyId,
    });
  }
  const isPartner = family.partners.includes(intent.anchorPersonId);
  const isChild = family.children.includes(intent.anchorPersonId);
  let after: FamilyRecord;
  switch (intent.relation) {
    case 'child':
      if (!isPartner) {
        throw invalidError('relation', 'A child can only be added to a family where the anchor is a partner');
      }
      after = familyWithChild(family, relativeId, now);
      break;
    case 'sibling':
      if (!isChild) {
        throw invalidError('relation', 'A sibling can only be added to a family where the anchor is a child');
      }
      after = familyWithChild(family, relativeId, now);
      break;
    case 'parent':
      if (!isChild) {
        throw invalidError('relation', 'A parent can only be added to a family where the anchor is a child');
      }
      after = familyWithPartner(family, relativeId, now);
      break;
    case 'spouse':
      if (!isPartner) {
        throw invalidError('relation', 'A spouse can only be added to a family where the anchor is a partner');
      }
      after = familyWithPartner(family, relativeId, now);
      break;
  }
  return { links: [{ before: family, after }], created: undefined };
}

function planNewUnion(intent: RelativeIntent, relativeId: string, now: number): { links: []; created: FamilyRecord } {
  if (intent.relation !== 'child' && intent.relation !== 'spouse') {
    throw invalidError('target', 'A new union can only be used for a child or a spouse');
  }
  const partners = intent.relation === 'spouse' ? [intent.anchorPersonId, relativeId] : [intent.anchorPersonId];
  const children = intent.relation === 'child' ? [relativeId] : [];
  return { links: [], created: stampNewRecord(newFamily(partners, children), now) };
}

function planNewParentFamily(
  intent: RelativeIntent,
  relativeId: string,
  now: number,
): { links: []; created: FamilyRecord } {
  if (intent.relation !== 'parent' && intent.relation !== 'sibling') {
    throw invalidError('target', 'A new parent family can only be used for a parent or a sibling');
  }
  if (
    intent.relation === 'parent' &&
    intent.target.kind === 'new-parent-family' &&
    intent.target.childId !== intent.anchorPersonId
  ) {
    throw invalidError(
      'target',
      `Cannot add a parent: the target child ${intent.target.childId} does not match the anchor ${intent.anchorPersonId}`,
    );
  }
  const partners = intent.relation === 'parent' ? [relativeId] : [];
  const children = intent.relation === 'parent' ? [intent.anchorPersonId] : [intent.anchorPersonId, relativeId];
  return { links: [], created: stampNewRecord(newFamily(partners, children), now) };
}
