# Family tree canvas

The tree opens as an interactive canvas in the **Family Tree** tab. The left
activity bar holds the lists of records; the canvas shows the focused person's
relatives around them.

## Moving around the canvas

- **Pan** by dragging the background, or scroll with the wheel or two-finger
  trackpad gesture. **Zoom** with `Ctrl`+scroll (`Cmd`+scroll on macOS) or a
  pinch gesture. The three buttons in the lower-left corner zoom out, zoom in,
  and **Fit to screen**.
- **Refocus** on a person by double-clicking their card or using the **Focus
  on person** action in the card toolbar or the person editor header. The
  **People** view only opens the person's editor tab.
- **Back** and **Forward** in the title bar return to previous tabs and tree
  locations.

## What the chart shows

- **Ancestors and descendants** are shown together: four generations above
  the focus and four below.
- **Siblings and spouses** of each direct person appear beside their card, one
  level deep. When more relatives lie outside the chart, a short arrow at the
  card edge points in their direction: up for hidden parents, down for hidden
  children, and sideways for hidden siblings or spouses. The arrow is only a
  hint and does not open anything.
- A person with several unions or several parent families appears with
  separate family lines; each union and each parent family is drawn
  explicitly.
- Clicking an empty part of the canvas clears the selection. Cards are laid
  out automatically and cannot be dragged; there is no collapse/expand
  setting.

## Cards

Each card shows the person's main photo (or an initials avatar when there is
no photo), their name, the years of life (with `†` when the person is
deceased), and small badges counting notes, cited sources, and media. The left
edge marks the father's line in blue and the mother's line in pink. The accent
frame marks the selected card and the focus person.

## Adding relatives

Select a card to reveal its toolbar:

- **Add relative** opens a menu with **Child**, **Spouse**, **Parent**, and
  **Sibling**. A new draft card appears next to the person; type the given
  name and surname, choose Female or Male if you want, and confirm with the
  checkmark. The cross discards the draft. **Spouse** always creates a new
  family. When several families fit a child, parent, or sibling, the menu shows
  a submenu with the concrete family, plus a new-family option where it
  applies.
- **Edit** opens the full person editor as a tab.
- **Focus on person** makes this person the center of the chart. The same
  action is in the person editor header, where it also switches to the
  **Family Tree** tab.
- Deleting a person is done in the person editor, not from the canvas.

A new (empty) tree shows one draft card labelled **Add the first person**.
Click it (or press `Enter` or `Space`) to open the same small form; saving it
creates the first person.

If a save fails, the canvas shows a notice at the bottom right. When a change
was saved but the view could not refresh, the notice offers **Retry**.

## Family lines

Click a family line to select it. Its toolbar offers **Add to family** and
**Edit family**:

- **Add to family** adds a child when the family has at least one partner, and
  adds the missing spouse when the family has one partner and at least one
  child.
- **Edit family** opens the family editor tab. A family with no partners shows
  only **Edit family**.

See [Families](families.md) for the family editor.

## Keyboard

Cards are keyboard-focusable. `Enter` or `Space` selects a focused card,
`Escape` clears the selection, and double-click refocuses a card with the
pointer. Family lines are focusable buttons with their own `Enter`/`Space`
activation. In a draft card, `Enter` or `Space` starts editing and `Escape`
cancels it. Delete and Backspace are not bound on the canvas.
