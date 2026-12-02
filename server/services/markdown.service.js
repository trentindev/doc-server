// Conversion du Markdown en HTML assaini (section 4 du cahier des charges).
// Aucun JavaScript provenant des documents n'est conservé ; le SVG intégré est supprimé (D1).
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';
import hljs from 'highlight.js';
import sanitizeHtml from 'sanitize-html';
import YAML from 'yaml';
import { slugify, escapeHtml } from '../utils/text.js';

const FRONT_MATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const MARKDOWN_LINK = /^([^?#]*)\.(md|markdown)(#.*)?$/i;

function isRelativeUrl(url) {
  return typeof url === 'string' && url !== '' && !HAS_SCHEME.test(url) && !url.startsWith('/') && !url.startsWith('\\');
}

function highlight(code, lang) {
  const language = lang && hljs.getLanguage(lang) ? lang : null;
  if (!language) return '';
  const html = hljs.highlight(code, { language, ignoreIllegals: true }).value;
  return `<pre><code class="hljs language-${escapeHtml(language)}">${html}</code></pre>`;
}

function createParser() {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false, highlight });
  md.use(anchor, { slugify, level: [1, 2, 3, 4, 5, 6], tabIndex: false });

  // Liens relatifs vers un autre document : l'extension .md disparaît de l'URL.
  const defaultLinkOpen = md.renderer.rules.link_open
    || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet('href') || '';
    if (isRelativeUrl(href)) {
      const match = MARKDOWN_LINK.exec(href);
      if (match) token.attrSet('href', `${match[1]}${match[3] || ''}`);
    } else if (/^https?:/i.test(href)) {
      token.attrSet('rel', 'noopener noreferrer');
    }
    return defaultLinkOpen(tokens, idx, options, env, self);
  };
  return md;
}

// Seules les images stockées dans l'espace sont affichées ; les autres sont remplacées par leur texte alternatif.
function transformImage(tagName, attribs) {
  if (isRelativeUrl(attribs.src)) {
    const kept = { src: attribs.src, alt: attribs.alt || '', loading: 'lazy' };
    if (attribs.title) kept.title = attribs.title;
    return { tagName: 'img', attribs: kept };
  }
  const label = attribs.alt ? `Image externe non affichée : ${attribs.alt}` : 'Image externe non affichée';
  return { tagName: 'span', attribs: { class: 'image-non-affichee' }, text: label };
}

// L'alignement des cellules passe par une classe : la CSP interdit les styles en ligne.
function transformCell(tagName, attribs) {
  const match = /text-align:\s*(left|center|right)/i.exec(attribs.style || '');
  return { tagName, attribs: match ? { class: `align-${match[1].toLowerCase()}` } : {} };
}

const SANITIZE_OPTIONS = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    'img', 'h1', 'h2', 'del', 'ins', 'details', 'summary', 'kbd', 'sup', 'sub', 'mark', 'span',
  ],
  disallowedTagsMode: 'discard',
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'id'],
    img: ['src', 'alt', 'title', 'loading'],
    h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'],
    code: ['class'], span: ['class'], pre: ['class'], th: ['class'], td: ['class'],
    ol: ['start'],
  },
  allowedClasses: {
    code: ['hljs', 'language-*'],
    pre: ['hljs'],
    span: ['hljs-*', 'image-non-affichee'],
    th: ['align-left', 'align-center', 'align-right'],
    td: ['align-left', 'align-center', 'align-right'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: [] },
  allowProtocolRelative: false,
  transformTags: { img: transformImage, th: transformCell, td: transformCell },
};

function parseFrontMatter(source) {
  const match = FRONT_MATTER.exec(source);
  if (!match) return { data: {}, body: source.replace(/^﻿/, '') };
  let data = {};
  try {
    const parsed = YAML.parse(match[1]);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
  } catch {
    data = {};
  }
  return { data, body: source.slice(match[0].length) };
}

function normalizeMeta(data) {
  const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, 300) : null);
  const tags = Array.isArray(data.tags) ? data.tags.filter((t) => typeof t === 'string').map((t) => t.slice(0, 60)) : [];
  return { title: text(data.title), description: text(data.description), tags };
}

function inlineText(token) {
  return (token.children || []).map((c) => (c.type === 'text' || c.type === 'code_inline' ? c.content : '')).join('');
}

export function createMarkdownService() {
  const md = createParser();

  // Métadonnées et texte brut, pour le catalogue et l'index de recherche.
  function extract(source) {
    const { data, body } = parseFrontMatter(source);
    const meta = normalizeMeta(data);
    const tokens = md.parse(body, {});
    const parts = [];
    let firstHeading = null;
    tokens.forEach((token, i) => {
      if (token.type === 'inline') parts.push(inlineText(token));
      else if (token.type === 'fence' || token.type === 'code_block') parts.push(token.content);
      if (!firstHeading && token.type === 'heading_open' && token.tag === 'h1') firstHeading = inlineText(tokens[i + 1]).trim();
    });
    return { ...meta, firstHeading: firstHeading || null, text: parts.join('\n') };
  }

  // HTML assaini et sommaire (titres de niveaux 2 et 3).
  function render(source) {
    const { data, body } = parseFrontMatter(source);
    const env = {};
    const tokens = md.parse(body, env);
    const headings = [];
    tokens.forEach((token, i) => {
      if (token.type === 'heading_open' && (token.tag === 'h2' || token.tag === 'h3')) {
        const id = token.attrGet('id');
        const text = inlineText(tokens[i + 1]).trim();
        if (id && text) headings.push({ id, text, level: Number(token.tag.slice(1)) });
      }
    });
    const html = sanitizeHtml(md.renderer.render(tokens, md.options, env), SANITIZE_OPTIONS);
    return { html, headings, meta: normalizeMeta(data) };
  }

  return { extract, render };
}
