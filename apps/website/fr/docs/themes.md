---
source-hash: 06873577631b
---

# Thèmes

L'interface est mise en forme via des propriétés personnalisées CSS appliquées
au niveau de l'application — un thème n'est jamais propre à un projet. Choisissez
un thème dans **Paramètres → Thème** ou définissez `"theme"` dans `settings.json`
(voir [Fichiers de configuration](configuration.md)). L'apparence du système
d'exploitation est la seule autorité pour le mode sombre ou clair : un fichier de
thème contient les deux palettes, et Dóru bascule instantanément lorsque le
système change d'apparence.

## Thèmes intégrés

Chaque thème fourni dispose d'une palette sombre et d'une palette claire :

| Id du thème | Nom affiché |
| --- | --- |
| `doru` | Dóru (par défaut) |
| `one-dark` | One Dark |
| `github` | GitHub |
| `solarized` | Solarized |
| `gruvbox` | Gruvbox |
| `catppuccin` | Catppuccin |
| `ayu` | Ayu |
| `rose-pine` | Rosé Pine |
| `everforest` | Everforest |

La palette Dóru par défaut suit l'icône de l'application : un vert forêt profond
avec des tons papier chaleureux. La palette sombre superpose les surfaces d'un
canevas presque noir teinté de vert vers un chrome plus clair et des popovers ;
la palette claire utilise un papier chaleureux et de la crème.

## Thèmes personnalisés

Déposez un fichier `<id>.json` dans le dossier `themes` du répertoire de données
de l'application (au même endroit que `settings.json` ; utilisez **Ouvrir le
dossier des thèmes** dans Paramètres pour l'ouvrir). Sélectionnez-le ensuite dans
**Paramètres → Thème** ou écrivez `"theme": "<id>"` dans `settings.json`. Un
thème personnel portant le même id qu'un thème intégré le remplace.

Les fichiers de thème sont surveillés : ajouter, modifier ou supprimer un fichier
s'applique sans redémarrer l'application, et la liste des thèmes dans Paramètres
se rafraîchit. Un fichier malformé ou ne correspondant pas au schéma est ignoré
et masqué de la liste, avec un avertissement écrit dans le journal.

Un fichier de thème est du JSON simple (sans commentaires) :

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

Le nom du fichier (sans `.json`) est l'id du thème ; `name` est le nom affiché et
retombe sur l'id. `dark` et `light` sont des objets associant une clé de palette
à n'importe quelle valeur CSS ; chaque clé devient une propriété personnalisée
`--doru-<key>`. Les clés omises conservent leur valeur de base. Ajoutez la ligne
`$schema` pour obtenir l'autocomplétion et la validation dans les éditeurs qui
comprennent JSON Schema. Les thèmes intégrés sont en lecture seule et vivent
dans les ressources de l'application.

## Variables de palette

| Variable | Signification |
| --- | --- |
| `bg-canvas` | arrière-plan de l'éditeur et bande d'onglets |
| `bg-chrome` | barre d'activité, barres latérales, surface des panneaux flottants |
| `bg-chrome-active` | onglet actif et surfaces actives du chrome |
| `bg-raised` | cartes, puces, la saisie du chat |
| `bg-popover` | menus et sélecteurs |
| `bg-input` | boutons, champs de saisie, listes déroulantes |
| `fg` | texte principal |
| `fg-muted` | texte atténué |
| `fg-faint` | texte discret |
| `border` | filets fins |
| `border-strong` | bordures plus marquées |
| `accent` | couleur d'accent (vert forêt/sauge) |
| `accent-hover` | accent survolé |
| `accent-active` | accent pressé |
| `on-accent` | texte sur le fond d'accent |
| `accent-alpha` | accent translucide (puces, bulles de chat) |
| `overlay-hover` | superposition de survol |
| `overlay-pressed` | superposition pressée |
| `success` | couleur d'état de succès |
| `warning` | couleur d'état d'avertissement |
| `danger` | couleur d'état de danger |
| `info` | couleur d'état d'information |
| `ring` | anneau d'élévation de 0,5 px (une valeur box-shadow) |

Les mêmes noms de clé permettent de remplacer d'autres jetons `--doru-*` qui ont
des valeurs par défaut intégrées : la géométrie (`radius-sm` / `radius-md` /
`radius-lg` = 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px,
`panel-radius` = 8 px), les jetons d'espacement, `focus` (par défaut `accent`) et
les teintes des lignes généalogiques `line-paternal` et `line-maternal`.
