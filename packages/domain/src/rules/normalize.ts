import { validateDateValue } from '../dateValidation';
import type { DateComponent, DateValue, NameParts, NewRecord, RecordTimestamps } from '../types';
import { NAME_TYPES } from '../types';
import { GenealogyError, invalidError, requiredError, type DomainIssue } from './errors';
import { FAMILY_RELATION_TYPES } from '../familyOrder';
import type { FactAdoptedBy } from '../types';

export const SEX_VALUES = ['M', 'F', 'X', 'U'] as const;

export const ADOPTED_BY_VALUES = ['HUSB', 'WIFE', 'BOTH'] as const satisfies readonly FactAdoptedBy[];

export const NAME_FIELDS = [
  'namePrefix',
  'givenName',
  'middleName',
  'patronymic',
  'surnamePrefix',
  'surname',
  'nameSuffix',
  'nickname',
] as const satisfies readonly (keyof NameParts)[];

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asObject(value: unknown, field: string): Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw invalidError(field, `${field} must be an object.`);
  }
  return value;
}

/** Trims one optional single-line text value; empty means absent. */
export function normalizeText(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw invalidError(field, `${field} must be a string.`);
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/** Trims one optional multiline text value and normalizes CRLF to LF. */
export function normalizeMultilineText(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw invalidError(field, `${field} must be a string.`);
  }
  const normalized = value.replace(/\r\n?/g, '\n').trim();
  return normalized === '' ? undefined : normalized;
}

export function normalizeRequiredText(value: unknown, field: string, message?: string): string {
  const text = normalizeText(value, field);
  if (text === undefined) {
    throw requiredError(field, message);
  }
  return text;
}

export function normalizeRequiredMultilineText(value: unknown, field: string, message?: string): string {
  const text = normalizeMultilineText(value, field);
  if (text === undefined) {
    throw requiredError(field, message);
  }
  return text;
}

export function normalizeOptionalId(value: unknown, field: string): string | undefined {
  return normalizeText(value, field);
}

export function normalizeRequiredId(value: unknown, field: string, message?: string): string {
  return normalizeRequiredText(value, field, message);
}

export function normalizeBoolean(value: unknown, field: string): boolean | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'boolean') {
    throw invalidError(field, `${field} must be a boolean.`);
  }
  return value;
}

export function normalizeNullableBoolean(value: unknown, field: string): boolean | undefined {
  return normalizeBoolean(value, field);
}

export function normalizeSex(value: unknown): 'M' | 'F' | 'X' | 'U' {
  if (value === undefined || value === null) {
    throw requiredError('sex', 'sex is required.');
  }
  if (typeof value !== 'string') {
    throw invalidError('sex', 'sex must be M, F, X or U.');
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    throw requiredError('sex', 'sex is required.');
  }
  if (!(SEX_VALUES as readonly string[]).includes(trimmed)) {
    throw invalidError('sex', `sex must be one of M, F, X, U; got ${trimmed}.`);
  }
  return trimmed as 'M' | 'F' | 'X' | 'U';
}

export function normalizeNameType(value: unknown): string | undefined {
  const text = normalizeText(value, 'type');
  if (text === undefined) {
    return undefined;
  }
  if (!(NAME_TYPES as readonly string[]).includes(text)) {
    throw invalidError('type', `Name type must be one of ${NAME_TYPES.join(', ')}; got ${text}.`);
  }
  return text;
}

export function normalizeRelation(value: unknown, field: string): string | undefined {
  const text = normalizeText(value, field);
  if (text === undefined) {
    return undefined;
  }
  if (!(FAMILY_RELATION_TYPES as readonly string[]).includes(text)) {
    throw invalidError(field, `Invalid child relation: ${text}`);
  }
  return text;
}

