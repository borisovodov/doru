---
source-hash: 58829220a2c5
---

# Fichiers de configuration

## Répertoire de données

Dóru stocke ses fichiers globaux dans le répertoire de données de l'application :

| Plateforme | Chemin |
| --- | --- |
| macOS | `~/Library/Application Support/Doru` |
| Linux | `~/.config/Doru` |
| Windows | `%APPDATA%\Doru` |
| Linux (Flatpak) | `~/.var/app/org.doru.doru/config/Doru` |

Définissez `DORU_USER_DATA` pour utiliser un autre répertoire de données. C'est utile pour les profils isolés et les tests.

Le répertoire contient `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json` et les journaux. Voir
[Données, confidentialité et sauvegardes](data-backups.md) pour ce que contient
chaque élément et ce qu'il faut copier.

## settings.json

`settings.json` est créé au premier lancement avec seulement une référence
`$schema`. Les valeurs par défaut vivent dans l'application ; le fichier
n'enregistre que les remplacements explicites, de sorte que les nouvelles
valeurs par défaut arrivent avec les mises à jour de l'application. Les
modifications faites dans Paramètres sont écrites ici, et les modifications
faites à la main sont prises en compte à chaud pendant que l'application tourne.

Le fichier est du JSONC — les commentaires et virgules finales sont autorisés —
et le schéma publié à `https://doru.family/settings.json` fournit
l'autocomplétion dans les éditeurs prenant en charge JSON Schema. Le fichier est
validé strictement : s'il ne s'analyse pas ou contient une clé inconnue, il est
remplacé par le modèle vide et un avertissement est écrit dans le journal.

| Champ | Type | Signification |
| --- | --- | --- |
| `$schema` | string | Référence au schéma publié. |
| `theme` | string | Id du thème (le nom du fichier sans `.json`). Vaut `doru` par défaut. |
| `ai.provider` | string | Id du fournisseur actif : `doru`, `ollama`, `lmstudio`, `custom` ou `acp`. Vaut `doru` par défaut ; les ids inconnus retombent sur `doru`. |
| `ai.providers.<id>.baseUrl` | string | URL de base de l'API pour ce fournisseur. Omettre pour utiliser la valeur par défaut du préréglage ; ignoré pour `acp`. |
| `ai.providers.<id>.model` | string | Nom du modèle pour ce fournisseur. Omettre pour utiliser la valeur par défaut du préréglage ; ignoré pour `acp`. |
| `ai.providers.<id>.reasoning` | string | Niveau de raisonnement : `none`, `minimal`, `low`, `medium`, `high`, `xhigh` ou `max`. Omettre pour la valeur par défaut du fournisseur ; ignoré pour `acp`. |
| `ai.providers.<id>.command` | string | Pour `acp` uniquement : le binaire de l'agent à lancer. |
| `ai.providers.<id>.args` | string[] | Pour `acp` uniquement : les arguments de la commande de l'agent. |

Chaque fournisseur conserve sa propre entrée sous `ai.providers` ; seule
l'entrée du fournisseur actif est utilisée, et les autres sont restaurées lorsque
vous revenez en arrière. N'écrivez pas de chaînes vides pour `baseUrl` ou
`model` — omettez la clé pour retomber sur la valeur par défaut du préréglage ;
une valeur vide explicite est conservée et laisse le fournisseur non configuré.

Exemple :

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

Les clés API sont stockées séparément dans `secrets.json` dans le répertoire de
données avec le mode `0600` :

```json
{ "apiKeys": { "custom": "sk-…" } }
```

Le fichier est du JSON simple et n'est ni chiffré ni stocké dans le trousseau du
système d'exploitation. Les clés sont indexées par id de fournisseur, ne sont
jamais écrites dans `settings.json` et ne sont plus jamais affichées par
l'application après enregistrement. Supprimer la dernière clé supprime le
fichier.

## Journaux et environnement

L'application ajoute des diagnostics à `doru.log` dans le répertoire de données.
Le fichier est renouvelé à 5 Mo ; le fichier précédent est conservé sous
`doru.old.log`. La verbosité par défaut est `warn` (les builds de développement
journalisent en `debug`) ; définissez
`DORU_LOG_LEVEL=trace|debug|info|warn|error` pour la remplacer. Les
avertissements de validation de schéma pour les paramètres et les thèmes sont
journalisés ici. **Ouvrir le fichier journal** dans Paramètres crée le fichier à
la demande si rien n'a encore été journalisé.

Au niveau par défaut, les erreurs d'outils externes (par exemple un agent ACP qui ne démarre pas ou ne répond pas) incluent dans le journal des extraits bornés de leur sortie de diagnostic. `DORU_LOG_LEVEL=debug` enregistre en plus le flux stderr complet des agents ACP ligne par ligne. Le serveur MCP s'exécute comme un processus Node distinct : les clients qui le lancent lisent ses diagnostics sur la sortie d'erreur standard, tandis que l'assistant lancé depuis le chat via un agent ACP ajoute aussi ses avertissements et erreurs à `doru.log` (via `DORU_LOG_FILE`). Le journal peut contenir des chemins de fichiers et la sortie d'outils ; relisez-le avant de le partager.
