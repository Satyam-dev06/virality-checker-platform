/**
 * Fastify application factory.
 *
 * Builds a fully configured app instance without listening on a port, which
 * keeps it directly testable via `app.inject()`. Configuration:
 *  - CORS restricted to configured origins
 *  - Global rate limiting
 *  - 64 KB request body limit
 *  - Structured JSON logging with header redaction
 *  - Consistent error envelope; stack traces are logged, never returned
 */

import Fastify, { type FastifyInstance, type FastifyServerOptions, type FastifyError } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';

import { loadConfig, type AppConfig } from './config';
import { healthRoutes } from './routes/health';
import { analysisRoutes } from './routes/analysis';
import { historyRoutes } from './routes/history';
import { createAnalysisService } from './services/analysis.service';
import {
  createAnalysisPersistence,
  type AnalysisPersistence,
} from './services/analysis-persistence.service';
import { getPrisma, disconnectPrisma, type DbClient } from './db/prisma';
import type { ErrorEnvelope } from './schemas/analysis.schema';

export interface BuildAppOptions {
  /** Override individual config values (used by tests). */
  config?: Partial<AppConfig>;
  /** Override logger options (used by tests to silence logging). */
  logger?: FastifyServerOptions['logger'];
  /** Override the analysis service (used by tests, e.g. to force failures). */
  analysisService?: ReturnType<typeof createAnalysisService>;
  /**
   * Override the persistence layer (used by tests to inject an in-memory
   * fake instead of a real database).
   */
  persistence?: AnalysisPersistence;
  /** Override the database client (advanced test scenarios). */
  db?: DbClient;
  /**
   * Disable database wiring entirely (used by tests that exercise the
   * scoring API without any persistence, e.g. the original Phase 3 suite).
   */
  disablePersistence?: boolean;
}

