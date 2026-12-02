// Fonctions pures, sans dépendance aux couches.

// Slug ASCII stable : minuscules, accents retirés, séparateurs réduits à un tiret.
export function slugify(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });

export function compareNatural(a, b) {
  return collator.compare(a, b);
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}
