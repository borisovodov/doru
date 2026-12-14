# Working with the tree

The tree opens as an interactive canvas. Everything below happens on the
canvas itself; the person list lives in the **People** view of the left
activity bar.

## Navigation

- **Pan** by dragging the background, **zoom** with the scroll wheel or
  trackpad; the zoom buttons sit in the canvas corner.
- **Refocus** on a person by double-clicking their card. The window's
  Back/Forward buttons return to previous tabs and tree locations.
- **Ancestors and descendants** are always shown together: four generations
  of parents and grandparents above the focus, four generations of children
  below.
- **Siblings and spouses** of each direct person appear beside their cards.
  A small hint on a side card means it has more relatives that are not
  expanded.
- **Search**: type a name into the toolbar search box and pick a result to
  jump to that person.

## Cards

Each card shows an initials avatar, the name, the years of life (with † for
deceased persons), and small badges counting notes, sources and media. The
left edge marks the father's (blue) and mother's (pink) line in ancestor
charts; the accent frame marks the focus person.

## Editing

Select a card to reveal the action toolbar:

- **Add relative** — opens a menu with **Child**, **Spouse**, **Parent** and
  **Sibling**. A new empty card appears next to the person; type the name
  right in the card and confirm it with the checkmark (the cross discards
  it). When several unions or parent families fit, the menu shows a submenu
  with the concrete family. **Spouse** always creates a new union.
- **Edit** — opens the full person editor as a tab: names, sex, families,
  events and facts (birth, death, occupation, residence, …) with their dates,
  places and sources, notes and media.
- Linking an existing person, removing a family member and deleting the
  person are done in the person editor, not in the card toolbar.

Click a union line to open its toolbar. A union without partners shows only **Edit family**. **Add to family** opens a menu: **Child** adds a child when the union has a partner, and **Spouse** adds the missing spouse when a single-parent family already has a child. **Edit family** opens the family editor tab.

A new (empty) tree shows one empty card: click it, type the name, confirm
with the checkmark, and the first person appears on the canvas. After that,
grow the tree from the cards themselves.

## Families

Inside the full person editor, add parents, a partner, or children. Type a
name to pick an existing person; chips show the members of each family.
Removing a person from a family or deleting a family is one click.

## Sources and notes

- **Source Citations**: attach a source to a person (with a title and author) or reuse an existing source. Each attachment is a citation with its own page, quality and text; edit or remove it from the list.
- **Notes**: free-form research notes attached to a person. Every note belongs
  to one record: add, edit or delete it in that record's Notes section. A
  shared note from an imported GEDCOM file is copied to each record that
  references it.

## Addresses

Each fact and repository has one private address. A person's address is a residence fact, so it can carry a date and sources like any other fact. Edit it in the address section of that record; notes, sources, media and tasks attached to the address stay there too. There is no separate address list or tab.

## Tasks

Tasks have a creation date and a reminder date. Closing a task only changes its status; no separate completion date is stored. Most editors have a **Tasks** section: add a task there and it
is linked to that record automatically. Task editors are the exception: a task
card keeps Notes and Media, and a media link is not an attachment target for
tasks. Facts carry their own Tasks section in their attachment panel; a
citation has only Notes, so attach evidence-related tasks to its source.
**Related to** links a task to one or more records in the tree — a person,
family, event, source, media, place, repository, address or title, but not
another task, a citation or a media link; leave
it empty for a free-standing task. A task is shared: editing it anywhere updates the same
record, and deleting one related record leaves the task in place. Use
**Attach an existing task** to reuse a shared task instead of creating a new
one.

Titles, addresses and family partner/child links have the same
Notes, Sources and Tasks sections as the main entity
tabs. Contacts belong to the person, fact or repository they describe, not to an
address. Tasks keep Notes and Media, but have no Sources, Contacts or Tasks
sections. A media link is not an attachment target.

## Media

Photos are ordinary files in the `media/` folder next to the project. Add them from a person, family, source, place, repository, title, task or address; the media tab's **Related to** section manages the records this media is attached to. Each media card holds exactly one file. Click a preview to open the media tab, where you can edit the title and date. Use the star on a target's Media section to choose its main photo.

A media record can be linked to several targets, or to none. **Detach from this record** removes one link and is available for every link, including the last one; the media stays in the library. **Delete media** removes the record and its file copy. Deleting a target record removes only its links, so a media record can remain without links. Media imported from a GEDCOM `OBJE` with several files becomes one card per file; `TRAN` alternative formats are not imported.

## Ordering

Family partners and children are listed in a derived order: partners by sex, birth date, name and id; children by birth date (baptism as the fallback), name and id. Names use their canonical order. The order is not stored and cannot be dragged; it can change when names, dates or sexes change.
