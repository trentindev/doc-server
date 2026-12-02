// Surveillance des fichiers et rescannage périodique (D20).
// Chaque changement reconstruit le catalogue puis l'index ; le rescannage garantit la cohérence
// si la surveillance ne remonte pas un changement (D19).
const DEBOUNCE_MS = 500;

export function createWatcherService({ filesystem, spaces, search, config, logger }) {
  let running = false;
  let pending = false;
  let lastSignature = null;
  let debounceTimer = null;
  let intervalTimer = null;
  let stopWatching = null;

  async function refresh() {
    if (running) {
      pending = true;
      return;
    }
    running = true;
    try {
      do {
        pending = false;
        lastSignature = await filesystem.signature();
        const catalog = await spaces.refresh();
        search.rebuild(catalog.spaces);
      } while (pending);
    } catch (error) {
      logger.error('Échec de l\'actualisation du catalogue', { reason: error.message });
    } finally {
      running = false;
    }
  }

  function schedule() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(refresh, DEBOUNCE_MS);
  }

  async function rescan() {
    try {
      if ((await filesystem.signature()) !== lastSignature) {
        logger.info('Changement détecté par le rescannage périodique');
        await refresh();
      }
    } catch (error) {
      logger.error('Échec du rescannage', { reason: error.message });
    }
  }

  function start() {
    if (config.watchFiles) {
      stopWatching = filesystem.watch(schedule);
      if (!stopWatching) logger.warn('Surveillance des fichiers indisponible ; seul le rescannage périodique est actif');
    }
    intervalTimer = setInterval(rescan, config.rescanIntervalSeconds * 1000);
    intervalTimer.unref();
  }

  function stop() {
    clearTimeout(debounceTimer);
    clearInterval(intervalTimer);
    if (stopWatching) stopWatching();
  }

  return { refresh, start, stop };
}
