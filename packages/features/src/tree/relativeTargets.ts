import type { FamilyRecord, FamilyTarget, NewRecord, PersonRecord, RelativeRelation } from '@doru/domain';
import { disambiguateLabels, familyLabel, personLabel } from '@doru/ui/domain';
import { nls } from '../nls';

/** One row of a relation submenu: an existing family or a new one. */
interface RelativeTargetOption {
  /** Stable id inside the submenu; also the React key. */
  id: string;
  target: FamilyTarget;
  /** Partner name, family label or "Without a partner". */
  label: string;
  /** Extra explanation, such as "Existing family" or "New family". */
  hint?: string | undefined;
  /** The other partner whose avatar the row can show. */
  partnerId?: string | undefined;
  /** Children already in the family; shown as a count on child options. */
  childCount: number;
  /** The trailing row that creates a fresh family. */
  startsNewFamily?: boolean | undefined;
}

export type RelativeTargetChoice =
  | { kind: 'direct'; target: FamilyTarget }
  | { kind: 'submenu'; title: string; options: RelativeTargetOption[] };

function direct(target: FamilyTarget): RelativeTargetChoice {
  return { kind: 'direct', target };
}

function existingFamilyOptions(
  families: readonly NewRecord<FamilyRecord>[],
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
): RelativeTargetOption[] {
  const labels = disambiguateLabels(
    families,
    families.map((family) => familyLabel(family, personById)),
    personById,
  );
  return families.map((family, index) => ({
    id: family.id,
    target: { kind: 'family', familyId: family.id },
    label: labels[index] ?? familyLabel(family, personById),
    childCount: family.children.length,
  }));
}

/**
 * Resolves where a relation added from a person card should go.
 *
 * A single possible target starts the draft directly; an ambiguous action
 * returns the submenu title and rows instead. The family labels reuse the
 * shared disambiguation helper so duplicate partner sets, absent partners and
 * parentless unions stay distinguishable.
 */
export function resolveRelativeTarget(
  relation: RelativeRelation,
  personId: string,
  families: readonly NewRecord<FamilyRecord>[],
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
): RelativeTargetChoice {
  if (relation === 'spouse') {
    return direct({ kind: 'new-union', anchorPersonId: personId });
  }

  if (relation === 'child') {
    const partnerFamilies = families.filter((family) => family.partners.includes(personId));
    if (partnerFamilies.length === 0) {
      return direct({ kind: 'new-union', anchorPersonId: personId });
    }
    const onlyFamily = partnerFamilies[0];
    if (partnerFamilies.length === 1 && onlyFamily !== undefined) {
      return direct({ kind: 'family', familyId: onlyFamily.id });
    }

    const otherPartners = partnerFamilies.map((family) => family.partners.find((id) => id !== personId));
    const baseLabels = otherPartners.map((otherId) => {
      if (otherId === undefined) {
        return nls.t('tree.canvas.relative.noPartner');
      }
      return personLabel(personById.get(otherId));
    });
    const labels = disambiguateLabels(partnerFamilies, baseLabels, personById);
    const options = partnerFamilies.map((family, index): RelativeTargetOption => {
      const otherId = otherPartners[index];
      const hasPartner = otherId !== undefined && personById.has(otherId);
      return {
        id: family.id,
        target: { kind: 'family', familyId: family.id },
        label: labels[index] ?? baseLabels[index] ?? familyLabel(family, personById),
        ...(hasPartner ? { partnerId: otherId } : { hint: nls.t('tree.canvas.relative.existingFamily') }),
        childCount: family.children.length,
      };
    });
    options.push({
      id: 'new-family',
      target: { kind: 'new-union', anchorPersonId: personId },
      label: nls.t('tree.canvas.relative.noPartner'),
      hint: nls.t('tree.canvas.newFamily'),
      childCount: 0,
      startsNewFamily: true,
    });
    return { kind: 'submenu', title: nls.t('tree.canvas.relative.childWith'), options };
  }

  const parentFamilies = families.filter((family) => family.children.includes(personId));

  if (relation === 'parent') {
    const openFamilies = parentFamilies.filter((family) => family.partners.length < 2);
    if (parentFamilies.length === 0) {
      return direct({ kind: 'new-parent-family', childId: personId });
    }
    const onlyFamily = parentFamilies[0];
    if (parentFamilies.length === 1 && onlyFamily !== undefined) {
      return onlyFamily.partners.length < 2
        ? direct({ kind: 'family', familyId: onlyFamily.id })
        : direct({ kind: 'new-parent-family', childId: personId });
    }
    if (openFamilies.length === 0) {
      return direct({ kind: 'new-parent-family', childId: personId });
    }
    return {
      kind: 'submenu',
      title: nls.t('tree.canvas.relative.parentWith'),
      options: [
        ...existingFamilyOptions(openFamilies, personById),
        {
          id: 'new-family',
          target: { kind: 'new-parent-family', childId: personId },
          label: nls.t('tree.canvas.newFamily'),
          childCount: 0,
          startsNewFamily: true,
        },
      ],
    };
  }

  if (parentFamilies.length === 0) {
    return direct({ kind: 'new-parent-family', childId: personId });
  }
  const onlyFamily = parentFamilies[0];
  if (parentFamilies.length === 1 && onlyFamily !== undefined) {
    return direct({ kind: 'family', familyId: onlyFamily.id });
  }
  return {
    kind: 'submenu',
    title: nls.t('tree.canvas.relative.siblingWith'),
    options: [
      ...existingFamilyOptions(parentFamilies, personById),
      {
        id: 'new-family',
        target: { kind: 'new-parent-family', childId: personId },
        label: nls.t('tree.canvas.newFamily'),
        childCount: 0,
        startsNewFamily: true,
      },
    ],
  };
}

