// Lecture d'un document ou d'une ressource dans un espace déjà autorisé (section 3, étape 9).
import { NotFoundError } from '../utils/errors.js';

const RESOURCE_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
};

export function resourceType(route) {
  const match = /\.([a-z0-9]+)$/i.exec(route);
  return match ? RESOURCE_TYPES[match[1].toLowerCase()] || null : null;
}

export function createDocumentService({ filesystem, markdown, config }) {
  async function getDocument(space, route) {
    const entry = space.byRoute.get(route);
    if (!entry) throw new NotFoundError();
    const resolved = await filesystem.resolveInSpace(space.dir, entry.file);
    if (!resolved) throw new NotFoundError();
    const source = await filesystem.readText(resolved.path, config.maxDocumentBytes);
    const { html, headings } = markdown.render(source);
    return { route, title: entry.title, description: entry.description, tags: entry.tags, html, headings };
  }

  async function getResource(space, route) {
    const type = resourceType(route);
    if (!type) throw new NotFoundError();
    const resolved = await filesystem.resolveInSpace(space.dir, route);
    if (!resolved) throw new NotFoundError();
    return { path: resolved.path, type, size: resolved.size, mtimeMs: resolved.mtimeMs };
  }

  // Fil d'Ariane : un maillon par dossier traversé, sans lien (les dossiers n'ont pas de page).
  function breadcrumb(space, route) {
    const parts = route.split('/');
    return parts.slice(0, -1).map((name) => ({ name }));
  }

  return { getDocument, getResource, breadcrumb };
}
