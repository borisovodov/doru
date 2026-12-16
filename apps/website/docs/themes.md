# Themes

The interface is styled through CSS custom properties applied at the app
level — a theme is never per project. Pick a theme in **Settings → Theme** or
set `"theme"` in `settings.json` (see [Configuration files](configuration.md)).
The operating system appearance is the only authority for dark or light: one
theme file holds both palettes, and Dóru switches instantly when the OS
switches appearance.

## Built-in themes

Each bundled theme has a dark and a light palette:

| Theme id     | Display name |
| ------------ | ------------ |
| `doru`       | Dóru (default) |
| `one-dark`   | One Dark     |
| `github`     | GitHub       |
| `solarized`  | Solarized    |
| `gruvbox`    | Gruvbox      |
| `catppuccin` | Catppuccin   |
| `ayu`        | Ayu          |
| `rose-pine`  | Rosé Pine    |
| `everforest` | Everforest   |

The default Dóru palette follows the app icon: a deep forest green with warm
paper tones. The dark palette layers surfaces from a near-black green-tinted
canvas to lighter chrome and popovers; the light palette uses warm paper and
cream.

## User themes

Put a `<id>.json` file in the `themes` folder inside the app data directory
(the same place as `settings.json`; use **Open themes folder** in Settings to
open it). Then select it in **Settings → Theme** or write `"theme": "<id>"`
in `settings.json`. A user theme with the same id as a bundled theme
overrides it.

Theme files are watched: adding, editing, or removing a file applies without
restarting the app, and the theme list in Settings refreshes. A file that is
malformed or does not match the schema is skipped and hidden from the list,
with a warning written to the log.

A theme file is plain JSON (no comments):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

The file name (without `.json`) is the theme id; `name` is the display name
and falls back to the id. `dark` and `light` are objects mapping a palette
key to any CSS value; every key becomes a `--doru-<key>` custom property.
Keys you omit keep their baseline value. Add the `$schema` line to get
autocompletion and validation in editors that understand JSON Schema. Bundled
themes are read-only and live in the app's resources.

## Palette variables

| Variable                  | Meaning                                              |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | editor background and tab strip                    |
| `bg-chrome`               | activity bar, sidebars, floating-panel surface     |
| `bg-chrome-active`        | active tab and active chrome surfaces              |
| `bg-raised`               | cards, chips, the chat input                       |
| `bg-popover`              | menus and pickers                                  |
| `bg-input`                | buttons, inputs, selects                           |
| `fg`                      | main text                                          |
| `fg-muted`                | muted text                                         |
| `fg-faint`                | faint text                                         |
| `border`                  | hairline borders                                   |
| `border-strong`           | stronger borders                                   |
| `accent`                  | accent colour (forest/sage green)                  |
| `accent-hover`            | hovered accent                                     |
| `accent-active`           | pressed accent                                     |
| `on-accent`               | text on the accent background                      |
| `accent-alpha`            | translucent accent (chips, chat bubbles)           |
| `overlay-hover`           | hover overlay                                      |
| `overlay-pressed`         | pressed overlay                                    |
| `success`                 | success state colour                               |
| `warning`                 | warning state colour                               |
| `danger`                  | danger state colour                                |
| `info`                    | info state colour                                  |
| `ring`                    | 0.5px elevation ring (a box-shadow value)          |

The same key naming can override other `--doru-*` tokens that have built-in
defaults: geometry (`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 / 8 px,
`control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` = 8 px),
spacing tokens, `focus` (defaults to `accent`), and the pedigree line tints
`line-paternal` and `line-maternal`.
