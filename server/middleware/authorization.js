// Autorisation (section 3, étape 8) : résout l'espace et vérifie le droit de lecture avant
// toute lecture de fichier. Un espace inexistant, désactivé ou non autorisé donne un 404 (D23).
import { NotFoundError } from '../utils/errors.js';

export function createAuthorization({ spaces, permissions }) {
  function requireSpaceAccess(req, res, next) {
    const space = spaces.getBySlug(req.params.slug);
    if (!space || !permissions.canRead(req.user, space)) return next(new NotFoundError());
    req.space = space;
    next();
  }

  return { requireSpaceAccess };
}
