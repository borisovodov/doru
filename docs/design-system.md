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

`@doru/ui` may import types and pure helpers from `@doru/core`, and NLS from
`@doru/platform`. It must not import `@doru/features`, `@doru/workbench`,
Electron APIs or services. `@doru/features` exports screens only; it does not
re-export the library.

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

## Component first

Compose a `@doru/ui` component before writing raw HTML. `IconButton` is the
only icon-only control; its required `label` is both the accessible name and
the tooltip text. Use `Button` for text actions and `Field`/`Input`/`Select`/
`Textarea`/`Checkbox` for forms. A raw `<button>`, `<input>` or `<select>`
belongs only inside the `@doru/ui` component that owns its behavior; if no
component fits, add one to the library with a gallery demo instead.

## Action icons

- `Trash2` deletes the record and its owned attachments. A draft row that
  will become a record (an address line, place name, marriage status) uses
  the same icon. Undo restores the record where the operation has an inverse.
- `Unlink` detaches a link from the current record while the linked record
  survives.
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

## Date and place entry

`DateEditor` is the only date form in the app: the person's birth and death
dates, event dates, name periods, place-name and hierarchy periods, source
publication dates, media dates and family dates all render the same component
with a different `label`. There are no compact, inline or hidden-place
variants.

- The natural-input field is always available, including for empty optional
  dates. Its placeholder shows the accepted style; the date type select next
  to it is always visible.
- Input is parsed on `Enter` or blur by `parseDateInput` in `@doru/core`.
  Keywords move into the type select (`ок. 1850` → year 1850 with type About),
  and the text is normalized. Unrecognized input becomes a phrase-only date
  with a "saved as written" hint.
- A range or period adds a second field in the same row. The type select
  between the fields names the relationship.
- Calendar, era, free-text phrase and the end bound's calendar hide behind
  the "More" toggle. The block opens automatically when an imported date
  already carries those values.
- The calendar trigger is auxiliary: it appears only for exact, range and
  period Gregorian CE dates. Qualified dates and BCE keep the text field
  because a picked day would imply false precision. The popover uses month
  and year selects so historical dates do not require repeated navigation.
- Locale grammars live in `packages/ui/src/domain/date/locales/`; the core
  parser receives the keywords and month spellings as data and stays free of
  `Intl` and DOM access.

`PlaceField` is separate from the date: a free-text input, plus a select of
known places where the caller has the place list. Picking a place fills the
text and sets the link id; editing the text away from the linked place
detaches it. `DateDraft` never carries a place.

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
