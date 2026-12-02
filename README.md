# doc-server

Serveur de documentation Markdown multi-espaces, destiné aux cours de l'École Supérieure du Numérique des Landes. L'application lit les cours dans un dossier monté en lecture seule et ne les modifie jamais.

Version actuelle : MVP de démonstration en local. Il comprend la consultation publique, la navigation, le rendu Markdown assaini et la recherche plein texte. Il ne comprend pas encore de comptes ni d'administration.

## Prérequis

- Docker et le greffon Docker Compose.
- Un dossier de cours placé à côté du projet, par défaut `../documentation-demo`.

## Démarrage local

```bash
cp .env.example .env
docker compose up --build
```

L'application répond ensuite sur http://localhost:3000.

Sans Docker, avec Node.js 22.23.5 ou plus récent :

```bash
npm install
NODE_ENV=development DOCS_DIR=../documentation-demo DATA_DIR=./data DEV_PUBLISH_ALL_SPACES=true npm start
```

## Organisation d'un espace

Chaque dossier placé à la racine du dossier des cours devient un espace s'il contient un fichier `space.json` :

```json
{
  "id": "administration-linux",
  "name": "Administration Linux",
  "slug": "administration-linux",
  "description": "Introduction à l'administration Linux.",
  "classes": ["B3-DEV"]
}
```

- Les documents sont des fichiers `.md` ou `.markdown`, éventuellement rangés dans des sous-dossiers.
- Un fichier `index.md` à la racine de l'espace sert de page d'accueil à l'espace.
- Les images sont stockées dans l'espace et référencées par un chemin relatif. Les images externes et les images intégrées en base64 ne sont pas affichées.
- Les métadonnées YAML facultatives `title`, `description` et `tags` sont prises en compte.

## Tests

```bash
npm test
```

## Licence

MIT, voir le fichier LICENSE.
