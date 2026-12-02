// Assemblage des routes : chaque route lit l'entrée validée, appelle un service et choisit la vue.
import { Router } from 'express';
import { compareNatural } from '../utils/text.js';
import { createSpaceRoutes } from './spaces.js';
import { createSearchRoutes } from './search.js';

const NO_CLASS = 'Autres espaces';

function groupByClass(spaces) {
  const groups = new Map();
  for (const space of spaces) {
    for (const name of space.classes.length > 0 ? space.classes : [NO_CLASS]) {
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(space);
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === NO_CLASS) - (b === NO_CLASS) || compareNatural(a, b))
    .map(([name, list]) => ({ name, spaces: list }));
}

export function createRoutes(deps) {
  const { spaces, permissions } = deps;
  const router = Router();

  router.get('/healthz', (req, res) => {
    res.type('text/plain').send('ok');
  });

  router.get('/', (req, res) => {
    const readable = permissions.readableSpaces(req.user, spaces.list());
    res.render('pages/home', { title: 'Accueil', groups: groupByClass(readable), isEmpty: readable.length === 0 });
  });

  router.use('/espaces', createSpaceRoutes(deps));
  router.use('/recherche', createSearchRoutes(deps));
  return router;
}
