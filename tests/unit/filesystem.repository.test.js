import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createFilesystemRepository } from '../../server/repositories/filesystem.repository.js';

let root;
let repo;
let spaceDir;

before(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'doc-server-'));
  spaceDir = path.join(root, 'espace');
  await fs.mkdir(path.join(spaceDir, 'images'), { recursive: true });
  await fs.writeFile(path.join(spaceDir, 'cours.md'), '# Cours');
  await fs.writeFile(path.join(spaceDir, '.secret'), 'caché');
  await fs.writeFile(path.join(root, 'hors-espace.md'), 'interdit');
  await fs.symlink(path.join(root, 'hors-espace.md'), path.join(spaceDir, 'lien.md'));
  repo = createFilesystemRepository({ docsDir: root });
});

after(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

test('résout un fichier de l\'espace', async () => {
  const resolved = await repo.resolveInSpace(spaceDir, 'cours.md');
  assert.ok(resolved);
});

test('refuse toute sortie de l\'espace', async () => {
  for (const attempt of ['../hors-espace.md', 'images/../../hors-espace.md', '/etc/passwd', '..\\hors-espace.md', 'lien.md', '.secret', '', 'images', 'cours.md\u0000.png']) {
    assert.equal(await repo.resolveInSpace(spaceDir, attempt), null, attempt);
  }
});

test('le parcours ignore les fichiers cachés et les liens symboliques', async () => {
  const files = await repo.walk(spaceDir);
  assert.deepEqual(files.sort(), ['cours.md']);
});
