import { dirname } from 'node:path';
import type { RecentProject } from '@doru/project';
import type { IFileSystem } from '../fs';

export class RecentProjects {
  static readonly MAX_ENTRIES = 10;

  constructor(
    private readonly fs: IFileSystem,
    private readonly file: string,
  ) {}

  async list(): Promise<RecentProject[]> {
    try {
      const text = await this.fs.readFile(this.file);
      const parsed = JSON.parse(text) as unknown;
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.filter(
        (item): item is RecentProject =>
          typeof item === 'object' && item !== null && typeof (item as RecentProject).path === 'string',
      );
    } catch {
      return [];
    }
  }

  async touch(path: string, bookmark?: string | null): Promise<RecentProject[]> {
    const current = (await this.list()).filter((item) => item.path !== path);
    const entry: RecentProject = {
      path,
      lastOpenedAt: new Date().toISOString(),
      ...(bookmark ? { bookmark } : {}),
    };
    const next = [entry, ...current].slice(0, RecentProjects.MAX_ENTRIES);
    await this.fs.mkdir(dirname(this.file));
    await this.fs.writeFile(this.file, `${JSON.stringify(next, null, 2)}\n`);
    return next;
  }

  /** Removes a project from the list, keeping every other entry in place. */
  async remove(path: string): Promise<RecentProject[]> {
    const next = (await this.list()).filter((item) => item.path !== path);
    await this.fs.mkdir(dirname(this.file));
    await this.fs.writeFile(this.file, `${JSON.stringify(next, null, 2)}\n`);
    return next;
  }
}
