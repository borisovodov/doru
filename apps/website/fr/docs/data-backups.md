---
source-hash: de86eb2425cb
---

# Données, confidentialité et sauvegardes

## Ce qui reste sur votre machine

Vos données sont un simple fichier — et elles restent les vôtres. Dóru n'a ni
comptes, ni backend cloud, ni télémétrie, ni analyses, ni vérifications de mise
à jour. Rien n'est téléversé nulle part sauf si *vous* configurez un
fournisseur d'IA distant ou ouvrez du contenu depuis le réseau :

- **Fournisseur d'IA.** Les messages et les enregistrements de l'arbre que
  l'assistant récupère via ses outils sont envoyés au fournisseur que vous
  configurez. Les fournisseurs locaux (Dóru AI, Ollama, LM Studio) fonctionnent
  sur votre ordinateur ; Dóru AI télécharge son modèle une fois depuis Hugging
  Face lorsque vous appuyez sur **Télécharger** et fonctionne entièrement hors
  ligne ensuite.
- **Médias distants.** Ajouter un média **Depuis un lien**, ou ouvrir un fichier
  GEDCOM avec des URL de médias `http(s)`, télécharge ces images depuis le
  réseau. Les téléchargements échoués restent des références externes avec une
  image de remplacement.
- **Agents ACP.** Un agent ACP est un programme externe que vous configurez ;
  son activité réseau propre échappe au contrôle de Dóru.
- **Fichiers de projet.** Le fichier `.doru` est une base de données SQLite
  simple et n'est pas chiffré. Les clés API sont stockées dans `secrets.json`
  dans le répertoire de données de l'application avec le mode `0600`, en JSON
  simple plutôt que dans un trousseau chiffré. Protégez le projet et le
  répertoire de données en conséquence.

## Où vivent les données

Un projet se compose du fichier `.doru` et d'un dossier `media/` facultatif à
côté. Le répertoire de données de l'application contient les fichiers globaux
(le tableau des chemins se trouve dans
[Fichiers de configuration](configuration.md)) :

- `settings.json` — remplacements explicites des paramètres.
- `secrets.json` — clés API pour les fournisseurs d'IA (mode `0600`).
- `themes/` — vos fichiers de thème.
- `models/` — le modèle Dóru AI téléchargé.
- `sessions/` — sessions de chat, un dossier nommé par hash par projet
  contenant `index.json` et une transcription `.jsonl` par session.
- `recent.json` — projets récents (et signets de portée de sécurité macOS).
- `session.json` — les fenêtres de projets ouvertes restaurées au lancement.
- `doru.log` et `doru.old.log` — journaux.

Un projet GEDCOM importé vit dans un dossier temporaire jusqu'à ce que vous
l'enregistriez pour la première fois ; il ne peut pas être sauvegardé comme
fichier `.doru` avant cet enregistrement. Un projet renommé ou déplacé obtient un
nouveau chemin, donc ses anciennes sessions de chat ne lui sont plus associées
et doivent être sauvegardées séparément si vous en avez besoin.

## Sauvegarder et restaurer

Pour sauvegarder un projet, arrêtez tout processus susceptible d'y écrire —
fermez-le dans Dóru et arrêtez tout client MCP ou agent ACP qui l'utilise — puis
copiez le fichier `.doru` et le dossier `media/` à côté. C'est tout ce qu'il
faut. Restaurer consiste à recopier le fichier `.doru` et le dossier `media/`
alors que le projet est fermé et qu'aucun autre écrivain n'est en cours.

Parce que le projet est une base de données SQLite avec un journal de
restauration, un plantage peut laisser un journal à côté. Ouvrez le projet une
fois dans Dóru pour que SQLite puisse récupérer un éventuel journal restant,
puis refermez-le avant de copier ou de restaurer. Si le projet ne peut pas être
ouvert, mettez de côté le fichier `.doru` endommagé et tout journal restant
avant de restaurer une sauvegarde.

Avant la version 1.0, le schéma du projet change sans migrations : un fichier
`.doru` écrit par un autre build est refusé plutôt que mis à niveau. Conservez
les sauvegardes liées au build qui les a créées ; il en va de même pour
l'importation GEDCOM, qui mappe les données vers le modèle actuel et peut
abandonner des champs que le modèle ne représente pas.

## Synchroniser entre machines

Dóru n'a pas de moteur de synchronisation intégré — les projets sont de simples
fichiers, et les garder synchronisés est votre affaire : iCloud Drive, Dropbox,
rclone, rsync, une clé USB, ce que vous préférez.

Une mise en garde : le fichier `.doru` est une base de données SQLite, et
synchroniser en direct un projet **ouvert** avec un outil de synchronisation de
fichiers peut copier le fichier dans un état à moitié écrit et le corrompre. La
pratique sûre consiste à fermer le projet (ou l'application) et à arrêter tout
autre processus écrivant avant de synchroniser. Un projet fermé proprement et
dans lequel personne d'autre n'écrit peut être copié sans risque. Après un
plantage, ouvrez le projet une fois dans Dóru pour que SQLite puisse annuler un
éventuel journal restant, puis refermez-le avant de copier. Si le projet
ne peut pas être ouvert, mettez de côté le fichier `.doru` endommagé et tout
journal restant avant de restaurer une sauvegarde.

Le fichier `.doru` est binaire et change à chaque écriture, donc un historique
de contrôle de version contiendra des diffs binaires plutôt que lisibles ;
validez-le lorsque le projet est fermé, et rappelez-vous que les changements de
schéma entre builds peuvent rendre un fichier plus ancien illisible.
