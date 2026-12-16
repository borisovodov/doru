---
source-hash: 8b74e0c82d63
---

# Paramètres

Ouvrez **Paramètres** avec l'icône d'engrenage en bas de la barre d'activité ou
avec `⌘,` (`Ctrl+,` sous Linux et Windows). Il s'ouvre comme un onglet avec
quatre sections sur une seule page défilante.

## Fournisseur d'IA

Choisissez le **Fournisseur** actif et configurez-le. Les fournisseurs
disponibles sont Dóru AI, Ollama, LM Studio, Personnalisé (compatible OpenAI) et
Agent ACP. La section change selon le fournisseur sélectionné — par exemple,
Dóru AI affiche les contrôles de téléchargement du modèle, les fournisseurs
locaux affichent le point de terminaison, la clé, la liste des modèles, le
raisonnement et le test de connexion, et ACP affiche la commande et les
arguments. Voir [Fournisseurs et modèles d'IA](ai-providers.md) pour le parcours
de configuration de chaque fournisseur.

## Thème

La liste déroulante **Thème** liste les thèmes intégrés et les thèmes
personnels. En choisir un l'applique immédiatement et l'écrit dans
`settings.json` ; l'apparence du système d'exploitation décide entre la palette
sombre et la palette claire. **Ouvrir le dossier des thèmes** ouvre le dossier
où vivent les fichiers de thème personnels. Voir [Thèmes](themes.md).

## Diagnostics

**Ouvrir le fichier journal** ouvre `doru.log` dans le répertoire de données de
l'application (en le créant si rien n'a encore été journalisé). Le journal est
renouvelé à 5 Mo sous `doru.old.log`. Voir
[Fichiers de configuration](configuration.md) pour les niveaux de journal et les
variables d'environnement.

## À propos

Affiche la version de l'application et un bouton **Mentions tierces**, qui ouvre
un onglet avec les licences des paquets open source fournis.

## Autres paramètres

Il n'y a pas de réglage dans l'application pour la langue (l'interface suit le
système d'exploitation), l'apparence sombre/claire (l'apparence du système
décide) ou les mises à jour (les mises à jour viennent de votre gestionnaire de
paquets). Les modifications faites dans Paramètres sont écrites dans
`settings.json` ; le fichier peut aussi être modifié à la main et est pris en
compte à chaud. Voir [Fichiers de configuration](configuration.md) pour la
référence complète.
