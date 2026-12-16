---
source-hash: 55ece32671ac
---

# Tâches

Les tâches sont des éléments de travail de recherche. La vue **Tâches** liste
toutes les tâches ; **Ajouter une tâche** ouvre un nouvel onglet de tâche, et
cliquer sur une tâche l'ouvre. Une tâche fermée est affichée barrée et triée
après les tâches ouvertes.

## Champs de tâche

- **Tâche** — le texte, obligatoire.
- **Priorité** — Basse, Moyenne ou Haute.
- **Statut** — Ouverte, En attente, En cours ou Fermée.
- **Rappel** — une valeur date-et-heure facultative avec une infobulle de
  calendrier et un bouton Effacer. Une date et heure non valides sont rejetées.

Une tâche ne stocke pas de date d'achèvement : la fermer change seulement son
statut. L'instant de création est conservé en interne mais n'est pas affiché
dans l'éditeur. Une nouvelle tâche a un bouton **Créer** ; une tâche existante
s'enregistre au fur et à mesure et a un bouton **Supprimer**.

## Enregistrements liés

Le sélecteur **Lié à** lie une tâche à un ou plusieurs enregistrements de ces
types : Personne, Famille, Événement, Source, Média et Lieu. Une tâche ne peut
pas être liée à une autre tâche, une citation, un lien média ou un dépôt.
Laissez **Lié à** vide pour une tâche indépendante.

Une tâche est partagée : la modifier n'importe où change le même enregistrement,
et supprimer un enregistrement lié supprime uniquement son lien — la tâche reste
dans l'arbre. Utilisez **Joindre une tâche existante** dans la section Tâches
d'un enregistrement pour réutiliser une tâche au lieu d'en créer une nouvelle.

## Pièces jointes

Une tâche elle-même n'a que des sections **Notes** et **Médias** : ni sources,
ni contacts, ni tâches. Les médias et les notes attachés à la tâche restent avec
elle lorsqu'elle est partagée entre enregistrements.

## Sections Tâches sur d'autres enregistrements

La plupart des éditeurs d'enregistrement comportent une section **Tâches** :
personne, famille, fait, source, média et lieu. Saisissez dans le champ et
appuyez sur **Ajouter une tâche** pour créer une tâche déjà liée à cet
enregistrement, ou sur **Joindre une tâche existante** pour en lier une. Chaque
ligne peut ouvrir la tâche, supprimer le lien depuis cet enregistrement ou
supprimer la tâche. Un éditeur de tâche conserve son propre sélecteur **Lié à**,
ses **Notes** et ses **Médias**.
