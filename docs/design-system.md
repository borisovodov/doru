# Design system

The UI is built from `@doru/ui` (`packages/ui`). The package owns the shared
control language, the style tokens and the component gallery; feature packages
compose screens from it.

## Tiers

- **Atoms** — buttons, form controls, chips, avatars, progress, feedback text.
- **Patterns** — section cards, entity cards, editor shells, action bars.
- **Domain** — components that know the data model but never fetch it:
  date/fact/citation editors and the reusable attachment sections.

The root entry point (`@doru/ui`) exports atoms, patterns and the style entry.
Domain components, draft helpers and domain types live in `@doru/ui/domain`:

```tsx
import { Button, Field, Input } from '@doru/ui';
import { DateEditor, displayName } from '@doru/ui/domain';
```

`@doru/ui` may import types and pure helpers from `@doru/domain` and
`@doru/project`, and NLS from `@doru/platform`. It must not import
`@doru/features`, `@doru/workbench`, Electron APIs or services. `@doru/features`
exports screens only; it does not re-export the library.

## Styling rules

1. Component styles live next to the component in a `*.module.css` file and are
   imported by the component itself.
2. The global stylesheet `@doru/ui/styles.css` contains only tokens and base
   styles. It is imported once by the app entry point and by the component gallery.
3. Feature CSS is layout-only (`display`, `grid`, `gap`, `padding`, sizing of
   containers). It must not skin buttons, inputs, selects or textareas.
4. Components accept `className` for layout; they do not expose internal
   classes for restyling.
5. Theme values come from `--doru-*` custom properties. Do not hardcode colors
   in component styles: `npm run lint:css` rejects raw hex, rgb/hsl and named
   colors anywhere outside the token layer. The website palette is separate.
6. Spacing and inset values come from the `--doru-space-*` scale. `padding`,
   `margin`, `gap` and inset offsets must use a token; `npm run lint:css`
   rejects literal positive px values in the app CSS. Percentages and negative
   optical nudges are the only literals. Add a scale step to `tokens.css` when
   a value is missing instead of bypassing the guard.
7. Vertical rhythm belongs to containers: `SectionCard` and `Subcard` stack
   their children with an 8px gap. Atoms and section bodies do not set their
   own outer margins; an empty list is hidden so it does not leave a phantom
   gap between its neighbours.
8. Form fields use `Field` and `FieldGrid`; do not hand-write `<label>`
   wrappers or per-editor label margins.

## Editor pages

`EditorPage` fills the available editor width. Its `SectionCard` children flow
down one column and switch to two balanced columns once each can be at least
440px wide (a container query on the editor page, not the window); cards stack
independently within each column, so a short section never waits for a tall
neighbour. The entity header card, notices and footer span both columns. A lone
section keeps the full width. Settings uses the same width threshold, with the
AI section on the left and the remaining settings stacked on the right.

## Entity cards

Each entity tab composes its sections explicitly in JSX in a fixed order: there
is no shared attachment-panel component or ordering registry. Entity-specific
sections keep the places defined by their tab, while the shared attachment
sections always follow the same relative order: `Contacts → Media → Notes →
Sources → Tasks`. A section the entity cannot carry — because it has no such
section or the attachment target policy forbids it — is simply omitted from the
JSX; the relative order of the remaining sections does not change. Citation
attachments are the exception: an expanded citation renders only its notes.
`EntityViewCard` stays full-width at the top, and `DangerZone` closes the page
as the last full-width block.

## Using a component

```tsx
import { Button, Field, Input, SectionCard } from '@doru/ui';

<SectionCard title="Details">
  <Field label="Given name">
    <Input value={name} onChange={(event) => setName(event.target.value)} />
  </Field>
  <Button variant="primary">Save</Button>
</SectionCard>;
```

## Date and place fields