export function normalizeFactType(value: unknown): string {
  if (value === undefined || value === null) {
    throw requiredError('type', 'Fact type is required.');
  }
  if (typeof value !== 'string') {
    throw invalidError('type', 'Fact type must be a string.');
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    throw requiredError('type', 'Fact type is required.');
  }
  return trimmed;
}

export function normalizeAdoptedBy(value: unknown): FactAdoptedBy | undefined {
  const text = normalizeText(value, 'adoptedBy');
  if (text === undefined) {
    return undefined;
  }
  if (!(ADOPTED_BY_VALUES as readonly string[]).includes(text)) {
    throw invalidError('adoptedBy', `Invalid adoptedBy value: ${text}`);
  }
  return text as FactAdoptedBy;
}

export function normalizeCitationQuality(value: unknown): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 3) {
    const shown = typeof value === 'number' ? value.toString() : typeof value;
    throw invalidError('quality', `Citation quality must be one of 0, 1, 2, 3; got ${shown}.`);
  }
  return value;
}

export function normalizeRemindAt(value: unknown): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || !Number.isFinite(value)) {
    throw invalidError('remindAt', 'remindAt must be a finite integer epoch-millisecond value.');
  }
  return value;
}

export function normalizeFiniteCoordinate(value: unknown, axis: 'latitude' | 'longitude'): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw invalidError(axis, `${axis} must be a finite number.`);
  }
  const min = axis === 'latitude' ? -90 : -180;
  const max = axis === 'latitude' ? 90 : 180;
  if (value < min || value > max) {
    throw invalidError(axis, `${axis} must be between ${min} and ${max}.`);
  }
  return value;
}

/** Parses a coordinate typed by a user (a comma decimal separator is accepted). */
export function parsePlaceCoordinateText(value: string, axis: 'latitude' | 'longitude'): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  const min = axis === 'latitude' ? -90 : -180;
  const max = axis === 'latitude' ? 90 : 180;
  return parsed >= min && parsed <= max ? parsed : undefined;
}

/** The single place-coordinate invariant: both axes valid, or both absent. */
export function placeCoordinatesIssue(latitude: unknown, longitude: unknown): DomainIssue | undefined {
  const hasLatitude = latitude !== undefined && latitude !== null;
  const hasLongitude = longitude !== undefined && longitude !== null;
  if (!hasLatitude && !hasLongitude) {
    return undefined;
  }
  if (hasLatitude !== hasLongitude) {
    return { code: 'invalid', field: hasLatitude ? 'longitude' : 'latitude', params: { reason: 'pair' } };
  }
  for (const [axis, value] of [
    ['latitude', latitude],
    ['longitude', longitude],
  ] as const) {
    const min = axis === 'latitude' ? -90 : -180;
    const max = axis === 'latitude' ? 90 : 180;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
      return { code: 'invalid', field: axis, params: { min, max } };
    }
  }
  return undefined;
}

export function validatePlaceCoordinatesPair(latitude: unknown, longitude: unknown): void {
  const issue = placeCoordinatesIssue(latitude, longitude);
  if (issue !== undefined) {
    if (issue.field === 'longitude' && issue.params?.['reason'] === 'pair') {
      throw invalidError('longitude', 'Place coordinates must be a complete pair.');
    }
    if (issue.field === 'latitude' && issue.params?.['reason'] === 'pair') {
      throw invalidError('latitude', 'Place coordinates must be a complete pair.');
    }
    if (issue.field === 'latitude') {
      throw invalidError('latitude', 'latitude must be a finite number between -90 and 90.');
    }
    throw invalidError('longitude', 'longitude must be a finite number between -180 and 180.');
  }
}

export interface DateIssueDetail extends DomainIssue {
  detail?: string | undefined;
}