/** Translate Fastify/Ajv validation errors into safe field-level details. */
function validationDetails(
  validation: Array<{ instancePath?: string; keyword?: string; message?: string; params?: Record<string, unknown> }>
): { field: string; message: string }[] {
  return validation.map((err) => {
    const field = (err.instancePath || '').replace(/^\//, '').replace(/\//g, '.') || 'body';
    if (err.keyword === 'required' && typeof err.params?.missingProperty === 'string') {
      return { field: err.params.missingProperty, message: 'is required' };
    }
    if (err.keyword === 'additionalProperties' && typeof err.params?.additionalProperty === 'string') {
      return { field: err.params.additionalProperty, message: 'is not a supported field' };
    }
    return { field, message: err.message ?? 'is invalid' };
  });
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const config: AppConfig = { ...loadConfig(), ...options.config };

  const app = Fastify({
    logger: options.logger ?? {
      level: config.logLevel,
      // Structured JSON logs; never log sensitive headers.
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-api-key"]'],
        censor: '[REDACTED]',
      },
    },
    bodyLimit: config.bodyLimitBytes,
    ajv: {
      customOptions: {
        // Collect all validation errors, not just the first.
        allErrors: true,
      },
    },
    genReqId: () => `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
  });

  // --- CORS: restricted to configured origins ------------------------------
  const allowedOrigins = config.corsOrigins;
  await app.register(cors, {
    origin:
      allowedOrigins === true
        ? true
        : (origin, cb) => {
            // Allow same-origin / non-browser requests with no Origin header.
            if (!origin || allowedOrigins.includes(origin)) {
              cb(null, true);
            } else {
              cb(null, false);
            }
          },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  });

  // --- Rate limiting --------------------------------------------------------
  await app.register(rateLimit, {
    global: true,
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindowMs,
    keyGenerator: (req) => req.ip,
    errorResponseBuilder: () => ({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down and try again shortly.',
      },
      meta: { apiVersion: config.apiVersion },
    }),
  });

  // --- Consistent error envelope -------------------------------------------
  app.setErrorHandler((error: FastifyError | Error, request, reply) => {
    const fastifyError = error as FastifyError;
    const statusCode = typeof fastifyError.statusCode === 'number' ? fastifyError.statusCode : 500;

    // Schema validation failures -> 400 with field-level details.
    if (fastifyError.validation && Array.isArray(fastifyError.validation) && fastifyError.validation.length > 0) {
      const envelope: ErrorEnvelope = {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed. Please check the highlighted fields and try again.',
          details: validationDetails(fastifyError.validation),
        },
        meta: { apiVersion: config.apiVersion },
      };
      reply.status(400).send(envelope);
      return;
    }

    // Body too large.
    if (fastifyError.code === 'FST_ERR_CTP_BODY_TOO_LARGE' || statusCode === 413) {
      const envelope: ErrorEnvelope = {
        success: false,
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body is too large. Please reduce the size of your input.',
        },
        meta: { apiVersion: config.apiVersion },
      };
      reply.status(413).send(envelope);
      return;
    }

    // Malformed JSON.
    if (fastifyError.code === 'FST_ERR_CTP_INVALID_JSON' || fastifyError.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      const envelope: ErrorEnvelope = {
        success: false,
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
        meta: { apiVersion: config.apiVersion },
      };
      reply.status(400).send(envelope);
      return;
    }

    // Other 4xx: pass through a safe message.
    if (statusCode >= 400 && statusCode < 500) {
      const envelope: ErrorEnvelope = {
        success: false,
        error: {
          code: fastifyError.code || 'BAD_REQUEST',
          message: fastifyError.message || 'The request could not be processed.',
        },
        meta: { apiVersion: config.apiVersion },
      };
      reply.status(statusCode).send(envelope);
      return;
    }

    // Unexpected server error: log everything, expose nothing.
    request.log.error({ err: error, reqId: request.id }, 'unhandled error');
    const envelope: ErrorEnvelope = {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred. Please try again later.',
      },
      meta: { apiVersion: config.apiVersion },
    };
    reply.status(500).send(envelope);
  });

  // --- Consistent 404 -------------------------------------------------------
  app.setNotFoundHandler((request, reply) => {
    const envelope: ErrorEnvelope = {
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} not found.`,
      },
      meta: { apiVersion: config.apiVersion },
    };
    reply.status(404).send(envelope);
  });

  // --- Persistence + routes -------------------------------------------------
  // The existing 22-test Phase 3 suite builds the app without a database;
  // `disablePersistence` keeps that path working. In production the real
  // Prisma-backed persistence is wired in, and POST /api/analyze persists.
  //
  // The health DB probe always follows the same client the persistence layer
  // uses: the injected `db` if provided, the real Prisma singleton only when
  // neither persistence nor db was injected (production), and no probe when a
  // persistence layer is injected without a client (tests own the probe).
  let dbClient: DbClient | undefined;
  let persistence: AnalysisPersistence | undefined;
  if (!options.disablePersistence) {
    if (options.persistence) {
      persistence = options.persistence;
      dbClient = options.db; // probe only if the test also supplied the client
    } else {
      dbClient = options.db ?? getPrisma();
      persistence = createAnalysisPersistence(dbClient);
    }
  }

  const analysisService =
    options.analysisService ?? createAnalysisService(persistence);

  // Capture for the closure below (TS can't narrow a `let` across awaits).
  const probeClient = dbClient;
  await app.register((instance) =>
    healthRoutes(instance, {
      apiVersion: config.apiVersion,
      checkDatabase: probeClient
        ? async () => {
            try {
              await probeClient.$queryRaw`SELECT 1`;
              return 'up' as const;
            } catch {
              return 'down' as const;
            }
          }
        : undefined,
    })
  );
  await app.register((instance) => analysisRoutes(instance, { analysisService }));
  if (persistence) {
    await app.register((instance) => historyRoutes(instance, { persistence }));
  }

  // --- Graceful database disconnect -----------------------------------------
  // Only disconnect when this factory created the real Prisma singleton;
  // injected clients belong to the caller (tests close their own resources).
  app.addHook('onClose', async () => {
    if (!options.disablePersistence && !options.persistence && !options.db) {
      await disconnectPrisma();
    }
  });

  return app;
}
