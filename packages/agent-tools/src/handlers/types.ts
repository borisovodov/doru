import type { TreeService } from '@doru/core';
import type { ToolInputs, ToolName } from '../tools';

export type Handler<K extends ToolName> = (service: TreeService, args: ToolInputs[K]) => unknown;
