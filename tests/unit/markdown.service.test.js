import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMarkdownService } from '../../server/services/markdown.service.js';

const markdown = createMarkdownService();

test('supprime les scripts, les gestionnaires d\'événements et le SVG intégré', () => {
  const { html } = markdown.render([
    '<script>alert(1)</script>',
    '<img src="images/a.png" onerror="alert(2)">',
    '<svg><script>alert(3)</script><circle r="4"/></svg>',
    '<a href="javascript:alert(4)">lien</a>',
    '<iframe src="https://example.org"></iframe>',
    '<p style="color:red" onclick="alert(5)">texte</p>',
  ].join('\n\n'));
  assert.doesNotMatch(html, /<script|onerror|onclick|<svg|<circle|javascript:|<iframe|style=/i);
});

test('n\'affiche que les images stockées dans l\'espace', () => {
  const { html } = markdown.render('![locale](images/a.png)\n\n![externe](https://example.org/b.png)\n\n![données](data:image/png;base64,AAAA)');
  assert.match(html, /<img src="images\/a.png"/);
  assert.match(html, /Image externe non affichée : externe/);
  assert.match(html, /Image externe non affichée : données/);
  assert.doesNotMatch(html, /example\.org\/b\.png|data:image/);
});

test('retire l\'extension .md des liens relatifs et protège les liens externes', () => {
  const { html } = markdown.render('[doc](chapitre-2.md#partie) [ext](https://example.org)');
  assert.match(html, /href="chapitre-2#partie"/);
  assert.match(html, /href="https:\/\/example.org" rel="noopener noreferrer"/);
});

test('lit les métadonnées YAML et le premier titre', () => {
  const meta = markdown.extract('---\ntitle: Titre YAML\ntags:\n  - linux\n---\n\n# Titre du document\n\nCorps.');
  assert.equal(meta.title, 'Titre YAML');
  assert.deepEqual(meta.tags, ['linux']);
  assert.equal(meta.firstHeading, 'Titre du document');
});

test('une ligne de tirets en tête n\'est pas prise pour des métadonnées', () => {
  const meta = markdown.extract('-------\n\n# Titre\n\n-------\n');
  assert.equal(meta.title, null);
  assert.equal(meta.firstHeading, 'Titre');
});
