---
source-hash: 2940599328bc
---

# Raccourcis clavier

Dóru suit les conventions habituelles des éditeurs : sous macOS, les raccourcis
utilisent ⌘, sous Linux et Windows Ctrl ; Maj et Alt/Option (⌥) sont identiques
partout. Les combinaisons (avec ⌘/Ctrl/Alt) fonctionnent partout, y compris dans
les champs de texte et la saisie du chat ; la frappe simple ne déclenche jamais un
raccourci.

## Projets

| Action | macOS | Linux / Windows |
| --- | --- | --- |
| Nouveau projet… | `⌘N` | `Ctrl+N` |
| Nouvelle fenêtre | `⌘⇧N` | `Ctrl+Shift+N` |
| Ouvrir un projet… | `⌘O` | `Ctrl+O` |
| Enregistrer (importations non enregistrées) | `⌘S` | `Ctrl+S` |
| Ouvrir les paramètres | `⌘,` | `Ctrl+,` |

## Navigation

| Action | macOS | Linux / Windows |
| --- | --- | --- |
| Précédent | `⌘[` | `Alt+←` |
| Suivant | `⌘]` | `Alt+→` |
| Afficher/masquer le chat avec l'agent IA | `⌘⌥B` | `Ctrl+Alt+B` |

Précédent et Suivant parcourent l'historique de navigation de la fenêtre :
l'onglet actif plus, sur l'onglet arbre, la personne ciblée.

## Onglets

| Action | macOS | Linux / Windows |
| --- | --- | --- |
| Fermer l'onglet | `⌘W` | `Ctrl+W` |
| Onglet suivant | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Onglet précédent | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Aller à l'onglet 1–9 | `⌘1`…`⌘9` | `Ctrl+1`…`Ctrl+9` |

Les raccourcis suivant et précédent fonctionnent sur toutes les plateformes :
la paire `Ctrl+Tab` et la paire `⌘⇧]` / `⌘⇧[` sont toutes deux acceptées. Le
changement d'onglet boucle aux extrémités. `⌘9` (`Ctrl+9`) saute au dernier
onglet, même lorsque moins de neuf onglets sont ouverts ; un numéro au-delà du
dernier onglet atterrit aussi sur le dernier onglet.

## Édition

| Action | macOS | Linux / Windows |
| --- | --- | --- |
| Annuler | `⌘Z` | `Ctrl+Z` |
| Rétablir | `⌘⇧Z` | `Ctrl+Shift+Z` |

Chaque modification de l'arbre faite dans la fenêtre — y compris les
modifications du chat intégré avec un fournisseur local ou compatible OpenAI —
est une étape annulable. L'importation d'un fichier GEDCOM et la création d'un
projet ne sont pas annulables, et l'enregistrement d'une importation non
enregistrée réinitialise l'historique. Les modifications faites par un chat
d'agent ACP ou un
client MCP externe s'exécutent dans un processus auxiliaire séparé et ne sont pas
restaurées par l'annulation/rétablissement de la fenêtre. L'historique
d'annulation est en mémoire et est perdu lorsque le projet se ferme ou que
l'application redémarre.

## Canevas et menus

- Sur le canevas, `Enter` ou `Space` sélectionne une carte ou une ligne familiale
  ciblée, et `Escape` efface la sélection. Dans une carte brouillon, `Enter` ou
  `Space` démarre l'édition et `Escape` l'annule.
- Les menus prennent en charge les flèches, `Home`/`End`, `Enter`/`Space`,
  `ArrowRight` pour ouvrir un sous-menu, et `ArrowLeft`/`Escape` pour fermer.
- Les infobulles de calendrier se ferment avec `Escape` ; le menu du système de
  calendrier prend en charge la navigation par flèches.
- Le glisser-déposer des onglets s'annule avec `Escape`.

## Pendant la saisie

- **Chat** : `Enter` envoie le message ; `Shift+Enter` insère un saut de ligne.
- **Notes** : appuyez sur **Ajouter une note** pour ajouter une note ; `Enter`
  dans le champ des notes ne l'envoie pas.

## Éléments de menu standard

Sous macOS, les menus natifs **Fichier**, **Édition**, **Affichage**,
**Application** et **Fenêtre** fournissent les éléments et accélérateurs standard
de la plateforme pour les actions d'édition, de fenêtre et d'application
(copier, couper, coller, tout sélectionner, zoom, plein écran, recharger, outils
de développement, réduire, fermer la fenêtre, quitter). Sous Linux et Windows,
les mêmes commandes figurent dans le bouton **Menu** de la fenêtre ; copier,
couper, coller et tout sélectionner fonctionnent aussi avec les raccourcis
habituels d'édition de texte, tandis que les fenêtres elles-mêmes se ferment avec
les contrôles de fenêtre du système d'exploitation.

La page d'éditeur vide (affichée lorsque tous les onglets sont fermés) présente
un échantillon rotatif de cinq raccourcis en guise de rappel ; ouvrez puis fermez
un onglet pour en voir un autre ensemble.
