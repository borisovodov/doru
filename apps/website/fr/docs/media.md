---
source-hash: b3c8ed481af5
---

# Médias

Un enregistrement média est un fichier image (ou un lien d'image externe), son
titre et sa date historique, et les enregistrements auxquels il est lié. La vue
**Médias** liste toute la bibliothèque ; cliquez sur un enregistrement média pour
ouvrir son onglet.

## Ajouter des médias

**Ajouter des médias** ouvre un menu avec deux choix :

- **Depuis l’ordinateur…** ouvre un sélecteur de fichiers multiple pour les
  images JPEG et AVIF. Les images JPEG sont converties en AVIF ; les fichiers
  AVIF sont conservés tels quels. Chaque fichier est stocké sous `media/` à côté
  du fichier `.doru`. Les fichiers sont nommés d'après leur contenu, de sorte
  qu'ajouter deux fois la même image partage un seul fichier. Les fichiers non
  pris en charge sont ignorés, et l'application rejette les fichiers de plus de
  100 Mo, les images de plus de 100 mégapixels et les fichiers AVIF animés.
- **Depuis un lien** demande un lien `http(s)` direct vers une image JPEG ou
  AVIF. Dóru télécharge l'image et la stocke comme copie AVIF locale ; le lien
  source n'est pas conservé sur l'enregistrement. Si le lien échoue au
  téléchargement ou n'est pas une image prise en charge, une erreur est affichée
  et rien n'est ajouté.

Les médias peuvent aussi être ajoutés directement depuis la section **Médias**
d'un enregistrement avec son contrôle **Ajouter des médias**.

## Enregistrements média

L'onglet média affiche l'aperçu, les champs **Titre** et **Date**, et le
sélecteur **Lié à**. Un enregistrement média peut être lié à une ou plusieurs
personnes, familles, événements, sources, lieux ou tâches. **Notes**,
**Citations de sources** et **Tâches** attachent des enregistrements au média
lui-même. Un média n'a pas de section contacts.

**Supprimer le média** demande confirmation et supprime l'enregistrement et,
lorsqu'aucun autre enregistrement ne le référence, sa copie locale du fichier.
La suppression de la copie du fichier ne peut pas être annulée, même si
l'annulation restaure l'enregistrement dans la base de données. Une référence
média externe sans fichier local (par exemple un téléchargement distant échoué
depuis un fichier GEDCOM importé) affiche une image de remplacement.

## Photo principale et liens

Dans la section **Médias** d'un enregistrement, des vignettes affichent les
images liées :

- L'étoile **Définir comme photo principale** choisit la photo principale de
  l'enregistrement, qui est ensuite affichée sur la carte ou l'en-tête. La
  première image locale liée visible est utilisée lorsqu'aucun lien principal
  n'est défini.
- **Ouvrir le média** ouvre l'onglet du média.
- **Détacher de cet enregistrement** supprime uniquement ce lien, y compris le
  dernier ; l'enregistrement média reste dans la bibliothèque.
- **Supprimer le média** supprime l'enregistrement média et sa copie de fichier
  non référencée.
- **Joindre un média existant** lie un enregistrement média existant à cet
  enregistrement.

Supprimer un enregistrement cible supprime uniquement ses liens, de sorte qu'un
média peut rester sans lien et est toujours listé dans la vue Médias. Dans un
fichier GEDCOM importé, un enregistrement `OBJE` avec plusieurs fichiers devient
une carte média par fichier ; les formats alternatifs `TRAN` ne sont pas
importés.
