import type {
  CitationRecord,
  FactRecord,
  FamilyRecord,
  NewMediaRecord,
  NewRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
} from '@doru/domain';
import { TASK_LINK_TARGET_TYPES, type TargetRef } from '@doru/domain';
import {
  citationLabel,
  compareCitationsByLabel,
  compareFamiliesByLabel,
  compareLabeledOptions,
  compareMediaByLabel,
  comparePersonsByLabel,
  comparePlacesByLabel,
  compareRepositoriesByLabel,
  compareSourcesByLabel,
  factLabel,
  familyLabel,
  mediaLabel,
  personLabel,
  placeLabel,
  repositoryLabel,
  sourceLabel,
  taskOptionLabel,
} from '../labels';
import { targetMissingLabel } from '../labels/placeholders';

/**
 * The target types a task can be linked to. The core policy is the single
 * source of truth: tasks may point at sources but not at other tasks, media
 * links, or notes; a name is not a target type.
 */
export const TASK_TARGET_TYPES = TASK_LINK_TARGET_TYPES;

/** Everything the task editor needs to offer a target of every supported type. */
export interface TaskTargetData {
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  sources: NewRecord<SourceRecord>[];
  places: NewRecord<PlaceRecord>[];
  repositories: NewRecord<RepositoryRecord>[];
  facts: FactRecord[];
  citations: NewRecord<CitationRecord>[];
  media: NewMediaRecord[];
  tasks: NewRecord<TaskRecord>[];
}

export interface TaskTargetOption {
  id: string;
  label: string;
}

/** The universal target directory shape used by every target picker. */
export type TargetData = TaskTargetData;

/** One searchable option of the universal picker, carrying its target type. */
export interface TargetOption extends TaskTargetOption {
  type: string;
}

/** Flatten the options of several target types for a grouped picker. */
export function targetOptionsForTypes(types: readonly string[], data: TaskTargetData): TargetOption[] {
  return types.flatMap((type) => taskTargetOptions(type, data).map((option) => ({ ...option, type })));
}

/** The options of one target type, sorted by the visible label and id. */
export function taskTargetOptions(type: string, data: TaskTargetData): TaskTargetOption[] {
  const personById = new Map(data.persons.map((person) => [person.id, person]));
  const familyById = new Map(data.families.map((family) => [family.id, family]));
  const sourceById = new Map(data.sources.map((source) => [source.id, source]));

  switch (type) {
    case 'person':
      return [...data.persons]
        .sort(comparePersonsByLabel)
        .map((person) => ({ id: person.id, label: personLabel(person) }));
    case 'family':
      return [...data.families]
        .sort((left, right) => compareFamiliesByLabel(left, right, personById))
        .map((family) => ({ id: family.id, label: familyLabel(family, personById) }));
    case 'fact':
      return data.facts
        .map((fact) => ({
          id: fact.id,
          label: factLabel(fact, personById, familyById),
        }))
        .sort(compareLabeledOptions);
    case 'source':
      return [...data.sources]
        .sort(compareSourcesByLabel)
        .map((source) => ({ id: source.id, label: sourceLabel(source) }));
    case 'citation':
      return [...data.citations]
        .sort((left, right) => compareCitationsByLabel(left, right, sourceById))
        .map((citation) => ({
          id: citation.id,
          label: citationLabel(citation, sourceById),
        }));
    case 'media':
      return [...data.media].sort(compareMediaByLabel).map((media) => ({ id: media.id, label: mediaLabel(media) }));
    case 'place':
      return [...data.places].sort(comparePlacesByLabel).map((place) => ({ id: place.id, label: placeLabel(place) }));
    case 'repository':
      return [...data.repositories]
        .sort(compareRepositoriesByLabel)
        .map((repository) => ({ id: repository.id, label: repositoryLabel(repository) }));
    case 'task':
      return data.tasks.map((task) => ({ id: task.id, label: taskOptionLabel(task) })).sort(compareLabeledOptions);
    default:
      return [];
  }
}

/** A human-readable label for a target id; unresolved targets get the type's missing placeholder. */
export function taskTargetLabel(type: string, id: string, data: TaskTargetData): string {
  return createTaskTargetLabeler(data)(type, id);
}

/**
 * The closest record with its own tab for a target. Sub-record targets open
 * their owner (a fact opens its person or family, a citation its source, and
 * so on); targets without a tab resolve to undefined.
 */
export function resolveTargetRecord(target: TargetRef, data: TargetData): TargetRef | undefined {
  const ref = (targetType: string, targetId: string): TargetRef => ({ targetType, targetId });
  switch (target.targetType) {
    case 'person':
    case 'family':
    case 'source':
    case 'media':
    case 'place':
    case 'repository':
    case 'task':
      return target;
    case 'fact': {
      const fact = data.facts.find((entry) => entry.id === target.targetId);
      if (fact?.personId !== undefined) {
        return ref('person', fact.personId);
      }
      return fact?.familyId !== undefined ? ref('family', fact.familyId) : undefined;
    }
    case 'citation': {
      const citation = data.citations.find((entry) => entry.id === target.targetId);
      return citation === undefined ? undefined : ref('source', citation.sourceId);
    }
    default:
      return undefined;
  }
}

/**
 * A label lookup that builds each target type's options at most once. Use it
 * for lists with many references instead of calling taskTargetLabel per row.
 * An unresolved reference shows the localized missing placeholder of its type
 * rather than exposing an id or a `type:id` pair.
 */
export function createTaskTargetLabeler(data: TaskTargetData): (type: string, id: string) => string {
  const byType = new Map<string, Map<string, string>>();
  return (type, id) => {
    let byId = byType.get(type);
    if (byId === undefined) {
      byId = new Map(taskTargetOptions(type, data).map((option) => [option.id, option.label]));
      byType.set(type, byId);
    }
    return byId.get(id) ?? targetMissingLabel(type);
  };
}
