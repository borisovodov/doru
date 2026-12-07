/** The result of opening a project file. */
export interface ProjectSummary {
  /** Absolute path of the project's `.doru` file. */
  path: string;
  schemaVersion: number;
  /** Whether the file did not exist before this open. */
  created: boolean;
}
