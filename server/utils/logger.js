// Journal structuré minimal : une ligne JSON par événement (détaillé en section 7).
export function createLogger({ silent = false } = {}) {
  function write(level, message, fields = {}) {
    if (silent) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...fields });
    (level === 'error' ? process.stderr : process.stdout).write(`${line}\n`);
  }
  return {
    info: (message, fields) => write('info', message, fields),
    warn: (message, fields) => write('warn', message, fields),
    error: (message, fields) => write('error', message, fields),
  };
}
