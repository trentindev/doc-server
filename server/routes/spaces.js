// Consultation d'un espace : page d'accueil de l'espace, documents et ressources.
import { Router } from 'express';
import { validateSlug, validateRoute } from '../middleware/validation.js';
import { SVG_HEADERS } from '../middleware/security.js';
import { resourceType } from '../services/document.service.js';

function spaceView(space, extra = {}) {
  return {
    space: { slug: space.slug, name: space.name, description: space.description, classes: space.classes },
    tree: space.tree,
    ...extra,
  };
}

export function createSpaceRoutes({ documents, authorization }) {
  const router = Router();
  const access = [validateSlug, authorization.requireSpaceAccess];

  // L'URL de l'espace se termine par une barre oblique : les liens relatifs de index.md
  // (images, autres documents) se résolvent alors dans l'espace.
  router.get('/:slug', ...access, async (req, res) => {
    const { space } = req;
    if (!req.originalUrl.split('?')[0].endsWith('/')) {
      return res.redirect(301, `/espaces/${space.slug}/`);
    }
    if (space.byRoute.has('index')) {
      const doc = await documents.getDocument(space, 'index');
      return res.render('pages/document', spaceView(space, { title: space.name, doc, isSpaceHome: true }));
    }
    res.render('pages/space', spaceView(space, { title: space.name, documentCount: space.documents.length }));
  });

  router.get('/:slug/*route', ...access, validateRoute, async (req, res) => {
    const { space, documentRoute: route } = req;
    if (resourceType(route)) {
      const resource = await documents.getResource(space, route);
      const headers = { 'Content-Type': resource.type, 'Cache-Control': 'no-cache' };
      if (resource.type === 'image/svg+xml') Object.assign(headers, SVG_HEADERS);
      return res.sendFile(resource.path, { headers, dotfiles: 'deny', acceptRanges: false });
    }
    if (route === 'index') return res.redirect(301, `/espaces/${space.slug}/`);
    const doc = await documents.getDocument(space, route);
    res.render('pages/document', spaceView(space, {
      title: `${doc.title} – ${space.name}`,
      doc,
      currentRoute: route,
      breadcrumb: documents.breadcrumb(space, route),
    }));
  });

  return router;
}
