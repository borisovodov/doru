# Families

A family (a union) joins up to two partners and their children. Families grow
from the canvas: **Add relative** on a card creates a child, spouse, parent,
or sibling in a family, and **Add to family** on a family line adds a child or
the missing spouse.

## Opening a family

The **Families** view lists every family with its label, child count, and the
date of a marriage event when present. Click a family there, or click its
line on the canvas and choose **Edit family**, to open the family editor tab.
The tab title is the partners' names joined with `&`, or the first child's
name when the family has no partners.

## Partners

The partner section is titled **Partners**, **Husband**, **Wife**, or
**Husband & wife** depending on the current partners' sexes. Use **Pick a
person** and **Add partner** (or **Add husband** / **Add wife**) to add an
existing person; a family can have at most two partners. Existing members are
not offered again. Remove a partner with the remove button on their row.
Family editors only link existing people — use the canvas to create a new
person.

## Children

The **Children** section lists the children. Use **Pick a person** and **Add
child** to add an existing person. Each child has a relationship type for each
parent — **Birth**, **Adopted**, **Foster**, or **Stepchild** — with labels
that follow the parents' sexes: father and mother for an opposite-sex pair or
single parent, or parent 1 and parent 2 / the parent's name for same-sex and
unknown-sex families. Remove a child with the remove button on their row.

## Events and facts

Every family has its own **Events** and **Facts** sections. Family events
include Marriage, Divorce, Engagement, and similar events; family facts
include Number of children and Residence. They use the same quick editor and
full fact tab as a person's events and facts — see
[Events, facts, and dates](events-dates.md).

## Sources, notes, media, and tasks

The family editor has **Source Citations**, **Notes**, **Media**, and
**Tasks** sections. A family has no contacts section. **Delete family**
removes the family, its events, and its attachments as one undoable step;
deleting a family clears the adoption markers and event-family links on
surviving facts and restores them on undo.

## Ordering

Partners, children, and a person's families are shown in a derived order —
the order is not stored, cannot be dragged, and can change when names, dates,
or sexes change:

- Partners sort by sex, birth date, name, and id.
- Children sort by birth date, then christening or baptism as a fallback,
  then name and id.
- A person's unions sort by the earliest dated positive family event (a dated
  marriage event first), then by creation time and id. Parent families sort
  by the relation type first (birth, adopted, foster, step), then the same
  union rule.