/**
 * Union-toolbar actions that can complete the selected family. A child needs
 * at least one partner; a spouse only completes a single-partner family that
 * already has a child. A parentless union offers neither.
 */
/** Why an existing person cannot take a relation in the chosen family target. */
export type RelativeCandidateIssue = 'alreadyChild' | 'alreadyParent' | 'alreadySpouse' | 'cycle';

function isAncestor(ancestorId: string, personId: string, families: readonly NewRecord<FamilyRecord>[]): boolean {
  if (ancestorId === personId) {
    return true;
  }
  const seen = new Set<string>();
  const stack = [personId];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    for (const family of families) {
      if (!family.children.includes(current)) {
        continue;
      }
      for (const parentId of family.partners) {
        if (parentId === ancestorId) {
          return true;
        }
        if (!seen.has(parentId)) {
          seen.add(parentId);
          stack.push(parentId);
        }
      }
    }
  }
  return false;
}

/**
 * Checks whether linking `candidateId` into `target` is already known to be
 * impossible or a duplicate. The service still enforces every guard inside
 * the write transaction; this keeps obvious conflicts visible in the picker.
 */
export function relativeCandidateIssue(
  relation: RelativeRelation,
  anchorPersonId: string,
  candidateId: string,
  target: FamilyTarget,
  families: readonly NewRecord<FamilyRecord>[],
): RelativeCandidateIssue | undefined {
  if (relation === 'spouse') {
    if (families.some((family) => family.partners.includes(anchorPersonId) && family.partners.includes(candidateId))) {
      return 'alreadySpouse';
    }
  }
  if (target.kind === 'family') {
    const family = families.find((entry) => entry.id === target.familyId);
    if (family !== undefined) {
      if (relation === 'child' || relation === 'sibling') {
        if (family.children.includes(candidateId)) {
          return 'alreadyChild';
        }
      } else if (relation === 'parent' && family.partners.includes(candidateId)) {
        return 'alreadyParent';
      }
    }
  }
  if (relation === 'child') {
    const partners =
      target.kind === 'family'
        ? (families.find((entry) => entry.id === target.familyId)?.partners ?? [])
        : target.kind === 'new-union'
          ? [target.anchorPersonId]
          : [];
    if (partners.some((partnerId) => isAncestor(candidateId, partnerId, families))) {
      return 'cycle';
    }
  } else if (relation === 'spouse' && target.kind === 'family') {
    const children = families.find((entry) => entry.id === target.familyId)?.children ?? [];
    if (children.some((childId) => isAncestor(childId, candidateId, families))) {
      return 'cycle';
    }
  } else if (relation === 'parent') {
    const children =
      target.kind === 'family'
        ? (families.find((entry) => entry.id === target.familyId)?.children ?? [])
        : target.kind === 'new-parent-family'
          ? [target.childId]
          : [];
    if (children.some((childId) => isAncestor(childId, candidateId, families))) {
      return 'cycle';
    }
  } else if (relation === 'sibling' && target.kind === 'family') {
    const partners = families.find((entry) => entry.id === target.familyId)?.partners ?? [];
    if (partners.some((partnerId) => isAncestor(candidateId, partnerId, families))) {
      return 'cycle';
    }
  }
  return undefined;
}

export function unionAddRelations(family: NewRecord<FamilyRecord>): RelativeRelation[] {
  const relations: RelativeRelation[] = [];
  if (family.partners.length > 0) {
    relations.push('child');
  }
  if (family.partners.length === 1 && family.children.length > 0) {
    relations.push('spouse');
  }
  return relations;
}
