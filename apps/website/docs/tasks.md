# Tasks

Tasks are research work items. The **Tasks** view lists all tasks; **Add
task** opens a new task tab, and clicking a task opens it. A closed task is
shown struck through and sorted after open tasks.

## Task fields

- **Task** — the text, required.
- **Priority** — Low, Medium, or High.
- **Status** — Open, Waiting, In progress, or Closed.
- **Reminder** — an optional date-and-time value with a calendar popover and a
  Clear button. An invalid date and time is rejected.

A task stores no completion date: closing it only changes its status. The
creation time is kept internally but is not shown in the editor. A new task
has a **Create** button; an existing task saves as you go and has a **Delete**
button.

## Related records

The **Related to** picker links a task to one or more records of these types:
Person, Family, Event, Source, Media, and Place. A task cannot be related to
another task, a citation, a media link, or a repository. Leave **Related to**
empty for a free-standing task.

A task is shared: editing it anywhere changes the same record, and deleting a
related record removes only its link — the task stays in the tree. Use
**Attach an existing task** in a record's Tasks section to reuse a task
instead of creating a new one.

## Attachments

A task itself has **Notes** and **Media** sections only: no sources,
contacts, or tasks. Media and notes attached to the task stay with it when it
is shared between records.

## Tasks sections on other records

Most record editors have a **Tasks** section: person, family, fact, source,
media, and place. Type in the box and press **Add task** to create a task
already linked to that record, or **Attach an existing task** to link one.
Each row can open the task, remove the link from this record, or delete the
task. A task editor keeps its own **Related to** picker, **Notes**, and
**Media**.
