// Validation des entrées (section 3, étape 7) : forme et taille, avant tout appel de service.
import { BadRequestError, NotFoundError } from '../utils/errors.js';

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_ROUTE_LENGTH = 1024;
const MAX_SEGMENT_LENGTH = 255;
const MAX_QUERY_LENGTH = 200;

// Un slug mal formé ne peut désigner aucun espace : même réponse qu'un espace inexistant (D23).
export function validateSlug(req, res, next) {
  if (!SLUG.test(req.params.slug)) return next(new NotFoundError());
  next();
}

// Express 5 fournit le joker sous forme de tableau de segments déjà décodés.
export function validateRoute(req, res, next) {
  const segments = req.params.route;
  const valid = Array.isArray(segments)
    && segments.length > 0
    && segments.every((s) => typeof s === 'string' && s.length > 0 && s.length <= MAX_SEGMENT_LENGTH);
  if (!valid) return next(new NotFoundError());
  const route = segments.join('/');
  if (route.length > MAX_ROUTE_LENGTH) return next(new NotFoundError());
  req.documentRoute = route;
  next();
}

export function validateSearch(req, res, next) {
  const { q = '', espace = '' } = req.query;
  if (typeof q !== 'string' || typeof espace !== 'string') return next(new BadRequestError());
  if (q.length > MAX_QUERY_LENGTH) return next(new BadRequestError('Recherche trop longue'));
  if (espace !== '' && !SLUG.test(espace)) return next(new BadRequestError());
  req.search = { q: q.trim(), espace };
  next();
}
