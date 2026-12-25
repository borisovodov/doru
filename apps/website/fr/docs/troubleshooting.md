---
source-hash: b0a5b0c0cfbd
---

# Dépannage

## Projets et fichiers

- **Un projet `.doru` d'un build plus ancien refuse de s'ouvrir** — avant 1.0,
  le schéma du projet change sans migrations, donc les fichiers écrits par un
  autre build ne sont pas compris. Ouvrez le projet dans le build qui l'a créé,
  ou restaurez une sauvegarde faite avec le build actuel. La raison est affichée
  dans la boîte de dialogue d'erreur et écrite dans le journal.
- **Un projet ne peut pas être ouvert après un plantage** — mettez de côté le
  fichier `.doru` endommagé et tout journal restant (`*.doru-journal`) et
  restaurez une sauvegarde. Ouvrir le projet une fois dans Dóru permet à SQLite
  d'annuler un journal restant inoffensif. Voir
  [Données, confidentialité et sauvegardes](data-backups.md).
- **Un projet récent a disparu** — une entrée récente dont le fichier ne peut
  plus être lu est supprimée silencieusement ; lorsque l'ouverture depuis le
  sélecteur de fichiers échoue, la boîte de dialogue d'erreur est affichée.
  Vérifiez que le fichier existe toujours et est lisible.
- **Un fichier GEDCOM ne s'ouvre pas** — ouvrez-le depuis le gestionnaire de
  fichiers ou avec un lien `doru://open?path=…`. Seuls les fichiers `.doru`,
  `.ged` et `.gdz` sont ouverts directement ; les autres extensions sont
  ignorées.

## Fournisseurs d'IA et chat

- **« Le fournisseur d'IA n'est pas configuré. Ouvrez les paramètres pour le
  configurer. »** — ouvrez Paramètres (icône d'engrenage dans la barre
  d'activité) et choisissez un fournisseur. Pour Dóru AI, appuyez sur
  **Télécharger** ; pour Ollama ou LM Studio, démarrez le serveur local,
  récupérez les modèles et choisissez-en un ; pour un point de terminaison
  personnalisé, saisissez l'URL de base (et la clé si nécessaire) ; pour ACP,
  saisissez la commande de l'agent.
- **Dóru AI ne peut pas être téléchargé** — vérifiez la connexion et l'espace
  disque disponible (le modèle fait environ 6 Go). Le téléchargement reprend là
  où il s'était arrêté. Sur un ordinateur disposant de moins de 16 Go de RAM, le
  bouton Télécharger est désactivé. Si le fichier terminé échoue à sa
  vérification d'intégrité, relancez le téléchargement ; utilisez **Supprimer le
  modèle** pour supprimer une copie défectueuse.
- **« Dóru AI n'est pas encore téléchargé »** — téléchargez le modèle dans
  Paramètres, ou choisissez un autre fournisseur.
- **La connexion à Ollama ou LM Studio échoue** — sélectionnez le préréglage et
  vérifiez que le serveur local tourne à son adresse par défaut
  (`http://localhost:11434/v1` pour Ollama, `http://localhost:1234/v1` pour LM
  Studio). Appuyez sur **Récupérer les modèles du fournisseur** ; aucune clé API
  n'est nécessaire.
- **Le fournisseur rejette la clé API, le modèle ou l'adresse** — vérifiez la
  clé, le nom du modèle et l'URL de base dans Paramètres ; utilisez **Tester la
  connexion** pour vérifier la configuration.
- **Un agent ACP ne démarre pas ou ne répond pas** — vérifiez la **Commande de
  l'agent** et les **Arguments** dans Paramètres. La commande doit être
  exécutable, et la poignée de main doit se terminer dans la minute. Les erreurs
  sont affichées dans le chat et écrites dans le journal.
- **L'agent a modifié quelque chose que je ne voulais pas** — annulez avec `⌘Z`
  / `Ctrl+Z` pour les fournisseurs du chat intégré. Les modifications d'un agent
  ACP ou d'un client MCP externe ne peuvent pas être annulées depuis la
  fenêtre ; voir [Serveur MCP et agents externes](mcp.md).

## Paramètres et thèmes

- **`settings.json` a été réinitialisé** — une erreur de syntaxe ou une clé
  inconnue fait que Dóru remplace le fichier par le modèle vide et journalise un
  avertissement. Recréez vos paramètres ; utilisez le schéma à
  `https://doru.family/settings.json` pour la validation. Voir
  [Fichiers de configuration](configuration.md).
- **Mon thème a disparu ou ne s'applique pas** — vérifiez que le fichier est du
  JSON simple (sans commentaires), correspond au schéma du thème et a l'extension
  `.json`. Les fichiers de thème non valides sont ignorés et journalisés ;
  vérifiez le journal avec **Ouvrir le fichier journal** dans Paramètres. Voir
  [Thèmes](themes.md).

## Médias

- **Ajouter une photo ne fait rien** — Dóru n'accepte que les images JPEG et
  AVIF depuis votre ordinateur, jusqu'à 100 Mo et 100 mégapixels ; les fichiers
  AVIF animés sont rejetés. Les fichiers non pris en charge sont journalisés et
  ignorés.
- **Ajouter un média depuis un lien échoue** — utilisez un lien `http(s)` direct
  vers une image JPEG ou AVIF. Les téléchargements échoués et les contenus non
  pris en charge sont rejetés avec une erreur.
- **Une photo manque dans le dossier du projet** — les fichiers médias vivent
  dans `media/` à côté du fichier `.doru`. Restaurez-les depuis une sauvegarde ;
  un enregistrement média dont le fichier a disparu affiche un espace
  réservé.
- **L'annulation n'a pas restauré un fichier photo supprimé** — l'annulation
  restaure l'enregistrement dans la base de données, mais une copie de fichier
  locale supprimée n'est pas restaurée. Restaurez-la depuis une sauvegarde.

## Journaux et signalement d'un problème

Ouvrez le journal avec **Paramètres → Diagnostics → Ouvrir le fichier journal**. Le journal vit à `doru.log` dans le répertoire de données de l'application, est renouvelé sous `doru.old.log` à 5 Mo et utilise la verbosité `warn` par défaut ; définissez `DORU_LOG_LEVEL=trace|debug|info|warn|error` pour plus de détails.

Lorsqu'un outil externe échoue (par exemple un agent ACP qui ne démarre pas ou ne répond pas), le journal inclut un extrait borné de sa sortie de diagnostic même au niveau par défaut ; `DORU_LOG_LEVEL=debug` enregistre le flux stderr complet. Les diagnostics du serveur MCP vont sur la sortie d'erreur standard pour les clients externes, et l'assistant lancé depuis le chat ajoute aussi ses avertissements et erreurs à `doru.log`. Les journaux peuvent contenir des chemins de fichiers et la sortie d'outils ; relisez-les avant de les partager.

Si le problème persiste, signalez-le avec les étapes de reproduction, la version
de l'application depuis **Paramètres → À propos** et les lignes de journal
pertinentes sur
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
