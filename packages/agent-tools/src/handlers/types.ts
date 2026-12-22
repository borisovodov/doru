import type { GenealogyService } from '@doru/core';
import type { ToolInputs, ToolName } from '../tools';

export type Handler<K extends ToolName> = (service: GenealogyService, args: ToolInputs[K]) => unknown;
