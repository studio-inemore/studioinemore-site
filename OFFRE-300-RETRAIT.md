# Retrait de l’offre « site à 300 € » — à exécuter le 1er janvier 2027

L’offre de fin d’année à **300 € HT** (création ou refonte d’un site vitrine de 3 à 5 pages, 16 jours, 10 sites maximum, domaine offert la 1re année) est valable **jusqu’au 31 décembre 2026 inclus**.

Le retrait est préparé mais **ne doit pas être déployé avant le 1er janvier 2027**.

## 1. Article dédié

Fichier : `articles/site-internet-300-euros-guerande/index.html`

- Supprimer le dossier `articles/site-internet-300-euros-guerande/` (le commentaire `<!-- OFFRE-300: ... -->` en tête de contenu sert de repère).
- Ajouter une redirection 301 dans `_redirects` (et `.htaccess`) :

  ```
  /articles/site-internet-300-euros-guerande /articles 301
  /articles/site-internet-300-euros-guerande/ /articles 301
  /articles/site-internet-300-euros-guerande/index.html /articles 301
  /articles/site-internet-300-euros-guerande.html /articles 301
  ```

  Puis retirer la ligne existante qui redirige `.html` vers la version sans `.html` (`_redirects` ligne 19 environ).
- Retirer l’URL de `sitemap.xml`.

## 2. Cartes et liens internes

- `index.html` : supprimer la carte `<li data-reveal="project"><a href="articles/site-internet-300-euros-guerande" class="article-card">…</a></li>`.
- `articles/index.html` : supprimer `<li class="articles-feed__item" data-article-item …>` pointant vers `../articles/site-internet-300-euros-guerande`.
- Vérifier qu’aucun autre lien interne ne subsiste :

  ```powershell
  Get-ChildItem -Recurse -Include *.html,*.xml,*.md | Select-String "site-internet-300-euros-guerande"
  ```

## 3. Vérifications après retrait

- `sitemap.xml` ne contient plus l’URL.
- Aucune page réelle ne mentionne « 300 € » comme tarif en cours.
- Les redirections `/articles/site-internet-300-euros-guerande` renvoient bien une 301 vers `/articles`.
- Les tarifs habituels restent affichés : landing page Essentiel **2 490 € HT**, site multi-pages Essentiel **4 390 € HT**, e-commerce Shopify **4 490 € HT**.
- Les autres pages (accueil, services, La Baule, articles prix) ne font pas référence à l’offre 300 €.
