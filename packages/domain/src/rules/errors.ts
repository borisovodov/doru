/**
 * Structured validation errors shared by the domain, the service facade and
 * every adapter. A code names the rule violation; field and params carry the
 * machine-readable context. UI code maps the code to localized text, while
 * agents receive the human-readable message.
 */

export type GenealogyErrorCode =
  | 'required'
  | 'invalid'
  | 'invalid-date'
  | 'not-found'
  | 'target-not-allowed'
  | 'duplicate'
  | 'stale'
  | 'cycle'
  | 'partner-limit'
  | 'address-in-use';

export type ErrorParam = string | number;

/** A structured validation issue without translated text. */
export interface DomainIssue {
  code: GenealogyErrorCode;
  field?: string | undefined;
  params?: Readonly<Record<string, ErrorParam>> | undefined;
}

function defaultMessage(issue: DomainIssue): string {
  const field = issue.field ?? 'value';
  switch (issue.code) {
    case 'required':
      return `${field} is required.`;
    case 'invalid':
      return `Invalid ${field}.`;
    case 'invalid-date':
      return `Invalid date${issue.field !== undefined ? ` (${issue.field})` : ''}.`;
    case 'not-found':
      return `Not found: ${field}.`;
    case 'target-not-allowed':
      return `Target ${field} is not allowed.`;
    case 'duplicate':
      return `Duplicate ${field}.`;
    case 'stale':
      return `${field} is stale; read the current data again.`;
    case 'cycle':
      return `A parent cycle would be created.`;
    case 'partner-limit':
      return `A family can have at most two partners.`;
    case 'address-in-use':
      return `Address ${field} is already in use.`;
  }
}

/** The single error class thrown by the domain and the service facade. */
export class GenealogyError extends Error {
  readonly code: GenealogyErrorCode;
  readonly field?: string | undefined;
  readonly params?: Readonly<Record<string, ErrorParam>> | undefined;

  constructor(issue: DomainIssue, message?: string) {
    super(message ?? defaultMessage(issue));
    this.name = 'GenealogyError';
    this.code = issue.code;
    if (issue.field !== undefined) {
      this.field = issue.field;
    }
    if (issue.params !== undefined) {
      this.params = issue.params;
    }
  }
}

export function requiredError(field: string, message?: string): GenealogyError {
  return new GenealogyError({ code: 'required', field }, message);
}

export function invalidError(
  field: string | undefined,
  message?: string,
  params?: Readonly<Record<string, ErrorParam>>,
): GenealogyError {
  return new GenealogyError(
    { code: 'invalid', ...(field !== undefined ? { field } : {}), ...(params !== undefined ? { params } : {}) },
    message,
  );
}

export function notFoundError(
  field: string | undefined,
  message?: string,
  params?: Readonly<Record<string, ErrorParam>>,
): GenealogyError {
  return new GenealogyError(
    { code: 'not-found', ...(field !== undefined ? { field } : {}), ...(params !== undefined ? { params } : {}) },
    message,
  );
}

export function duplicateError(field: string | undefined, message?: string): GenealogyError {
  return new GenealogyError({ code: 'duplicate', ...(field !== undefined ? { field } : {}) }, message);
}

export function staleError(field: string | undefined, message?: string): GenealogyError {
  return new GenealogyError({ code: 'stale', ...(field !== undefined ? { field } : {}) }, message);
}

export function isGenealogyError(error: unknown): error is GenealogyError {
  return error instanceof GenealogyError;
}

/** A family link would make a person their own ancestor. */
export class ParentCycleError extends GenealogyError {
  readonly childId: string;
  readonly parentId: string;

  constructor(childId: string, parentId: string) {
    super(
      { code: 'cycle', field: 'childId', params: { childId, parentId } },
      `Linking ${childId} as a child of ${parentId} would create a parent cycle`,
    );
    this.name = 'ParentCycleError';
    this.childId = childId;
    this.parentId = parentId;
  }
}

/** A family already has its two partner slots filled. */
export class FamilyPartnerLimitError extends GenealogyError {
  readonly familyId: string;

  constructor(familyId: string) {
    super(
      { code: 'partner-limit', field: 'partners', params: { familyId } },
      `Family ${familyId} already has two partners`,
    );
    this.name = 'FamilyPartnerLimitError';
    this.familyId = familyId;
  }
}
