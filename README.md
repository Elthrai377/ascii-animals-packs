# Fonds partagés ASCII Animals

La galerie commune des fonds de nouvel onglet, pour tous les forks de l'extension [ASCII Animals](https://github.com/Elthrai377/Ascii-Animals-extension). Les fonds s'ajoutent tout seuls ici quand quelqu'un clique sur « Share mine » dans son extension.

On ne partage que les animaux, leur décor et leurs animations. Les menus, les réglages et tout ce qui est personnel restent chez chacun.

## Brancher ton extension

**1.** Ouvre Claude Code dans le dossier de ton extension et colle ça :

```
Branche mon fork de l'extension ASCII Animals (nouvel onglet) sur la galerie de fonds
partagés, en suivant https://github.com/Elthrai377/ascii-animals-packs (README, partie
« Pour Claude »).
```

**2.** Recharge l'extension avec ↻ dans `chrome://extensions` (ou `brave://extensions`), puis ouvre un nouvel onglet. Sur Firefox, il faut la version 154 ou plus, et ça se recharge dans `about:debugging`.

**3.** Dans l'extension, ouvre le menu **Shared** :

- Clique sur un fond pour le mettre, et sur **Back to my animals** pour revenir. **Open the gallery** montre les aperçus en grand.
- **Share mine** : publie l'animal affiché. Mets ton pseudo, et la clé du groupe la première fois. Même pseudo et même nom : ça remplace le précédent. Avec un autre nom, ça en ajoute un.

Regarder et installer les fonds des autres ne demande aucune clé.

### La clé du groupe

Demande-la à Rémi en privé. Colle-la seulement dans l'extension : pas à ton Claude, pas sur GitHub, et ne la fais pas tourner. Avec elle, on peut effacer toute la galerie.

## Pour Claude

1. Demande le dossier de l'extension si tu ne l'as pas. Si c'est un dépôt git, travaille dans une nouvelle branche `galerie` ; sinon, fais d'abord une copie de sauvegarde.
2. Clone `https://github.com/Elthrai377/Ascii-Animals-extension` dans un dossier à part, sans le mélanger à celui de la personne. Le code à brancher est là-bas, pas ici. N'en reprends que ce que `connect.mjs` copie : ni ses animaux, ni ses menus, ni ses widgets.
3. Suis [`tools/packs/CONNECT.md`](https://github.com/Elthrai377/Ascii-Animals-extension/blob/main/tools/packs/CONNECT.md) de ce clone. Si le moteur a été renommé ou réécrit, adapte ce qu'il faut comme le guide l'explique.
4. Ne change ni les animaux, ni les réglages, ni l'apparence de la personne. Garde `packs-host/pack-config.js` tel quel : c'est l'adresse de cette galerie.
5. Vérifie que ses réglages personnels (prénom, favoris, widgets…) ne partent pas avec un fond partagé.
6. Teste ce que tu peux, puis dis ce que tu as modifié, ce que tu n'as pas pu tester et comment recharger l'extension.

Ne partage aucun fond à la place de la personne, et ne lui demande pas la clé du groupe : elle la tape elle-même dans l'extension.

## Ce qu'il y a ici

- `index.json` : la liste affichée dans l'extension.
- `packs/<pseudo>-<animal>/` : un fond, avec son code et son aperçu. Le format est décrit dans [`SPEC.md`](https://github.com/Elthrai377/Ascii-Animals-extension/blob/main/packs-host/SPEC.md).

Ces fichiers sont gérés par l'extension : mieux vaut ne pas les modifier à la main. Un fond effacé par erreur se retrouve dans l'historique du dépôt.
