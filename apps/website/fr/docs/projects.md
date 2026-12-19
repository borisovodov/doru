---
source-hash: 6e3a6d3766eb
---

# Projets, fenêtres et liens

## Le fichier de projet

Un projet est un seul fichier `.doru` : une base de données SQLite. Les photos
et les scans sont des fichiers ordinaires dans un dossier `media/` à côté, créé
à la demande. Le nom du fichier est le nom du projet ; déplacer ou renommer le
fichier déplace ou renomme le projet. Il y a un arbre par fichier de projet.

**Créer un nouveau projet…** demande un emplacement et un nom (par défaut `Arbre généalogique.doru`) et crée un projet vide et neuf à cet endroit. Les fichiers existants ne sont jamais remplacés : si le nom choisi est déjà pris, Dóru demande un autre nom et laisse le fichier existant intact. **Ouvrir un projet…** ouvre un fichier `.doru` existant. Ouvrir un projet déjà ouvert dans une fenêtre donne le focus à cette fenêtre au lieu d'ouvrir une seconde copie. La création et l'enregistrement d'un projet nécessitent un système de fichiers prenant en charge les liens physiques, comme un disque local NTFS, APFS ou ext4 ; sinon Dóru vous demande de choisir un autre dossier.

La page de démarrage liste jusqu'à dix projets récents, les plus récents en
premier. Retirez une entrée avec son bouton **Retirer des projets récents**.

## Enregistrement

Il n'y a pas de bouton Enregistrer pour un projet enregistré, car chaque
modification est enregistrée au fur et à mesure :

- L'ajout, la modification et la suppression d'enregistrements et de pièces
  jointes s'appliquent immédiatement.
- Les éditeurs existants enregistrent lorsqu'un champ perd le focus. Quitter
  l'onglet ou fermer la fenêtre exécute d'abord les modifications en attente ;
  si un enregistrement échoue, l'onglet ou la fenêtre reste ouvert et vous
  pouvez réessayer.
- Les nouvelles personnes, sources, lieux, dépôts et tâches ne sont écrits que
  lorsque vous appuyez sur **Créer**. Un nouvel enregistrement auquel il manque
  une valeur obligatoire est affiché avec une erreur et est abandonné si vous le
  fermez sans corriger.
- De nombreuses actions peuvent être annulées avec **Annuler** ; voir
  [Raccourcis clavier](shortcuts.md).

**Enregistrer** (`⌘S`, `Ctrl+S` ou le bouton de la barre de titre) ne sert que pour un projet démarré par l'ouverture d'un fichier GEDCOM. Ce projet vit dans un emplacement temporaire avec une marque `•` dans le titre jusqu'à ce que vous l'enregistriez : la boîte de dialogue d'enregistrement demande un nouvel emplacement `.doru`, y déplace le projet et ses médias, et à partir de là le projet s'enregistre automatiquement comme n'importe quel autre. Les fichiers existants ne sont pas remplacés ; choisissez un autre nom si l'emplacement est déjà occupé.

## Fenêtres

Chaque projet s'ouvre dans sa propre fenêtre. **Nouvelle fenêtre** (`⌘⇧N`,
`Ctrl+Shift+N`) ouvre une autre page de démarrage sans fermer le projet actuel.
Fermer la dernière fenêtre de projet sous macOS laisse l'application en cours
d'exécution ; ouvrir Dóru à nouveau affiche la page de démarrage.

Les fenêtres de projets ouvertes sont restaurées au prochain lancement. La liste
ouvre uniquement les fenêtres des projets — la disposition des onglets n'est
pas restaurée. Sous macOS, Dóru réaccorde l'accès aux fichiers de projets
récents via des signets de portée de sécurité, afin que les projets récents se
rouvrent de manière fiable même dans les versions sandboxées.

## Fichiers et liens

- **Associations de fichiers.** Ouvrir un fichier `.doru` depuis le gestionnaire
  de fichiers démarre Dóru (ou donne le focus à la fenêtre en cours) et ouvre le
  projet. Les fichiers `.ged` et `.gdz` s'ouvrent de la même façon et démarrent
  une importation (voir ci-dessous). Sous Windows installé avec Scoop, les
  associations de fichiers sont facultatives : importez une fois le fichier
  `install-associations.reg` depuis le dossier de l'application Scoop pour les
  enregistrer.
- **Liens `doru://`.** L'application enregistre le schéma d'URL `doru://`, de
  sorte qu'un lien `doru://open?path=…` ouvre le projet — ou importe un fichier
  `.ged`/`.gdz` — même lorsque l'application n'est pas encore lancée.

Pour les liens `doru://` :

- Le chemin doit être un **chemin absolu** et **encodé pour l'URL** (`%20` pour
  les espaces, etc.), par exemple
  `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Si l'application n'est pas lancée, le lien la démarre et ouvre le projet
  immédiatement. Si l'application est déjà lancée, le projet s'ouvre dans
  l'instance en cours — une seconde instance n'est jamais démarrée, et la
  fenêtre du projet déjà ouvert reçoit le focus.
- Les liens ne fonctionnent que pour les types de fichiers que l'application
  ouvre directement : les projets `.doru` et les fichiers GEDCOM `.ged`/`.gdz`.

Sous macOS, `open "doru://open?path=…"` envoie le lien depuis le terminal ou
d'autres applications ; sous Linux, `xdg-open` fait de même.

## Ouvrir des fichiers GEDCOM

Dóru importe les fichiers GEDCOM 5.x et 7.0 (`.ged`) et les archives GEDZIP
(`.gdz`) lorsque vous les ouvrez depuis le gestionnaire de fichiers, les passez
en ligne de commande ou les ouvrez via un lien `doru://`. L'importation crée un
nouveau projet pas encore enregistré, nommé d'après le fichier importé ; sa
fenêtre affiche la marque `•` et le bouton **Enregistrer**. Enregistrez-le au
format `.doru` comme décrit ci-dessus.

L'importation est un mappage vers le modèle propre à Dóru, pas une copie
bit à bit : les champs et données de fournisseurs que Dóru ne modélise pas sont
ignorés. Les médias d'une archive GEDZIP, les fichiers locaux voisins du fichier
`.ged` (dans le même dossier) et les simples URL `http(s)` sont copiés ou
téléchargés dans le dossier `media/` du projet lorsqu'il s'agit d'images JPEG ou
AVIF. Les fichiers non pris en charge sont journalisés et ignorés ; un
téléchargement distant échoué reste une référence de média externe avec une
image de remplacement.
