import type { MessageKey } from './nls';

/**
 * Maps a structured genealogy error code to its localized message key.
 * UI code uses the key with its local nls service; agents receive the
 * facade's English message directly.
 */
export function genealogyErrorMessageKey(code: string): MessageKey {
  switch (code) {
    case 'required':
      return 'errors.genealogy.required';
    case 'invalid':
      return 'errors.genealogy.invalid';
    case 'invalid-date':
      return 'errors.genealogy.invalidDate';
    case 'not-found':
      return 'errors.genealogy.notFound';
    case 'target-not-allowed':
      return 'errors.genealogy.targetNotAllowed';
    case 'duplicate':
      return 'errors.genealogy.duplicate';
    case 'stale':
      return 'errors.genealogy.stale';
    case 'cycle':
      return 'errors.genealogy.cycle';
    case 'partner-limit':
      return 'errors.genealogy.partnerLimit';
    case 'address-in-use':
      return 'errors.genealogy.addressInUse';
    default:
      return 'errors.genealogy.invalid';
  }
}
