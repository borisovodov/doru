---
source-hash: c733d1f3303d
---

# Démarrage rapide

1. Lancez Dóru et cliquez sur **Créer un nouveau projet…** sur la page de
   démarrage — ou sur **Ouvrir un projet…** pour ouvrir un fichier `.doru`
   existant. La création d'un projet demande un emplacement et un nom et crée
   un fichier `.doru` à cet endroit. Le fichier *est* le projet — son nom est le
   nom du projet :

```
My Family.doru      l'arbre lui-même (SQLite)
media/              photos et scans, créés à la demande (facultatif)
```

2. Un nouvel arbre affiche une carte vide intitulée **Ajouter la première
   personne**. Cliquez dessus, saisissez le prénom et le nom de famille,
   choisissez Féminin ou Masculin si vous le souhaitez (le sexe reste Inconnu
   sinon), et confirmez avec la coche. La personne apparaît sur le canevas.
   Sélectionnez une carte et utilisez **Ajouter un proche** pour ajouter un
   enfant, un conjoint, un parent ou un frère/une sœur ; utilisez **Modifier**
   pour ouvrir l'éditeur complet de la personne pour les noms, événements,
   faits, sources, notes et médias.

3. Il n'y a pas de bouton Enregistrer pour le projet : les modifications sont
   enregistrées au fur et à mesure. Les enregistrements existants
   s'enregistrent lorsqu'un champ perd le focus, et les nouveaux enregistrements
   sont écrits lorsque vous les confirmez. **Enregistrer** (`⌘S`, `Ctrl+S`)
   n'est nécessaire que pour un fichier GEDCOM ouvert depuis le gestionnaire de
   fichiers ou un lien, qui démarre comme un projet pas encore enregistré.

Chaque projet s'ouvre dans sa **propre fenêtre** ; les personnes, familles,
faits, sources, lieux, dépôts, tâches, médias et paramètres s'ouvrent en onglets
à l'intérieur. **Nouvelle fenêtre** (`⌘⇧N`, `Ctrl+Shift+N` sous Linux et
Windows) ouvre une autre page de démarrage sans fermer le projet actuel. Les
projets récemment utilisés sont listés sur la page de démarrage, et vos fenêtres
de projets ouvertes sont restaurées au prochain lancement.

## Étapes suivantes

- [La fenêtre de l'application](interface.md) — la barre de titre, la barre
  d'activité, les barres latérales, les onglets et le panneau Chat avec l'agent.
- [Projets, fenêtres et liens](projects.md) — l'enregistrement, les fenêtres,
  les associations de fichiers et les liens `doru://`.
- [Canevas de l'arbre généalogique](tree.md) — le canevas, les cartes et l'ajout
  de proches.
- [Paramètres](settings.md) — fournisseurs d'IA, thèmes, diagnostics et à propos.
- [IA et agents](ai-providers.md) — configurez Dóru AI ou un autre fournisseur,
  puis laissez le [chat IA](ai-chat.md) lire et modifier votre arbre.
