/**
 * Analysis route: POST /api/analyze
 *
 * Validates the request body against the TypeBox schema (required fields,
 * string lengths, platform/category enums, numeric bounds), delegates to the
 * analysis service (which wraps the shared scoring engine), and returns a
 * consistent JSON envelope with the prototype notice.
 */

import type { FastifyInstance } from 'fastify';
import {
  AnalyzeBodySchema,
  AnalyzeResponseSchema,
  type AnalyzeBody,
} from '../schemas/analysis.schema';
import type { AnalysisService } from '../services/analysis.service';
import { PersistenceError } from '../services/analysis-persistence.service';
import { loadConfig } from '../config';

const config = loadConfig();

export interface AnalysisRouteOptions {
  analysisService: AnalysisService;
}

export async function analysisRoutes(
  app: FastifyInstance,
  opts: AnalysisRouteOptions
): Promise<void> {
  app.post<{ Body: AnalyzeBody }>(
    '/api/analyze',
    {
      schema: {
        body: AnalyzeBodySchema,
        response: {
          200: AnalyzeResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const { analysis, meta } = await opts.analysisService.analyze(request.body);
        reply.header('cache-control', 'no-store');
        return {
          success: true as const,
          data: analysis,
          meta,
        };
      } catch (err) {
        // A persistence failure must NOT look like a successful analysis —
        // surface it honestly as service unavailability.
        if (err instanceof PersistenceError && err.code === 'DATABASE_ERROR') {
          request.log.error({ err }, 'analyze failed to persist result');
          return reply.status(503).send({
            success: false,
            error: {
              code: 'SERVICE_UNAVAILABLE',
              message:
                'The analysis could not be saved because the storage service is unavailable. Please try again later.',
            },
            meta: { apiVersion: config.apiVersion },
          });
        }
        throw err;
      }
    }
  );
}
