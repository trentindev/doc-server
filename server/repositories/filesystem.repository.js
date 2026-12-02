// Seul module qui lit le dossier des cours (D20). Il ne l'écrit jamais.
// Toute lecture passe par resolveInSpace, qui confine le chemin dans l'espace.
import fs from 'node:fs/promises';
import { watch as fsWatch } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const MAX_MANIFEST_BYTES = 64 * 1024;

function isHidden(name) {
  return name.startsWith('.');
}

// Un segment valide : non vide, pas "." ni "..", pas caché, sans caractère de contrôle ni barre oblique inverse.
function isSafeSegment(segment) {
  return segment !== ''
    && segment !== '.'
    && segment !== '..'
    && !isHidden(segment)
    && !/[\u0000-\u001f\\]/.test(segment);
}

export function createFilesystemRepository({ docsDir }) {
  const root = path.resolve(docsDir);

  async function realRoot() {
    return fs.realpath(root);
  }

  async function listSpaceDirectories() {
    const base = await realRoot();
    const entries = await fs.readdir(base, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory() && !isHidden(e.name))
      .map((e) => ({ name: e.name, dir: path.join(base, e.name) }));
  }

  async function readManifest(spaceDir) {
    const file = path.join(spaceDir, 'space.json');
    const stat = await fs.lstat(file).catch(() => null);
    if (!stat || !stat.isFile()) return null;
    if (stat.size > MAX_MANIFEST_BYTES) throw new Error('space.json trop volumineux');
    return JSON.parse(await fs.readFile(file, 'utf8'));
  }

  // Parcours récursif : fichiers et dossiers visibles, liens symboliques ignorés.
  async function walk(spaceDir) {
    const files = [];
    async function visit(rel) {
      const entries = await fs.readdir(path.join(spaceDir, rel), { withFileTypes: true });
      for (const entry of entries) {
        if (!isSafeSegment(entry.name)) continue;
        const childRel = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await visit(childRel);
        else if (entry.isFile()) files.push(childRel);
      }
    }
    await visit('');
    return files;
  }

  // Résout un chemin relatif demandé par l'utilisateur dans le dossier d'un espace.
  // Renvoie null si le chemin est invalide, sort de l'espace ou ne désigne pas un fichier.
  async function resolveInSpace(spaceDir, relPath) {
    if (typeof relPath !== 'string' || relPath.length === 0 || relPath.length > 1024) return null;
    const segments = relPath.split('/');
    if (!segments.every(isSafeSegment)) return null;
    const spaceReal = await fs.realpath(spaceDir).catch(() => null);
    if (!spaceReal) return null;
    const candidate = path.join(spaceReal, ...segments);
    const real = await fs.realpath(candidate).catch(() => null);
    if (!real || !real.startsWith(spaceReal + path.sep)) return null;
    const stat = await fs.stat(real).catch(() => null);
    if (!stat || !stat.isFile()) return null;
    return { path: real, size: stat.size, mtimeMs: stat.mtimeMs };
  }

  async function readText(absPath, maxBytes) {
    const stat = await fs.stat(absPath);
    if (stat.size > maxBytes) throw new Error(`Fichier trop volumineux : ${absPath}`);
    return fs.readFile(absPath, 'utf8');
  }

  // Empreinte de l'arborescence (chemins, tailles, dates) pour le rescannage périodique.
  async function signature() {
    const hash = createHash('sha256');
    for (const space of await listSpaceDirectories()) {
      for (const rel of (await walk(space.dir)).sort()) {
        const stat = await fs.stat(path.join(space.dir, rel)).catch(() => null);
        if (stat) hash.update(`${space.name}/${rel}|${stat.size}|${stat.mtimeMs}\n`);
      }
    }
    return hash.digest('hex');
  }

  // Surveillance récursive ; renvoie une fonction d'arrêt, ou null si le système ne la permet pas.
  function watch(onChange) {
    try {
      const watcher = fsWatch(root, { recursive: true, persistent: false }, () => onChange());
      watcher.on('error', () => watcher.close());
      return () => watcher.close();
    } catch {
      return null;
    }
  }

  return { listSpaceDirectories, readManifest, walk, resolveInSpace, readText, signature, watch };
}