/** Validates an unknown date value structurally; returns a structured issue on failure. */
export function dateValueIssue(value: unknown): DateIssueDetail | undefined {
  if (!isPlainObject(value)) {
    return { code: 'invalid-date', field: 'date', detail: 'date must be an object' };
  }
  if (value['id'] !== undefined && (typeof value['id'] !== 'string' || value['id'].trim() === '')) {
    return { code: 'invalid-date', field: 'date', detail: 'date id must be a non-empty string' };
  }
  const component = value['component'];
  if (component !== undefined) {
    if (!isPlainObject(component)) {
      return { code: 'invalid-date', field: 'date', detail: 'date component must be an object' };
    }
  }
  const end = value['end'];
  if (end !== undefined) {
    if (!isPlainObject(end)) {
      return { code: 'invalid-date', field: 'date', detail: 'date end must be an object' };
    }
  }
  const calendar = value['calendar'];
  if (calendar !== undefined && typeof calendar !== 'string') {
    return { code: 'invalid-date', field: 'date', detail: 'date calendar must be a string' };
  }
  const normalized: DateValue = {
    kind: value['kind'] as DateValue['kind'],
    ...(calendar !== undefined ? { calendar } : {}),
    ...(isPlainObject(component) ? { component } : {}),
    ...(isPlainObject(end) ? { end } : {}),
  };
  const detail = validateDateValue(normalized);
  if (detail !== undefined) {
    return { code: 'invalid-date', field: 'date', detail };
  }
  return undefined;
}

export function normalizeDateValue(value: unknown, field = 'date'): DateValue | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const issue = dateValueIssue(value);
  if (issue !== undefined) {
    throw new GenealogyError({ code: 'invalid-date', field }, `Invalid date: ${issue.detail ?? 'invalid value'}`);
  }
  const source = value as Record<string, unknown>;
  const copyComponent = (component: DateComponent): DateComponent => ({
    ...(component.year !== undefined ? { year: component.year } : {}),
    ...(component.month !== undefined ? { month: component.month } : {}),
    ...(component.day !== undefined ? { day: component.day } : {}),
  });
  const sourceComponent = source['component'];
  const sourceEnd = source['end'];
  const date: DateValue = {
    kind: source['kind'] as DateValue['kind'],
    ...(typeof source['calendar'] === 'string' ? { calendar: source['calendar'] } : {}),
    ...(isPlainObject(sourceComponent) ? { component: copyComponent(sourceComponent) } : {}),
    ...(isPlainObject(sourceEnd) ? { end: copyComponent(sourceEnd) } : {}),
    ...(typeof source['id'] === 'string' ? { id: source['id'].trim() } : {}),
  };
  return date;
}

export function normalizeTimestamps(
  value: unknown,
  fieldPrefix = '',
): { createdAt?: number | undefined; updatedAt?: number | undefined } {
  if (!isPlainObject(value)) {
    if (value !== undefined && value !== null) {
      throw invalidError(`${fieldPrefix}timestamps`, 'Record timestamps must be an object.');
    }
    return {};
  }
  const read = (key: 'createdAt' | 'updatedAt'): number | undefined => {
    const raw = value[key];
    if (raw === undefined || raw === null) {
      return undefined;
    }
    if (typeof raw !== 'number' || !Number.isInteger(raw) || !Number.isFinite(raw)) {
      throw invalidError(`${fieldPrefix}${key}`, `${key} must be a finite integer.`);
    }
    return raw;
  };
  const createdAt = read('createdAt');
  const updatedAt = read('updatedAt');
  if (createdAt !== undefined && updatedAt !== undefined && updatedAt < createdAt) {
    throw invalidError(`${fieldPrefix}updatedAt`, 'updatedAt must not precede createdAt.');
  }
  return { createdAt, updatedAt };
}

export function stampImportedTimes<T extends object>(record: T, times: RecordTimestamps): T & RecordTimestamps {
  return { ...record, createdAt: times.createdAt, updatedAt: times.updatedAt };
}

export function normalizeNewRecordTimestamps<T extends NewRecord<RecordTimestamps>>(record: T, now: number): T {
  return { ...record, createdAt: now, updatedAt: now };
}
