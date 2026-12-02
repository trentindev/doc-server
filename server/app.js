// Assemblage unique des modules (D21) : chaque module reçoit ses dépendances.
import path from 'node:path';
import express from 'express';
import { engine } from 'express-handlebars';
import { createLogger } from './utils/logger.js';
import { createFilesystemRepository } from './repositories/filesystem.repository.js';
import { createMarkdownService } from './services/markdown.service.js';
import { createSpaceService } from './services/space.service.js';
import { createPermissionService } from './services/permission.service.js';
import { createDocumentService } from './services/document.service.js';
import { createSearchService } from './services/search.service.js';
import { createWatcherService } from './services/watcher.service.js';
import { securityHeaders } from './middleware/security.js';
import { createAuthorization } from './middleware/authorization.js';
import { createErrorHandler, notFound, requestLog } from './middleware/error-handler.js';
import { createRoutes } from './routes/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');

const helpers = {
  eq: (a, b) => a === b,
  year: () => new Date().getFullYear(),
};

export async function createApp(config, { logger = createLogger({ silent: config.env === 'test' }) } = {}) {
  const filesystem = createFilesystemRepository({ docsDir: config.docsDir });
  const markdown = createMarkdownService();
  const spaces = createSpaceService({ filesystem, markdown, config, logger });
  const permissions = createPermissionService({ config });
  const documents = createDocumentService({ filesystem, markdown, config });
  const search = createSearchService();
  const watcher = createWatcherService({ filesystem, spaces, search, config, logger });
  const authorization = createAuthorization({ spaces, permissions });

  await watcher.refresh();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.engine('hbs', engine({
    extname: '.hbs',
    defaultLayout: 'main',
    layoutsDir: path.join(ROOT, 'server/views/layouts'),
    partialsDir: path.join(ROOT, 'server/views/partials'),
    helpers,
  }));
  app.set('view engine', 'hbs');
  app.set('views', path.join(ROOT, 'server/views'));
  if (config.isProduction) app.enable('view cache');

  app.use(requestLog({ logger }));
  app.use(securityHeaders(config));
  const staticOptions = { index: false, dotfiles: 'ignore', maxAge: config.isProduction ? '1h' : 0 };
  app.use('/static', express.static(path.join(ROOT, 'static'), staticOptions));
  app.use('/custom', express.static(path.join(ROOT, 'custom'), staticOptions));

  app.use((req, res, next) => {
    req.user = null; // Aucun compte dans le MVP de démonstration (D24).
    res.locals.siteName = config.siteName;
    res.locals.isDemo = config.devPublishAllSpaces;
    next();
  });

  app.use(createRoutes({ spaces, permissions, documents, search, authorization }));
  app.use(notFound);
  app.use(createErrorHandler({ logger }));

  return { app, watcher, search, logger };
}
