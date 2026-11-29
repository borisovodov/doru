import type { TargetRef } from '@doru/core';
import { resolveTargetRecord, type TargetData } from '@doru/ui/domain';
import type { EntityOpeners } from './types';

/** Opens the closest tab of a related target, following sub-records to their owner. */
export function createTargetOpener(open: EntityOpeners, data: TargetData): (target: TargetRef) => void {
  return (target) => {
    const resolved = resolveTargetRecord(target, data);
    if (resolved === undefined) {
      return;
    }
    switch (resolved.targetType) {
      case 'person':
      case 'family':
      case 'source':
      case 'place':
      case 'repository':
      case 'submitter':
      case 'address':
      case 'task':
      case 'media':
      case 'title':
        open[resolved.targetType](resolved.targetId);
        return;
      default:
        return;
    }
  };
}
