// Erreurs typées : chaque refus prévu porte son statut HTTP (section 3).
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Page introuvable') {
    super(404, message);
  }
}

export class BadRequestError extends HttpError {
  constructor(message = 'Requête invalide') {
    super(400, message);
  }
}
