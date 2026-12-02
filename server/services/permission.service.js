// Calcul des droits de lecture.
// MVP de démonstration (D24) : sans comptes ni base de données, un espace n'est lisible que si
// DEV_PUBLISH_ALL_SPACES est activé (interdit en production). Les espaces privés, les groupes et
// les attributions individuelles remplaceront cette règle.
export function createPermissionService({ config }) {
  function canRead(user, space) {
    return Boolean(space) && config.devPublishAllSpaces;
  }

  function readableSpaces(user, spaces) {
    return spaces.filter((space) => canRead(user, space));
  }

  return { canRead, readableSpaces };
}
