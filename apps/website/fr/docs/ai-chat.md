---
source-hash: 936ca61bd37b
---

# Chat IA

Le chat IA intégré à l'application, **Chat avec l'agent**, permet à un assistant
de lire et modifier votre arbre via des outils intégrés. Il fonctionne avec
n'importe quel fournisseur d'IA configuré ; voir
[Fournisseurs et modèles d'IA](ai-providers.md).

## Ouvrir le panneau de chat

Le panneau **Chat avec l'agent** se trouve sur le côté droit de la fenêtre.
Affichez-le ou masquez-le avec le bouton de la barre de titre,
**Affichage → Afficher/masquer le chat avec l'agent IA**, ou `⌘⌥B`
(`Ctrl+Alt+B` sous Linux et Windows). Faites glisser son séparateur gauche pour
le redimensionner. Le panneau est au niveau de la fenêtre : il reste le même
lorsque vous changez d'onglet. Il est ouvert par défaut et son état ouvert n'est
pas mémorisé entre les lancements.

Si aucun fournisseur d'IA n'est encore configuré et que Dóru AI est sélectionné, le panneau propose **Télécharger Dóru AI** pour le modèle local, avec **Ouvrir les paramètres** en dessous. Pendant le téléchargement, la progression et l'annulation s'affichent à sa place ; une fois annulé, les deux choix réapparaissent. Une fois le modèle installé, le chat s'ouvre. Si un autre fournisseur est sélectionné mais n'est pas configuré, le panneau affiche uniquement **Ouvrir les paramètres**.

## Sessions de discussion

L'en-tête du panneau gère les conversations enregistrées par projet :

- Le sélecteur **Session de discussion** liste les sessions enregistrées ;
  **Nouvelle discussion** en crée une, et **Supprimer la discussion** supprime
  la session active immédiatement, sans confirmation. Ces contrôles sont
  désactivés pendant qu'une réponse est en cours.
- Une nouvelle session s'appelle **Discussion sans titre**. Après le premier
  message, elle prend comme titre le premier message de l'utilisateur, tronqué à
  60 caractères au maximum. Il n'y a pas d'action de renommage.
- Les sessions sont stockées dans le répertoire de données de l'application, pas
  dans le fichier `.doru` ; voir [Fichiers de configuration](configuration.md).
  Une importation GEDCOM qui n'a pas encore été enregistrée utilise une clé de
  projet temporaire, de sorte que ses sessions restent séparées après
  l'enregistrement.

## Messages et réponses

- Saisissez dans le champ de message et appuyez sur `Enter` pour envoyer ;
  `Shift+Enter` insère un saut de ligne.
- Pendant qu'une réponse est diffusée, le bouton **Envoyer** devient **Arrêter**
  et un indicateur de réflexion apparaît. **Arrêter** annule l'exécution,
  retire l'échange en cours et remet votre texte dans le champ de saisie pour le
  modifier. Un échange annulé n'est pas enregistré. Les modifications d'outils
  qui ont déjà été exécutées restent appliquées : avec Dóru AI, Ollama, LM Studio
  ou un fournisseur personnalisé compatible OpenAI, elles peuvent être annulées
  dans la fenêtre, tandis que les modifications d'un agent ACP ne peuvent pas
  être annulées depuis la fenêtre.
- Les réponses affichent le Markdown (titres, listes, tableaux, listes de
  tâches, blocs de code). Le HTML brut n'est pas affiché et les images ne sont
  pas chargées. Les liens s'ouvrent dans votre navigateur et seuls les liens
  `http:`/`https:` sont autorisés.
- L'activité des outils apparaît sous la réponse sous forme d'étapes **Outil :
  nom** avec un résultat raccourci (environ 400 caractères) ou un message
  d'erreur.
- Chaque réponse contenant du texte ou une erreur dispose d'un bouton **Copier
  la réponse** qui copie son Markdown brut dans le presse-papiers.
- Une seule réponse s'exécute à la fois par fenêtre. Les erreurs sont affichées
  dans la réponse comme une alerte et enregistrées dans la transcription de la
  session.

## Ce que l'agent peut modifier

Le chat et les clients MCP externes partagent un même ensemble d'outils :

- `query_persons`, `get_person` et `get_stats` lisent les personnes et les familles.
- `add_person` et `update_person` ajoutent une personne ou modifient le sexe et
  les noms.
- `add_relative` crée ou lie un enfant, un conjoint, un parent ou un
  frère/une sœur.
- `get_family` et `update_family` lisent une famille et retirent des partenaires
  ou des enfants, ou changent les types de lien des enfants.
- `add_fact`, `update_fact` et `delete_fact` ajoutent, modifient et suppriment
  des faits et des événements sur une personne ou une famille.

Les outils couvrent uniquement les personnes, les noms, les familles, les
faits et les lieux rattachés aux faits. Ils ne peuvent pas modifier les sources, les notes, les citations, les
médias, les adresses, les dépôts ni les tâches. L'agent ne voit pas
automatiquement votre onglet ouvert ni la personne ciblée ; il recherche les
informations avec ses outils. Les arguments des outils sont vérifiés avant leur
exécution, mais il n'y a aucune invite de confirmation ou d'autorisation — les
modifications s'appliquent immédiatement.

## Annulation et historique

Les modifications faites par le chat intégré avec Dóru AI, Ollama, LM Studio ou
un fournisseur personnalisé compatible OpenAI s'exécutent dans l'historique
propre à la fenêtre et peuvent être annulées avec **Annuler**. Les modifications
faites via un **agent ACP** s'exécutent dans un processus auxiliaire séparé et
ne peuvent pas être annulées depuis la fenêtre ; voir
[Serveur MCP et agents externes](mcp.md). L'historique d'annulation est en
mémoire et est perdu lorsque le projet se ferme ou que l'application redémarre.
La transcription du chat est le seul enregistrement de ce que l'agent a fait —
il n'y a pas de journal d'audit séparé.

## Exemples de prompts

- *« Trouve toutes les personnes nées avant 1850. »*
- *« Ajoute à Ivan Petrov un enfant nommé Alexeï, né vers 1923. »*
- *« Supprime l'alias supplémentaire Anya d'Anna Kovaleva. »*
- *« Marque Piotr Petrov comme enfant adopté dans la famille d'Ivan Petrov. »*
