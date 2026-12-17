---
source-hash: 66a1214447fe
---

# Familles

Une famille (une union) réunit jusqu'à deux partenaires et leurs enfants. Les
familles grandissent depuis le canevas : **Ajouter un proche** sur une carte
crée un enfant, un conjoint, un parent ou un frère/une sœur dans une famille, et
**Ajouter à la famille** sur une ligne de famille ajoute un enfant ou le
conjoint manquant.

## Ouvrir une famille

La vue **Familles** liste chaque famille avec son libellé, son nombre d'enfants
et la date d'un événement de mariage lorsqu'il existe. Cliquez sur une famille à
cet endroit, ou sur sa ligne sur le canevas et choisissez **Modifier la
famille**, pour ouvrir l'onglet de l'éditeur de famille. Le titre de l'onglet
est le nom des partenaires joint par `&`, ou le nom du premier enfant lorsque la
famille n'a pas de partenaire.

## Partenaires

La section des partenaires est intitulée **Partenaires**, **Mari**, **Épouse**
ou **Mari et femme** selon le sexe des partenaires actuels. Utilisez **Choisir
une personne** et **Ajouter un conjoint** (ou **Ajouter un mari** / **Ajouter
une épouse**) pour ajouter une personne existante ; une famille peut avoir au
plus deux partenaires. Les membres existants ne sont pas proposés à nouveau.
Retirez un partenaire avec le bouton de suppression de sa ligne. Les éditeurs de
famille ne font que lier des personnes existantes — utilisez le canevas pour
créer une nouvelle personne.

## Enfants

La section **Enfants** liste les enfants. Utilisez **Choisir une personne** et
**Ajouter un enfant** pour ajouter une personne existante. Chaque enfant a un
type de lien pour chaque parent — **Naissance**, **Adoption**, **Famille
d’accueil** ou **Enfant du conjoint** — avec des libellés qui suivent le sexe
des parents : père et mère pour un couple de sexes différents ou un parent seul,
ou parent 1 et parent 2 / le nom du parent pour les familles homosexuelles ou de
sexe inconnu. Retirez un enfant avec le bouton de suppression de sa ligne.

## Événements et faits

Chaque famille a ses propres sections **Événements** et **Faits**. Les
événements familiaux incluent Mariage, Divorce, Fiançailles et d'autres
événements similaires ; les faits familiaux incluent Nombre d'enfants et
Résidence. Ils utilisent le même éditeur rapide et le même onglet de fait
complet que les événements et faits d'une personne — voir
[Événements, faits et dates](events-dates.md).

## Sources, notes, médias et tâches

L'éditeur de famille comporte des sections **Citations de sources**, **Notes**,
**Médias** et **Tâches**. Une famille n'a pas de section contacts. **Supprimer la
famille** supprime la famille, ses événements et ses pièces jointes en une seule
étape annulable ; supprimer une famille efface les marqueurs d'adoption et les
liens événement-famille sur les faits survivants et les restaure à l'annulation.

## Ordre

Les partenaires, les enfants et les familles d'une personne sont affichés dans
un ordre dérivé — l'ordre n'est pas stocké, ne peut pas être glissé et peut
changer lorsque les noms, les dates ou les sexes changent :

- Les partenaires se trient par sexe, date de naissance, nom et id.
- Les enfants se trient par date de naissance, puis par baptême ou baptême
  d'enfant en secours, puis par nom et id.
- Les unions d'une personne se trient par le premier événement familial positif
  daté (un événement de mariage daté en premier), puis par instant de création
  et id. Les familles de parents se trient d'abord par type de lien (naissance,
  adoption, famille d’accueil, conjoint), puis par la même règle d'union.
