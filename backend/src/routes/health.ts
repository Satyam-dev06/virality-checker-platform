/**
 * Health check route: GET /api/health
 *
 * Returns service status, API version, uptime, and a timestamp. Exempt from
 * rate limiting concerns by design (lightweight, no side effects).
 */

import type { FastifyInstance } from 'fastify';
import { HealthResponseSchema } from '../schemas/analysis.schema';

export interface HealthRouteOptions {
  apiVersion: string;
  /**
   * Optional database readiness probe. Returns 'up'/'down' without leaking
   * connection details — the health response only ever exposes the status.
   */
  checkDatabase?: () => Promise<'up' | 'down'>;
}

export async function healthRoutes(
  app: FastifyInstance,
  opts: HealthRouteOptions
): Promise<void> {
  app.get(
    '/api/health',
    {
      schema: {
        response: {
          200: HealthResponseSchema,
          // Degraded mode (database down) returns the same safe shape.
          503: HealthResponseSchema,
        },
      },
      config: {
        // Health checks should not be throttled by the general rate limit.
        rateLimit: false,
      },
    },
    async (_request, reply) => {
      const database = opts.checkDatabase ? await opts.checkDatabase() : 'unknown';
      const status = database === 'down' ? 'degraded' : 'ok';
      // A degraded database should be visible to uptime tooling, but the
      // service itself (scoring, health) is still responding.
      if (database === 'down') reply.status(503);
      return {
        success: true,
        data: {
          status,
          apiVersion: opts.apiVersion,
          uptimeSeconds: Math.round(process.uptime()),
          timestamp: new Date().toISOString(),
          database,
        },
      };
    }
  );
}
