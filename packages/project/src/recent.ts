/** One entry of the recent-projects list. */
export interface RecentProject {
  path: string;
  lastOpenedAt: string;
  /**
   * Base64 security-scoped bookmark data (macOS). Lets a sandboxed MAS build
   * reopen the file without making the user pick it again. Absent on other
   * platforms and for entries recorded before bookmarks were introduced.
   */
  bookmark?: string;
}
