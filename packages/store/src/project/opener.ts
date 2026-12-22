import { dirname } from 'node:path';
import type { ProjectSummary } from '@doru/project';
import type { IFileSystem } from '../fs';
import type { IGenealogyStore, GenealogyStoreFactory } from '../db/store';

export interface ProjectLogger {
  info(message: string, ...args: unknown[]): void;
}

export interface OpenedProject {
  summary: ProjectSummary;
  store: IGenealogyStore;
}

export class ProjectOpener {
  constructor(
    private readonly fs: IFileSystem,
    private readonly stores: GenealogyStoreFactory,
    private readonly logger?: ProjectLogger,
  ) {}

  async open(filePath: string): Promise<OpenedProject> {
    const parent = dirname(filePath);
    if (!(await this.fs.exists(parent))) {
      await this.fs.mkdir(parent);
    }
    const created = !(await this.fs.exists(filePath));
    const store = this.stores.open(filePath);
    const summary: ProjectSummary = {
      path: filePath,
      schemaVersion: store.userVersion(),
      created,
    };
    this.logger?.info('project opened', summary);
    return { summary, store };
  }
}
