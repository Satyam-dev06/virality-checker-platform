/**
 * Server entrypoint.
 *
 * Loads .env (if present), starts the Fastify server, and wires up graceful
 * shutdown on SIGINT/SIGTERM so in-flight requests can finish before exit.
 */

import 'dotenv/config';
import { buildApp } from './app';
import { loadConfig } from './config';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp();

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, 'received shutdown signal, closing HTTP server');

    // Force exit if graceful shutdown hangs.
    const timer = setTimeout(() => {
      app.log.error('graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref();

    app
      .close()
      .then(() => {
        app.log.info('server closed cleanly');
        process.exit(0);
      })
      .catch((err) => {
        app.log.error({ err }, 'error during shutdown');
        process.exit(1);
      });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(
      { port: config.port, host: config.host, env: config.environment, apiVersion: config.apiVersion },
      'virality-checker API listening'
    );
  } catch (err) {
    app.log.error({ err }, 'failed to start server');
    process.exit(1);
  }
}

main().catch((err) => {
  // Last-resort handler; nothing has been logged yet.
  console.error('fatal startup error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
