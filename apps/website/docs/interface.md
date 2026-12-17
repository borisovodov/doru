# The app window

A Dóru window is a workbench: one project, a left activity bar and sidebar, a
tabbed editor area, and the Agent Chat panel on the right.

## Title bar and menus

- The title bar shows the project name (the `.doru` file name without the
  extension). A not-yet-saved imported project shows its imported file name
  with a `•` mark.
- **Back** and **Forward** move through the window's navigation history.
- **Save** appears only for a not-yet-saved imported project.
- **Toggle Agent Chat** shows or hides the chat panel.
- On macOS the app has a native menu bar. On Linux and Windows the same
  **File**, **Edit**, and **View** commands live behind a **Menu** button in
  the title bar.

## Activity bar and sidebar

The left rail holds the views. Clicking a view opens it; the sidebar next to
the rail lists records for that view.

- **Family Tree** — the tree canvas. It fills the editor area, so the sidebar
  is hidden while it is active.
- **People** — all persons; opens a person editor tab.
- **Families** — all families; opens a family editor tab.
- **Places** — all places; opens a place editor tab.
- **Tasks** — all tasks; opens a task editor tab.
- **Sources** — switches between **Sources** and **Repositories**; opens a
  source or repository editor tab.
- **Media** — the media library; opens a media editor tab.
- **Settings** — the gear at the bottom opens the Settings tab.

The sidebar and the Agent Chat panel can be resized by dragging the divider
between panels.

## Tabs

Everything that is not a sidebar view opens as a tab in the editor area:
person, family, fact, source, place, repository, task, and media editors,
plus **Family Tree**, **Settings**, and **Third-party notices**. Tabs stay
alive when you switch between them. Close a tab with its close button,
middle-click, or `⌘W` / `Ctrl+W`; drag tabs to reorder them. Switching tabs is
recorded in the window's navigation history, so **Back** and **Forward** return
to previously visited tabs.

When all tabs are closed, the editor area shows a rotating sample of keyboard
shortcuts. The welcome page (Create New Project, Open Project, and the list of
recent projects) is shown in a window without a project.

## Navigation history

Every location you visit — the active tab, and for the tree tab the focused
person — is recorded in one window-level history. The title bar's Back and
Forward buttons, their shortcuts, and double-clicking a tree card to refocus
all use the same history. Switching tabs and focusing a person add entries;
closing a tab skips it when you navigate back.

## Language and dates

The interface language follows the operating system; there is no in-app
language setting. Dóru ships 17 languages. Regional preferences for the
numeric date order and separator also come from the operating system locale,
even when the interface language is English.

## Settings

The **Settings** tab has four sections: **AI Provider**, **Theme**,
**Diagnostics**, and **About**. See [Settings](settings.md).
