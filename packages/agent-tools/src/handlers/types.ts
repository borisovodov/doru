import type { GenealogyService } from '@doru/core';
import type { AgentToolLabels } from '../present';
import type { ToolInputs, ToolName } from '../tools';

export type Handler<K extends ToolName> = (
  service: GenealogyService,
  args: ToolInputs[K],
  labels: AgentToolLabels,
) => unknown;
