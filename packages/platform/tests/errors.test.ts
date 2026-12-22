import { describe, expect, it } from 'vitest';
import { genealogyErrorMessageKey } from '../src/errors';
import { LocalizationService } from '../src/nls';

describe('genealogyErrorMessageKey', () => {
  it('maps every structured code to a localized message', () => {
    const service = new LocalizationService('en');
    for (const code of [
      'required',
      'invalid',
      'invalid-date',
      'not-found',
      'target-not-allowed',
      'duplicate',
      'stale',
      'cycle',
      'partner-limit',
      'address-in-use',
    ]) {
      expect(service.t(genealogyErrorMessageKey(code))).not.toBe('');
    }
    expect(service.t(genealogyErrorMessageKey('invalid-date'))).toBe('The date is not valid.');
    expect(service.t(genealogyErrorMessageKey('unknown'))).toBe('The data is not valid.');
  });
});
