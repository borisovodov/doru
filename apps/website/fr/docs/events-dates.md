---
source-hash: fafc70f33317
---

# Événements, faits et dates

Les éditeurs de personne et de famille divisent leurs faits en **Événements**
(des choses qui se sont produites : Naissance, Décès, Mariage, …) et **Faits**
(des attributs : Profession, Résidence, Éducation, …). La même distinction
s'applique dans l'onglet de fait complet.

## Événements et faits

| Enregistrement | Événements | Faits |
| --- | --- | --- |
| Personne | Adoption, Baptême, Bar/Bat Mitzvah, Naissance, Bénédiction, Inhumation, Recensement, Baptême d'enfant, Baptême d'adulte, Confirmation, Crémation, Décès, Émigration, Première communion, Diplôme, Immigration, Naturalisation, Ordination, Homologation du testament, Retraite, Testament | Caste, Description physique, Éducation, Nationalité, Nombre d'enfants, Nombre de mariages, Profession, Biens, Religion, Résidence, Numéro de sécurité sociale, Titre |
| Famille | Annulation de mariage, Recensement, Divorce, Demande de divorce, Fiançailles, Bans de mariage, Contrat de mariage, Autorisation de mariage, Mariage, Convention matrimoniale | Nombre d'enfants, Résidence |

Les menus **Ajouter un événement** et **Ajouter un fait** n'affichent que les
types autorisés pour cet enregistrement. Choisir un type crée la ligne
immédiatement et ouvre un éditeur rapide en ligne avec la date et la description
(événements) ou la valeur (faits). La ligne comporte des badges de pièces
jointes, **Ouvrir dans un onglet** et un bouton de suppression. C'est dans
l'onglet de fait complet que vous définissez un lieu, une adresse, une cause, un
organisme, une affiliation religieuse, des détails d'adoption et des pièces
jointes.

## L'onglet de fait complet

- Le type est affiché comme un libellé et ne peut pas être changé après la
  création.
- **N'a pas eu lieu** nie une affirmation d'événement (par exemple `NO DEAT`).
  Il est proposé pour les types d'événement.
- **Valeur** contient la description ou la valeur de l'attribut.
- **Famille liée** lie un événement Adoption, Naissance ou Baptême d'enfant à une
  famille. Un événement Adoption comporte aussi **Adopté par** (Père, Mère, Les
  deux) et **Phrase d'adoption**.
- **Date** utilise l'éditeur de date décrit ci-dessous.
- **Lieu** affiche le lieu lié et permet de l'ouvrir, de le dissocier, de créer
  un nouveau lieu par nom ou d'associer un lieu existant.
- **Cause**, **Organisme** et **Religion** sont des détails en texte libre.
- **Adresse** est l'adresse privée du fait (voir
  [Lieux, adresses et contacts](places.md)).
- **Notes**, **Citations de sources**, **Médias**, **Contacts** et **Tâches**
  sont les sections de pièces jointes du fait.
- **Supprimer** supprime le fait.

## Dates

Chaque date utilise un seul éditeur : un champ de texte, une liste **Type de
date** et un contrôle de calendrier. La liste des types propose Exacte, Environ,
Avant, Après, Entre, De…à, Estimé et Calculé. Entre et De…à affichent des champs
de début et de fin. Le contrôle de calendrier propose les calendriers Grégorien,
Julien, Républicain et Hébraïque, plus tout calendrier personnalisé importé d'un
fichier GEDCOM ; une date a un seul calendrier pour toute sa valeur, y compris
les deux bornes d'une plage.

- Le champ de texte accepte les dates numériques structurées : une année, une
  année et un mois, l'ordre jour/mois/année régional du système d'exploitation
  ou des dates ISO. Les dates hors du calendrier grégorien utilisent les codes
  de mois du calendrier. Tout le reste est rejeté avec l'indication **Date non
  valide** et la valeur précédente est conservée.
- Une infobulle de calendrier est disponible pour les dates grégoriennes ; elle
  propose une navigation par mois et année, **Aujourd'hui** et **Effacer**. Le
  champ de texte d'une date non grégorienne est vidé en modifiant son texte.
- Les phrases en texte libre, les heures de la journée, les années doubles et
  les dates avant l'ère chrétienne ne sont pas stockées.
- Une date sans valeur et sans type sélectionné n'est pas enregistrée ; effacer
  toutes les parties supprime la date.

## Adresse

Un fait a au plus une adresse privée : un champ **Adresse** multiligne plus
Ville, Région, Code postal et Pays. Effacer tous les champs de l'adresse et
enregistrer supprime l'adresse. Il n'y a pas de liste ni d'onglet d'adresses
séparé ; l'adresse d'une personne est un fait de résidence.
