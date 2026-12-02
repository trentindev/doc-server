// Gestionnaire d'erreurs centralisé : page générique, détail uniquement dans le journal.
import { HttpError, NotFoundError } from '../utils/errors.js';

const MESSAGES = {
  400: { title: 'Requête invalide', text: 'La requête ne peut pas être traitée.' },
  404: { title: 'Page introuvable', text: 'Cette page n\'existe pas.' },
  500: { title: 'Erreur interne', text: 'Une erreur est survenue. Réessayez plus tard.' },
};

export function notFound(req, res, next) {
  next(new NotFoundError());
}

export function createErrorHandler({ logger }) {
  // Express reconnaît un gestionnaire d'erreurs à ses quatre paramètres.
  // eslint-disable-next-line no-unused-vars
  return (error, req, res, next) => {
    const status = error instanceof HttpError ? error.status : (error.status === 400 ? 400 : 500);
    if (status >= 500) {
      logger.error('Erreur imprévue', { method: req.method, path: req.path, reason: error.message, stack: error.stack });
    }
    if (res.headersSent) return;
    const message = MESSAGES[status] || MESSAGES[500];
    res.status(status).render('pages/error', { title: message.title, status, message });
  };
}

export function requestLog({ logger }) {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      logger.info('Requête', { method: req.method, path: req.path, status: res.statusCode, durationMs: Math.round(durationMs) });
    });
    next();
  };
}
