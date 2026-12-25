---
source-hash: ff90133e8c74
---

# Serveur MCP et agents externes

N'importe quel client MCP — Claude Desktop, OpenCode, Cursor, agents de programmation — peut lire et modifier votre arbre. Dóru fournit un petit serveur MCP headless comme simple entrée Node ; votre client le lance avec l'exécutable Dóru installé en mode Node, sans installation séparée de Node.js, sans fenêtre ni processus Chromium.

## Démarrer le serveur

Indiquez au client l'exécutable installé, l'entrée fournie `mcp.js` et le chemin absolu du projet, et définissez `ELECTRON_RUN_AS_NODE=1` pour que l'exécutable tourne comme Node au lieu de lancer l'application de bureau :

| Plateforme | Exécutable | Entrée MCP |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

Le chemin du projet doit déjà exister, sauf si vous voulez créer un nouveau projet vide à cet emplacement. Utilisez des chemins complets, car `doru` n'est pas forcément dans votre `PATH`. Sur AppImage et Flatpak, ouvrez Dóru une fois après l'installation ou la mise à jour : le démarrage copie l'entrée MCP autonome actuelle dans le répertoire de données utilisateur indiqué dans le tableau.

Le serveur est **headless et sans état** : pas de fenêtre, d'icône dans le Dock, de profil de navigateur ni de session de chat. Il ouvre directement le fichier `.doru`, parle JSON-RPC via stdio et s'arrête quand le client se déconnecte. Il n'entre jamais en conflit avec un profil GUI actif. La sortie standard porte le protocole ; les journaux vont vers la sortie d'erreur. Si un client ne peut pas démarrer le serveur, lancez la commande dans un terminal :

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Configuration du client

Pour les clients au format classique `mcpServers` (Claude Desktop, Cursor, …), utilisez l'exécutable et l'entrée du tableau :

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

Pour OpenCode, ajoutez le serveur sous `mcp.servers` et transmettez la variable via `environment` :

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

Sous Linux et Windows, utilisez l'exécutable et l'entrée appropriés du tableau ci-dessus. Sous Linux Flatpak, lancez `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Seul le transport stdio est pris en charge ; le serveur n'expose ni ressources ni prompts.

## Outils

Le serveur expose les mêmes outils que le chat intégré :

| Outil | Ce qu'il fait |
| --- | --- |
| `query_persons` | Recherche les personnes par nom, sexe, faits et dates, avec pagination ; renvoie des résumés compacts |
| `get_person` | Lit une personne avec ses noms, faits et familles |
| `get_stats` | Renvoie le nombre de personnes et de familles |
| `add_person` | Ajoute une personne autonome avec ses noms et son sexe |
| `update_person` | Change le sexe, modifie ou ajoute des noms, ou supprime des noms |
| `add_relative` | Crée ou lie un enfant, un conjoint, un parent ou un frère/une sœur ; choisit une famille lorsqu'il y en a plusieurs |
| `get_family` | Lit une famille avec ses partenaires, enfants, relations et faits |
| `update_family` | Retire des partenaires ou des enfants, ou change le type de lien d'un enfant |
| `add_fact` | Ajoute un événement de vie ou un attribut à une personne ou une famille ; accepte une date en texte libre |
| `update_fact` | Modifie un fait existant ; les champs omis conservent leurs valeurs |
| `delete_fact` | Supprime un fait de sa personne ou de sa famille |

Les noms des outils restent en anglais quelle que soit la langue de l'interface.
Les arguments des outils sont validés avant exécution ; de nombreux outils
exigent des ids exacts issus d'un résultat précédent de `query_persons`, `get_person`
ou `get_family`. La couverture est limitée aux personnes, noms, familles,
faits et lieux rattachés aux faits : les notes, sources, citations, médias, adresses, dépôts et tâches
ne sont pas modifiables via les outils MCP.

## Concurrence, rechargement en direct et annulation

Un nombre quelconque de clients peut pointer vers le même fichier en même temps,
aux côtés d'une fenêtre Dóru ouverte. SQLite sérialise les écrivains ; une
écriture attend brièvement (jusqu'à 5 secondes) lorsqu'un autre écrivain est
occupé et échoue si le fichier reste occupé plus longtemps. Une fenêtre Dóru
ouverte surveille le fichier de projet et recharge l'arbre lorsqu'un client
externe y écrit.

Chaque processus auxiliaire a son propre historique d'annulation en mémoire, de
sorte que les modifications faites via des clients MCP externes ou des agents
ACP ne sont **pas** restaurées par l'annulation/rétablissement de la fenêtre de
bureau ; elles sont visibles dans la fenêtre ouverte grâce au rechargement en
direct. La transcription du chat n'est pas mise à jour par les clients externes.

## Agents ACP

Un agent ACP configuré dans **Paramètres → Fournisseur d'IA** utilise le même mécanisme : Dóru lance cette entrée Node MCP avec `ELECTRON_RUN_AS_NODE=1` et la transmet à l'agent, qui obtient ainsi tous les outils via MCP. Voir [Fournisseurs d'IA et modèles](ai-providers.md) pour la configuration ACP.
