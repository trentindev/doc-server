// Index de recherche en mémoire (FTS5 dans une base SQLite en mémoire), indépendant de la base
// de données de l'application. Reconstruit intégralement à chaque actualisation du catalogue.
import Database from 'better-sqlite3';
import { escapeHtml } from '../utils/text.js';

const MARK_START = '\u0002';
const MARK_END = '\u0003';
const MAX_TERMS = 10;
const MAX_RESULTS = 50;

// Requête FTS5 construite à partir de mots isolés : aucune syntaxe FTS5 de l'utilisateur n'est interprétée.
export function buildMatchQuery(input) {
  const terms = String(input)
    .normalize('NFC')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .slice(0, MAX_TERMS);
  return terms.map((term) => `"${term}"*`).join(' ');
}

function highlightSnippet(raw) {
  return escapeHtml(raw)
    .replaceAll(MARK_START, '<mark>')
    .replaceAll(MARK_END, '</mark>');
}

export function createSearchService() {
  const db = new Database(':memory:');
  db.exec(`CREATE VIRTUAL TABLE documents USING fts5(
    space_slug UNINDEXED, route UNINDEXED, title, description, tags, body,
    tokenize = 'unicode61 remove_diacritics 2'
  )`);
  const insert = db.prepare('INSERT INTO documents (space_slug, route, title, description, tags, body) VALUES (?, ?, ?, ?, ?, ?)');

  const rebuild = db.transaction((spaces) => {
    db.exec('DELETE FROM documents');
    for (const space of spaces) {
      for (const doc of space.documents) {
        insert.run(space.slug, doc.route, doc.title, doc.description || '', doc.tags.join(' '), doc.text);
      }
    }
  });

  function search(input, spaceSlugs) {
    const match = buildMatchQuery(input);
    if (!match || spaceSlugs.length === 0) return [];
    const placeholders = spaceSlugs.map(() => '?').join(', ');
    const rows = db.prepare(`
      SELECT space_slug AS spaceSlug, route, title,
             snippet(documents, 5, '${MARK_START}', '${MARK_END}', '…', 16) AS snippet
      FROM documents
      WHERE documents MATCH ? AND space_slug IN (${placeholders})
      ORDER BY bm25(documents, 0, 0, 10, 5, 5, 1)
      LIMIT ${MAX_RESULTS}
    `).all(match, ...spaceSlugs);
    return rows.map((row) => ({ ...row, snippet: highlightSnippet(row.snippet) }));
  }

  return { rebuild, search, close: () => db.close() };
}