`DateEditor` is the single date form in the app. It always shows the date-type
select, a text input and an adaptive calendar-system control: a
stacked-calendars icon for Gregorian dates, a compact code chip (`JUL`, `HEB`,
`FR`) or the extension calendar's name otherwise. Both open a radio menu with
the available calendars. The text input accepts structured numeric dates
(year, year-month, the operating system's regional date order and ISO dates)
and rejects anything else with an "Invalid date" hint, keeping the previous
value.

When a date has a useful Gregorian day, a calendar button opens the shared
`CalendarPopover` with month and year selects for fast historical navigation.
Qualified Gregorian dates use it too; non-Gregorian dates keep text entry
only. The same popover serves the task reminder (`DateTimePicker`): both have
the same trigger, month/year navigation, Today action and close behavior. The
GEDCOM date clears from the calendar footer, while the task reminder keeps an
inline clear for its native date-and-time field. A date has one calendar, so
both bounds of a range or period share it.

`PlaceSection` is the single place-link control. A linked place shows its
name with an open action and an unlink action; an unlinked slot offers inline
creation by name and a plain select of existing places. A fact draft stages a
new place until the fact is saved; an autosaving owner commits it immediately.
A place is never part of a date.

## Component first

Compose a `@doru/ui` component before writing raw HTML. `IconButton` is the
standard icon-only control; its required `label` is the accessible name and,
by default, the tooltip text. Pass `tooltip={false}` for unmistakable controls
such as a tab's close action, where the label still names the button for
assistive technology. `CompactMenuButton` is the compact menu trigger for
controls that switch between an icon and a short current value. Use `Button`
for text actions and `Field`/`Input`/`Select`/`Textarea`/`Checkbox` for forms.
A raw `<button>`, `<input>` or `<select>` belongs only inside the `@doru/ui`
component that owns its behavior; if no component fits, add one to the library
with a gallery demo instead.

## Menus

`Menu` is the shared menu surface and `MenuButton` is its icon trigger with a
chevron. The header title and optional data subtitle sit outside
`role="menu"`; the list owns `menuitem` and `separator` roles. Items carry an
icon or avatar, a label, an optional hint wired as `aria-describedby`, and
optional trailing data such as a child count. A `submenu` array opens a
second menu on the right from click, Enter or ArrowRight; ArrowLeft and
Escape return focus to the parent row.

Menus open with focus on the first item. ArrowUp/ArrowDown, Home and End rove
between items, Enter and Space select, Escape returns focus to the trigger,
and Tab dismisses. Outside pointerdown dismisses without moving focus (and
ignores the trigger itself), so a draft editor's `autoFocus` wins after a
selection. Item selection never steals focus either. A canvas embeds the menu
and its toolbar in one `CanvasOverlay` stack; `CanvasOverlay` clamps the stack
inside the canvas and exposes `--canvas-overlay-shift` so the menu arrow keeps
pointing at the anchor when the surface is nudged away from an edge.

## Action icons

- `Trash2` deletes the record and its owned attachments. A draft row that
  will become a record (a name) uses the same icon. Undo restores the record
  where the operation has an inverse.
- `Unlink` detaches a link from the current record while the linked record
  survives. Family partner and child draft rows use this icon.
- `X` removes a transient form or list row that never becomes a record.
  Close and cancel controls also use `X`.
- The tooltip names the outcome: `Delete …`, `Detach …`,
  `Remove … from this record`, or `Unlink`.

## Attachment lists

Notes, tasks and source citations in entity tabs use the shared
`RowList`/`AttachmentRow` pattern: hairline separators between rows, the value
on the left and the row actions pinned to the right. Rows are not cards: a
bordered box per item is reserved for draggable or otherwise standalone
records. Values wrap by default so links keep their underline; pass `truncate`
only for plain text that must stay on one line. Never use `truncate` for values
that contain links or buttons: their underline or focus ring would be clipped.
Render an expanded editor as `AttachmentRow` children so the hairline stays
under the whole item.

## Gallery

```bash
npm run gallery     # component gallery at http://localhost:6006
```

Demos live next to their components in `packages/ui/src` (`*.demo.tsx`) and are
discovered automatically. The toolbar switches between all bundled themes,
dark/light mode and the 17 UI locales.

User themes are discovered from `<DORU_USER_DATA>/themes` at gallery start:

```bash
DORU_USER_DATA="$HOME/Library/Application Support/Doru" npm run gallery
```

Without the variable only bundled themes are shown. A user theme with the same
id as a bundled theme overrides it, matching the app.

## E2E

Playwright tests use roles and accessible names only. Do not select by CSS
class or `data-testid`. Add a real label, `aria-label` or landmark instead.
The specs launch the app with `--lang=en-US` so accessible names are stable.

## Adding a component

1. Put it in `src/atoms`, `src/patterns` or `src/domain`.
2. Give it a scoped CSS module and import that module from the component.
3. Keep user-facing strings out of the component; accept them as props
   (domain components may use the `@doru/ui` NLS instance).
4. Add a demo next to it (`*.demo.tsx`) with the relevant variants and states.
5. Run `npm run typecheck` and `npm run check:nls`.
