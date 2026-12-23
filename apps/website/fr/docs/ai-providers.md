---
source-hash: 49dce4f19334
---

# Fournisseurs et modèles d'IA

Le fournisseur d'IA se configure dans **Paramètres → Fournisseur d'IA** (icône
d'engrenage dans la barre d'activité ou `⌘,` / `Ctrl+,`). Dóru prend en charge
cinq fournisseurs : **Dóru AI**, **Ollama**, **LM Studio**, **Personnalisé
(compatible OpenAI)** et **Agent ACP**. Chaque fournisseur conserve sa propre
configuration enregistrée (modèle, URL de base, raisonnement, clé ou commande
ACP), de sorte que changer de fournisseur restaure la configuration précédente.
Une indication apparaît lorsque le fournisseur actif n'est pas encore configuré.

## Dóru AI

**Dóru AI** est le fournisseur par défaut sur une installation neuve. Il
fonctionne entièrement sur votre ordinateur, sans compte ni connexion internet
une fois le modèle téléchargé.

- Le modèle est Qwen3.5-9B (Q4_K_M GGUF, environ 6 Go, Apache-2.0 — voir la
  [carte du modèle](https://huggingface.co/Qwen/Qwen3.5-9B)). Il est stocké dans
  le répertoire de données de l'application sous `models/`.
- Dóru AI nécessite au moins 16 Go de RAM. Sur une machine en dessous, le bouton
  **Télécharger** est désactivé et une indication explique pourquoi.
- Appuyez une fois sur **Télécharger** pour récupérer le modèle. Le
  téléchargement affiche sa progression et peut être annulé ; il reprend là où
  il s'était arrêté lorsque vous le relancez. Le fichier terminé est vérifié par
  rapport à sa taille et à son hash SHA-256 épinglés.
- Lorsque le modèle est installé, la section propose **Supprimer le modèle** ;
  lorsqu'un modèle mis à jour est disponible, elle propose **Mettre à jour**.
- Dóru lance un moteur local fourni qui écoute uniquement sur `127.0.0.1` et
  désactive le mode de réflexion du modèle. Le modèle est rechargé à la première
  utilisation.

## Ollama et LM Studio

Ces fournisseurs communiquent avec un serveur local que vous exécutez
vous-même. Aucune clé API n'est nécessaire.

| Fournisseur | URL de base par défaut |
| --- | --- |
| Ollama | `http://localhost:11434/v1` |
| LM Studio | `http://localhost:1234/v1` |

Ouvrez d'abord le serveur, puis choisissez le fournisseur. La liste des modèles
est récupérée auprès du fournisseur ; appuyez sur **Récupérer les modèles du
fournisseur** si elle n'est pas encore chargée. Choisissez un **Modèle** dans la
liste déroulante. Si un modèle enregistré ne figure plus dans la liste récupérée,
il est remplacé par le premier modèle disponible ; une récupération échouée
conserve le modèle enregistré.

## Personnalisé (compatible OpenAI)

Pour tout point de terminaison compatible OpenAI :

1. Saisissez son **URL de base**.
2. Collez éventuellement une **Clé d'API** et appuyez sur **Enregistrer la clé**.
   Une clé enregistrée est affichée comme **Enregistré sur cet ordinateur** ;
   **Supprimer la clé** la supprime.
3. Appuyez sur **Récupérer les modèles du fournisseur** et choisissez un
   **Modèle**.
4. Lorsqu'un modèle est choisi, définissez **Raisonnement** si le modèle le prend
   en charge et utilisez **Tester la connexion** pour vérifier le point de
   terminaison.

## Agent ACP

Un **Agent ACP** parle l'Agent Client Protocol. Choisissez le fournisseur,
saisissez la **Commande de l'agent** et éventuellement les **Arguments**
(séparés par des espaces ; ils sont découpés aux espaces, donc modifiez
`settings.json` directement si un argument contient lui-même des espaces). Il
n'y a ni modèle, ni URL de base, ni clé API, ni raisonnement, ni test de
connexion pour ACP.

Dóru démarre l'agent avec le dossier du projet comme répertoire de travail et lui
transmet l'arbre via le serveur MCP propre à Dóru. Les demandes d'autorisation
de l'agent sont accordées automatiquement. **Arrêter** tue le processus de
l'agent. Les erreurs telles qu'une commande manquante, un délai d'attente de
poignée de main ou une connexion fermée sont affichées dans le chat ; vérifiez
la commande et les arguments dans Paramètres. Les modifications ACP s'exécutent
dans un processus auxiliaire séparé et ne peuvent pas être annulées depuis la
fenêtre de bureau.

## Modèles, raisonnement et clés

- **Raisonnement** apparaît une fois un modèle choisi. Les options sont Défaut,
  Aucun, Minimal, Faible, Moyen, Élevé, Très élevé et Maximum ; seuls les niveaux
  pris en charge par le modèle sont appliqués, et un niveau enregistré non pris
  en charge retombe sur la valeur par défaut du fournisseur. ACP n'a pas de
  contrôle de raisonnement.
- **Tester la connexion** envoie une requête minuscule au fournisseur et affiche
  **Connecté** ou l'erreur.
- Les clés API n'apparaissent jamais dans `settings.json`. Elles sont stockées
  dans `secrets.json` dans le répertoire de données de l'application avec le
  mode `0600` en JSON simple (ni chiffrées, ni dans le trousseau du système
  d'exploitation), indexées par id de fournisseur. Supprimer la dernière clé
  supprime le fichier. La clé n'est plus jamais affichée après enregistrement.
- Le format de fichier sous-jacent et tous les champs sont documentés dans
  [Fichiers de configuration](configuration.md).
