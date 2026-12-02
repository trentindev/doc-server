// Point d'entrée : configuration, démarrage, arrêt propre sur SIGTERM et SIGINT.
import { loadConfig, ConfigError } from './config/index.js';
import { createApp } from './app.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    process.stderr.write(`Configuration invalide : ${error.message}\n`);
    process.exit(1);
  }
  throw error;
}

const { app, watcher, search, logger } = await createApp(config);

const server = app.listen(config.port, config.host, () => {
  logger.info('Serveur démarré', { env: config.env, port: config.port, docsDir: config.docsDir });
  watcher.start();
});

function shutdown(signal) {
  logger.info('Arrêt demandé', { signal });
  watcher.stop();
  server.close(() => {
    search.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
