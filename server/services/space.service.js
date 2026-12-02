// Catalogue des espaces : identité lue dans space.json, documents lus dans le dossier de l'espace.
// L'état administratif (statut, visibilité) viendra de la base de données ; dans le MVP de
// démonstration, il est fixé par permission.service (D24).
import path from 'node:path';
import { compareNatural } from '../utils/text.js';

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const DOCUMENT_EXTENSION = /\.(md|markdown)$/i;

function validateManifest(manifest) {
  const errors = [];
  const isText = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
  if (!manifest || typeof manifest !== 'object') return ['space.json doit contenir un objet'];
  if (!ID_PATTERN.test(manifest.id ?? '')) errors.push('id invalide');
  if (!ID_PATTERN.test(manifest.slug ?? '')) errors.push('slug invalide');
  if (!isText(manifest.name, 120)) errors.push('name invalide');
  if (manifest.description !== undefined && typeof manifest.description !== 'string') errors.push('description invalide');
  if (manifest.classes !== undefined
    && !(Array.isArray(manifest.classes) && manifest.classes.every((c) => isText(c, 40)))) errors.push('classes invalide');
  return errors;
}

function documentTitle(meta, file) {
  return meta.title || meta.firstHeading || path.posix.basename(file).replace(DOCUMENT_EXTENSION, '');
}

// Arborescence de navigation : dossiers d'abord, puis documents, en ordre naturel.
function buildTree(documents) {
  const root = { folders: new Map(), documents: [] };
  for (const doc of documents) {
    const parts = doc.route.split('/');
    let node = root;
    for (const folder of parts.slice(0, -1)) {
      if (!node.folders.has(folder)) node.folders.set(folder, { folders: new Map(), documents: [] });
      node = node.folders.get(folder);
    }
    node.documents.push({ route: doc.route, title: doc.title });
  }
  const toList = (node, prefix) => [
    ...[...node.folders.entries()]
      .sort(([a], [b]) => compareNatural(a, b))
      .map(([name, child]) => ({ type: 'folder', name, children: toList(child, `${prefix}${name}/`) })),
    ...node.documents
      .sort((a, b) => compareNatural(a.route, b.route))
      .map((d) => ({ type: 'document', route: d.route, title: d.title })),
  ];
  return toList(root, '');
}

export function createSpaceService({ filesystem, markdown, config, logger }) {
  let catalog = { spaces: [], bySlug: new Map() };

  async function loadDocuments(spaceDir) {
    const documents = [];
    for (const file of await filesystem.walk(spaceDir)) {
      if (!DOCUMENT_EXTENSION.test(file)) continue;
      try {
        const resolved = await filesystem.resolveInSpace(spaceDir, file);
        if (!resolved) continue;
        const source = await filesystem.readText(resolved.path, config.maxDocumentBytes);
        const meta = markdown.extract(source);
        documents.push({
          file,
          route: file.replace(DOCUMENT_EXTENSION, ''),
          title: documentTitle(meta, file),
          description: meta.description,
          tags: meta.tags,
          text: meta.text,
        });
      } catch (error) {
        logger.warn('Document ignoré', { file, reason: error.message });
      }
    }
    return documents.sort((a, b) => compareNatural(a.route, b.route));
  }

  async function loadSpace({ name, dir }) {
    let manifest;
    try {
      manifest = await filesystem.readManifest(dir);
    } catch (error) {
      logger.warn('space.json illisible, espace ignoré', { folder: name, reason: error.message });
      return null;
    }
    if (!manifest) return null;
    const errors = validateManifest(manifest);
    if (errors.length > 0) {
      logger.warn('space.json invalide, espace ignoré', { folder: name, errors });
      return null;
    }
    const documents = await loadDocuments(dir);
    const tree = buildTree(documents.filter((d) => d.route !== 'index'));
    return {
      id: manifest.id,
      slug: manifest.slug,
      name: manifest.name.trim(),
      description: (manifest.description || '').trim(),
      classes: [...new Set(manifest.classes || [])].sort(compareNatural),
      dir,
      documents,
      byRoute: new Map(documents.map((d) => [d.route, d])),
      tree,
    };
  }

  // Reconstruit le catalogue complet puis le remplace d'un seul coup.
  async function refresh() {
    const spaces = [];
    const ids = new Set();
    const bySlug = new Map();
    for (const folder of await filesystem.listSpaceDirectories()) {
      const space = await loadSpace(folder);
      if (!space) continue;
      if (ids.has(space.id) || bySlug.has(space.slug)) {
        logger.warn('Identifiant ou slug déjà utilisé, espace ignoré', { folder: folder.name, id: space.id, slug: space.slug });
        continue;
      }
      ids.add(space.id);
      bySlug.set(space.slug, space);
      spaces.push(space);
    }
    spaces.sort((a, b) => compareNatural(a.name, b.name));
    catalog = { spaces, bySlug };
    logger.info('Catalogue actualisé', { spaces: spaces.length, documents: spaces.reduce((n, s) => n + s.documents.length, 0) });
    return catalog;
  }

  return {
    refresh,
    list: () => catalog.spaces,
    getBySlug: (slug) => catalog.bySlug.get(slug) || null,
  };
}
