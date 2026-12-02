// Seul module autorisé à lire les variables d'environnement (D20).
// La configuration est validée au démarrage puis figée.
import path from 'node:path';

const ENVIRONMENTS = ['development', 'production', 'test'];

class ConfigError extends Error {}

function readInteger(env, name, fallback, min, max) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (!/^\d+$/.test(raw)) throw new ConfigError(`${name} doit être un entier.`);
  const value = Number(raw);
  if (value < min || value > max) throw new ConfigError(`${name} doit être compris entre ${min} et ${max}.`);
  return value;
}

function readBoolean(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new ConfigError(`${name} doit valoir "true" ou "false".`);
}

function readPath(env, name, fallback) {
  const raw = env[name] ?? fallback;
  if (typeof raw !== 'string' || raw.trim() === '') throw new ConfigError(`${name} est obligatoire.`);
  return path.resolve(raw);
}

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  if (!ENVIRONMENTS.includes(nodeEnv)) {
    throw new ConfigError(`NODE_ENV doit valoir ${ENVIRONMENTS.join(', ')}.`);
  }
  const isProduction = nodeEnv === 'production';

  const config = {
    env: nodeEnv,
    isProduction,
    port: readInteger(env, 'PORT', 3000, 1, 65535),
    host: env.HOST || '0.0.0.0',
    siteName: env.SITE_NAME || 'Documentation ESNL',
    docsDir: readPath(env, 'DOCS_DIR', '/data/documentation'),
    dataDir: readPath(env, 'DATA_DIR', '/data/application'),
    // MVP de démonstration (D24) : publie tous les espaces détectés, sans administration.
    devPublishAllSpaces: readBoolean(env, 'DEV_PUBLISH_ALL_SPACES', false),
    // En production seulement, derrière le reverse proxy (D19, section 3).
    trustProxy: readBoolean(env, 'TRUST_PROXY', false),
    rescanIntervalSeconds: readInteger(env, 'RESCAN_INTERVAL_SECONDS', 300, 10, 86400),
    watchFiles: readBoolean(env, 'WATCH_FILES', true),
    maxDocumentBytes: readInteger(env, 'MAX_DOCUMENT_BYTES', 2 * 1024 * 1024, 1024, 50 * 1024 * 1024),
  };

  if (isProduction && config.devPublishAllSpaces) {
    throw new ConfigError('DEV_PUBLISH_ALL_SPACES est interdit en production.');
  }

  return Object.freeze(config);
}

export { ConfigError };
