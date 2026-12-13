---
source-hash: 3fa31c638bec
---

# Travailler avec l'arbre

L'arbre s'ouvre comme un canevas interactif. Tout ce qui suit se passe sur le
canevas lui-même ; la liste des personnes se trouve dans la vue **Personnes** de
la barre d'activité de gauche.

## Navigation

- **Panoramique** en faisant glisser l'arrière-plan, **zoom** avec la molette ou
  le trackpad ; les boutons de zoom se trouvent dans le coin du canevas.
- **Recentrer** sur une personne en double-cliquant sur sa carte. Les boutons Précédent/Suivant de la fenêtre ramènent aux onglets et positions précédents de l’arbre.
- **Ancêtres et descendants** sont toujours affichés ensemble : quatre générations de parents et grands-parents au-dessus du focus, quatre générations d'enfants en dessous.
- **Frères et sœurs et conjoints** de chaque personne directe apparaissent à côté de sa carte. Un petit indice sur une carte latérale signale d’autres parents non développés.
- **Recherche** : saisissez un nom dans le champ de recherche de la barre d'outils
  et choisissez un résultat pour sauter à cette personne.

## Cartes

Chaque carte affiche un avatar avec les initiales, le nom, les années de vie (avec
† pour les personnes décédées) et de petits badges affichant le nombre de notes,
de sources et de médias. Le bord gauche marque la ligne paternelle (bleue) et maternelle
(rose) dans les graphiques d'ancêtres ; le cadre d'accent marque la personne au
centre.

## Édition

Sélectionnez une carte pour révéler la barre d'actions :

- **Ajouter un proche** — ouvre un menu avec **Enfant**, **Conjoint**, **Parent** et **Frère/sœur**. Une nouvelle carte vide apparaît à côté de la personne ; saisissez le nom directement dans la carte et confirmez-le avec la coche (la croix l'annule). Lorsque plusieurs unions ou familles d'origine correspondent, le menu affiche un sous-menu avec la famille concernée. **Conjoint** crée toujours une nouvelle union.
- **Modifier** — ouvre l’éditeur complet de la personne en onglet : noms, sexe, familles, événements et faits (naissance, décès, profession, résidence, etc.) avec leurs dates, lieux et sources, notes et médias.
- **Lier une personne existante, retirer un membre de la famille ou supprimer la personne** se fait dans l’éditeur de personne, pas dans la barre de la carte.

Cliquez sur une ligne d'union pour ouvrir sa barre d'outils. Une union sans partenaire n'affiche que **Modifier la famille**. **Ajouter à la famille** ouvre un menu : **Enfant** ajoute un enfant lorsque l'union a un partenaire, et **Conjoint** ajoute le conjoint manquant lorsque la famille monoparentale a déjà un enfant. **Modifier la famille** ouvre l'onglet de l'éditeur de famille.

Un nouvel arbre (vide) affiche une carte vide : cliquez dessus, saisissez le nom,
confirmez avec la coche, et la première personne apparaît sur le canevas. Ensuite,
faites grandir l'arbre à partir des cartes elles-mêmes.

## Familles

Dans l'éditeur complet de la personne, ajoutez des parents, un partenaire ou des
enfants. Saisissez un nom pour choisir une personne existante ; des puces montrent
les membres de chaque famille. Retirer une personne d'une famille ou supprimer une
famille se fait en un clic.

## Sources et notes

- **Citations de sources** : attachez une source à une personne (avec un titre et un auteur) ou réutilisez une source existante. Chaque attachement est une citation avec sa propre page, sa qualité et son texte ; modifiez-la ou supprimez-la de la liste.
- **Notes** : notes de recherche libres attachées à une personne. Chaque note appartient à un seul enregistrement : ajoutez-la, modifiez-la ou supprimez-la dans la section Notes de cet enregistrement. Une note partagée d'un fichier GEDCOM importé est copiée pour chaque enregistrement qui la référence.

## Adresses

Chaque fait et dépôt possède une adresse privée. L’adresse d’une personne est un fait de résidence et peut donc porter une date et des sources comme tout autre fait. Modifiez-la dans la section Adresse de la fiche ; les notes, sources, médias et tâches liés à l’adresse y restent. Il n’y a plus de liste ni d’onglet Adresses séparé.

## Tâches

Les tâches ont une date de création et une date de rappel. Fermer une tâche ne change que son statut ; aucune date d'achèvement distincte n'est enregistrée. La plupart des éditeurs ont une section **Tâches** : ajoutez-y une tâche et elle est automatiquement liée à cet enregistrement. L'éditeur de tâche fait exception : la fiche d'une tâche conserve Notes et Médias, et un lien multimédia n'est pas une cible de tâches. Les faits portent leur propre section Tâches dans leur panneau de pièces jointes. Une citation ne contient que des Notes ; joignez donc les tâches liées aux preuves à sa source. **Lié à** relie une tâche à un ou plusieurs enregistrements de l'arbre — une personne, une famille, un événement, une source, un média, un lieu, un dépôt, une adresse ou une œuvre, mais pas une autre tâche, une citation ou un lien multimédia ; laissez-le vide pour une tâche indépendante. Une tâche est partagée : la modifier n'importe où met à jour le même enregistrement, et supprimer un enregistrement lié laisse la tâche en place. Utilisez **Joindre une tâche existante** pour réutiliser une tâche partagée au lieu d'en créer une nouvelle.

Les œuvres, adresses et liens partenaire/enfant d'une famille ont les mêmes sections Notes, Sources et Tâches que les onglets de l'entité principale. Les contacts appartiennent à la personne, au fait ou au dépôt qu'ils décrivent, pas à une adresse. Les tâches conservent Notes et Médias, mais n'ont ni Sources, ni Contacts, ni Tâches. Un lien multimédia n'est pas une cible de pièces jointes.

## Médias

Les photos sont des fichiers ordinaires dans le dossier `media/` à côté du projet. Ajoutez-les depuis une personne, une famille, une source, un lieu, un dépôt, un titre, une tâche ou une adresse ; la section **Lié à** de l’onglet média gère les enregistrements auxquels ce média est rattaché. Chaque fiche média contient exactement un fichier. Cliquez sur un aperçu pour ouvrir l’onglet média, où vous pouvez modifier le titre et la date. Utilisez l’étoile dans la section Média d’une cible pour choisir sa photo principale.

Un enregistrement média peut être lié à plusieurs cibles, ou à aucune. **Détacher de cet enregistrement** supprime un lien et est disponible pour chaque lien, y compris le dernier ; le média reste dans la bibliothèque. **Supprimer le média** supprime l’enregistrement et sa copie de fichier. La suppression d’un enregistrement cible ne supprime que ses liens, de sorte qu’un enregistrement média peut rester sans lien. Un média importé depuis un `OBJE` GEDCOM contenant plusieurs fichiers devient une fiche par fichier ; les formats alternatifs `TRAN` ne sont pas importés.

## Ordre

Les partenaires et enfants d’une famille sont affichés dans un ordre dérivé : les partenaires par sexe, date de naissance, nom et id ; les enfants par date de naissance (baptême en secours), nom et id. Les noms suivent leur ordre canonique. L’ordre n’est pas stocké et ne peut pas être glissé ; il peut changer lorsque les noms, dates ou sexes changent.
