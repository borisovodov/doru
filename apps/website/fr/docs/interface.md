---
source-hash: edfd6a52d6b0
---

# La fenêtre de l'application

Une fenêtre Dóru est un espace de travail : un projet, une barre d'activité et
une barre latérale à gauche, une zone d'édition à onglets, et le panneau Chat
avec l'agent à droite.

## Barre de titre et menus

- La barre de titre affiche le nom du projet (le nom du fichier `.doru` sans
  l'extension). Un projet importé pas encore enregistré affiche le nom de son
  fichier importé avec une marque `•`.
- **Précédent** et **Suivant** parcourent l'historique de navigation de la
  fenêtre.
- **Enregistrer** n'apparaît que pour un projet importé pas encore enregistré.
- **Afficher/masquer le chat avec l'agent IA** affiche ou masque le panneau de
  chat.
- Sous macOS, l'application dispose d'une barre de menus native. Sous Linux et
  Windows, les mêmes commandes **Fichier**, **Édition** et **Affichage** se
  trouvent derrière un bouton **Menu** dans la barre de titre.

## Barre d'activité et barre latérale

La barre de gauche contient les vues. Cliquer sur une vue l'ouvre ; la barre
latérale voisine la barre de gauche liste les enregistrements de cette vue.

- **Arbre généalogique** — le canevas de l'arbre. Il remplit la zone d'édition,
  donc la barre latérale est masquée tant qu'il est actif.
- **Personnes** — toutes les personnes ; ouvre un onglet d'éditeur de personne.
- **Familles** — toutes les familles ; ouvre un onglet d'éditeur de famille.
- **Lieux** — tous les lieux ; ouvre un onglet d'éditeur de lieu.
- **Tâches** — toutes les tâches ; ouvre un onglet d'éditeur de tâche.
- **Sources** — bascule entre **Sources** et **Dépôts** ; ouvre un onglet
  d'éditeur de source ou de dépôt.
- **Médias** — la bibliothèque de médias ; ouvre un onglet d'éditeur de média.
- **Paramètres** — l'engrenage en bas ouvre l'onglet Paramètres.

La barre latérale et le panneau Chat avec l'agent peuvent être redimensionnés
en faisant glisser le séparateur entre les panneaux.

## Onglets

Tout ce qui n'est pas une vue de barre latérale s'ouvre comme un onglet dans la
zone d'édition : les éditeurs de personne, de famille, de fait, de source, de
lieu, de dépôt, de tâche et de média, plus **Arbre généalogique**,
**Paramètres** et **Mentions tierces**. Les onglets restent ouverts lorsque vous
passez de l'un à l'autre. Fermez un onglet avec son bouton de fermeture, un clic
du milieu ou `⌘W` / `Ctrl+W` ; faites glisser les onglets pour les réorganiser.
Le changement d'onglet est enregistré dans l'historique de navigation de la
fenêtre, de sorte que **Précédent** et **Suivant** reviennent aux onglets déjà
visités.

Lorsque tous les onglets sont fermés, la zone d'édition affiche un échantillon
rotatif de raccourcis clavier. La page de démarrage (Créer un nouveau projet,
Ouvrir un projet et la liste des projets récents) s'affiche dans une fenêtre
sans projet.

## Historique de navigation

Chaque emplacement que vous visitez — l'onglet actif et, pour l'onglet arbre, la
personne ciblée — est enregistré dans un historique unique au niveau de la
fenêtre. Les boutons Précédent et Suivant de la barre de titre, leurs raccourcis
et le double-clic sur une carte de l'arbre pour recentrer utilisent tous le même
historique. Changer d'onglet et cibler une personne ajoutent des entrées ;
fermer un onglet l'ignore lorsque vous naviguez en arrière.

## Langue et dates

La langue de l'interface suit le système d'exploitation ; il n'y a pas de
réglage de langue dans l'application. Dóru est livré avec 17 langues. Les
préférences régionales pour l'ordre et le séparateur des dates numériques
viennent aussi de la locale du système d'exploitation, même lorsque la langue de
l'interface est l'anglais.

## Paramètres

L'onglet **Paramètres** comporte quatre sections : **Fournisseur d'IA**,
**Thème**, **Diagnostics** et **À propos**. Voir [Paramètres](settings.md).
