---
source-hash: 6de3c8772b39
---

# Serveur MCP et agents externes

N'importe quel client MCP — Claude Desktop, Cursor, agents de codage — peut lire
et modifier votre arbre. Le même binaire Electron s'exécute comme serveur MCP
sans interface via stdio.

## Démarrer le serveur

Lancez Dóru avec `--mcp-server` suivi du chemin absolu vers le projet :

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Le chemin doit déjà exister, sauf si vous souhaitez créer un nouveau projet vide
à cet emplacement. Utilisez le chemin complet vers le binaire installé, car
`doru` n'est pas nécessairement dans votre `PATH` :

| Plateforme | Commande |
| --- | --- |
| macOS | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage) | `~/Applications/Doru.AppImage --mcp-server /path/family.doru` |
| Linux (Flatpak) | `flatpak run org.doru.doru --mcp-server /path/family.doru` |
| Windows (Scoop) | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

Le serveur est **sans interface et sans état** : pas de fenêtre, pas d'icône de
Dock, pas de sessions de discussion. Il ouvre directement le fichier `.doru`,
parle JSON-RPC via stdio et se termine lorsque le client se déconnecte. Il
utilise un profil de données temporaire qui est supprimé à la sortie propre
(sauf si `DORU_USER_DATA` est défini), de sorte qu'il n'entre jamais en conflit
avec un profil graphique en cours. La sortie standard transporte le protocole ;
les journaux vont sur la sortie d'erreur standard. Si un client ne parvient pas
à démarrer le serveur, exécutez la commande dans un terminal pour voir l'erreur.

## Configuration du client

Pointez votre client MCP vers le binaire et le chemin du projet :

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Sous Linux et Windows, utilisez la commande appropriée du tableau ci-dessus
pour `"command"`. Seul le transport stdio est pris en charge ; le serveur
n'expose ni ressources ni prompts.

## Outils

Le serveur expose les mêmes outils que le chat intégré :

| Outil | Ce qu'il fait |
| --- | --- |
| `tree_query` | Recherche les personnes par nom, sexe, faits et dates, avec pagination ; renvoie des résumés compacts |
| `tree_get` | Lit une personne avec ses noms, faits et familles |
| `tree_stats` | Renvoie le nombre de personnes et de familles |
| `person_add` | Ajoute une personne autonome avec ses noms et son sexe |
| `person_update` | Change le sexe, modifie ou ajoute des noms, ou supprime des noms |
| `tree_add_relative` | Crée ou lie un enfant, un conjoint, un parent ou un frère/une sœur ; choisit une famille lorsqu'il y en a plusieurs |
| `family_get` | Lit une famille avec ses partenaires, enfants, relations et faits |
| `family_update` | Retire des partenaires ou des enfants, ou change le type de lien d'un enfant |
| `fact_add` | Ajoute un événement de vie ou un attribut à une personne ou une famille ; accepte une date en texte libre |
| `fact_update` | Modifie un fait existant ; les champs omis conservent leurs valeurs |
| `fact_delete` | Supprime un fait de sa personne ou de sa famille |

Les noms des outils restent en anglais quelle que soit la langue de l'interface.
Les arguments des outils sont validés avant exécution ; de nombreux outils
exigent des ids exacts issus d'un résultat précédent de `tree_query`, `tree_get`
ou `family_get`. La couverture est limitée aux personnes, noms, familles et
faits : les notes, sources, citations, médias, lieux, adresses, dépôts et tâches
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

Un agent ACP configuré dans **Paramètres → Fournisseur d'IA** utilise le même
mécanisme : Dóru lance cet assistant `--mcp-server` et le transmet à l'agent,
de sorte que l'agent obtient l'ensemble complet des outils via MCP. Voir
[Fournisseurs et modèles d'IA](ai-providers.md) pour la configuration ACP.
