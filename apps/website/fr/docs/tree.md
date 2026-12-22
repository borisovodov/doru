---
source-hash: 5842427b76e7
---

# Canevas de l'arbre généalogique

L'arbre s'ouvre comme un canevas interactif dans l'onglet **Arbre
généalogique**. La barre d'activité de gauche contient les listes
d'enregistrements ; le canevas affiche les proches de la personne ciblée autour
d'elle.

## Se déplacer sur le canevas

- **Panoramique** en faisant glisser l'arrière-plan, ou défiler avec la molette
  ou le geste à deux doigts du trackpad. **Zoom** avec `Ctrl`+défilement
  (`Cmd`+défilement sous macOS) ou un geste de pincement. Les trois boutons dans
  le coin inférieur gauche zooment arrière, zooment avant et **Ajustent à
  l'écran**.
- **Recentrer** sur une personne en double-cliquant sur sa carte ou avec
  l'action **Centrer sur la personne** dans la barre d'outils de la carte ou dans
  l'en-tête de l'éditeur de la personne. La vue **Personnes** ouvre seulement
  l'onglet de l'éditeur de la personne.
- **Précédent** et **Suivant** dans la barre de titre reviennent aux onglets et
  positions de l'arbre précédents.

## Ce que le graphique affiche

- **Ancêtres et descendants** sont affichés ensemble : quatre générations
  au-dessus du focus et quatre en dessous.
- **Frères et sœurs et conjoints** de chaque personne directe apparaissent à
  côté de sa carte, sur un niveau de profondeur. Lorsque d'autres proches se
  trouvent hors du schéma, une courte flèche sur le bord de la carte indique
  leur direction : vers le haut pour les parents masqués, vers le bas pour les
  enfants masqués et sur le côté pour les frères, sœurs ou conjoints masqués. La
  flèche n'est qu'un indice et n'ouvre rien.
- Une personne ayant plusieurs unions ou plusieurs familles de parents apparaît
  avec des lignes familiales distinctes ; chaque union et chaque famille de
  parents est dessinée explicitement.
- Cliquer sur une partie vide du canevas efface la sélection. Les cartes sont
  disposées automatiquement et ne peuvent pas être glissées ; il n'y a pas de
  réglage de repli/déploiement.

## Cartes

Chaque carte affiche la photo principale de la personne (ou un avatar avec les
initiales en l'absence de photo), son nom, les années de vie (avec `†` lorsque
la personne est décédée) et de petits badges comptant les notes, les sources
citées et les médias. Le bord gauche marque la ligne paternelle en bleu et la
ligne maternelle en rose. Le cadre d'accent marque la carte sélectionnée et la
personne ciblée.

## Ajouter des proches

Sélectionnez une carte pour révéler sa barre d'outils :

- **Ajouter un proche** ouvre un menu avec **Enfant**, **Conjoint**, **Parent**
  et **Frère/sœur**. Une nouvelle carte brouillon apparaît à côté de la
  personne ; saisissez le prénom et le nom de famille, choisissez Féminin ou
  Masculin si vous le souhaitez, et confirmez avec la coche. La croix rejette le
  brouillon. **Conjoint** crée toujours une nouvelle famille. Lorsque plusieurs
  familles conviennent à un enfant, un parent ou un frère/une sœur, le menu
  affiche un sous-menu avec la famille concrète, plus une option de nouvelle
  famille lorsque c'est applicable.
- **Modifier** ouvre l'éditeur complet de la personne en onglet.
- **Centrer sur la personne** place cette personne au centre du graphique. La
  même action se trouve dans l'en-tête de l'éditeur de la personne, où elle passe
  aussi à l'onglet **Arbre généalogique**.
- La suppression d'une personne se fait dans l'éditeur de personne, pas depuis
  le canevas.

Un arbre nouveau (vide) affiche une carte brouillon intitulée **Ajouter la
première personne**. Cliquez dessus (ou appuyez sur `Enter` ou `Space`) pour
ouvrir le même petit formulaire ; l'enregistrer crée la première personne.

Si un enregistrement échoue, le canevas affiche une notification en bas à
droite. Lorsqu'une modification a été enregistrée mais que la vue n'a pas pu se
rafraîchir, la notification propose **Réessayer**.

## Lignes familiales

Cliquez sur une ligne familiale pour la sélectionner. Sa barre d'outils propose
**Ajouter à la famille** et **Modifier la famille** :

- **Ajouter à la famille** ajoute un enfant lorsque la famille a au moins un
  partenaire, et ajoute le conjoint manquant lorsque la famille a un partenaire
  et au moins un enfant.
- **Modifier la famille** ouvre l'onglet de l'éditeur de famille. Une famille
  sans partenaire n'affiche que **Modifier la famille**.

Voir [Familles](families.md) pour l'éditeur de famille.

## Clavier

Les cartes sont accessibles au clavier. `Enter` ou `Space` sélectionne une carte
ciblée, `Escape` efface la sélection, et le double-clic recentre une carte à la
souris. Les lignes familiales sont des boutons focalisables avec leur propre
activation `Enter`/`Space`. Dans une carte brouillon, `Enter` ou `Space` démarre
l'édition et `Escape` l'annule. Les touches Supprimer et Retour arrière ne sont
pas associées sur le canevas.
