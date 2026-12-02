// Recherche globale ou limitée à un espace, filtrée par les droits de lecture.
import { Router } from 'express';
import { validateSearch } from '../middleware/validation.js';

export function createSearchRoutes({ spaces, permissions, search }) {
  const router = Router();

  router.get('/', validateSearch, (req, res) => {
    const { q, espace } = req.search;
    const readable = permissions.readableSpaces(req.user, spaces.list());
    const scope = espace ? readable.filter((s) => s.slug === espace) : readable;
    const names = new Map(readable.map((s) => [s.slug, s.name]));
    const results = q ? search.search(q, scope.map((s) => s.slug)).map((r) => ({ ...r, spaceName: names.get(r.spaceSlug) })) : [];
    res.render('pages/search', {
      title: q ? `Recherche : ${q}` : 'Recherche',
      q,
      espace,
      spaceOptions: readable.map((s) => ({ slug: s.slug, name: s.name, selected: s.slug === espace })),
      results,
      hasQuery: q !== '',
    });
  });

  return router;
}
