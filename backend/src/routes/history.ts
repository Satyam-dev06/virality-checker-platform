/**
 * History routes (Phase 4):
 *   GET    /api/analyses       — paginated history with search/filter/sort
 *   GET    /api/analyses/:id   — single record
 *   DELETE /api/analyses/:id   — delete a record
 *
 * All handlers validate input (route schema + persistence-layer checks),
 * map persistence errors to consistent status codes, and never expose SQL,
 * stack traces, or driver internals to clients.
 */

import type { FastifyInstance } from 'fastify';
import {
  ListAnalysesQuerySchema,
  IdParamSchema,
  ListAnalysesResponseSchema,
  AnalysisRecordResponseSchema,
  DeleteResponseSchema,
  type ListAnalysesQuery,
} from '../schemas/analysis.schema';
import {
  PersistenceError,
  type AnalysisPersistence,
} from '../services/analysis-persistence.service';
import { persistedToApiAnalysis } from '../services/analysis.mapper';
import { PROTOTYPE_NOTICE } from '../services/analysis.service';
import { loadConfig, type AppConfig } from '../config';

const config: AppConfig = loadConfig();

export interface HistoryRouteOptions {
  persistence: AnalysisPersistence;
}

/** Map a PersistenceError to a consistent HTTP status + envelope. */
function persistenceErrorResponse(
  err: PersistenceError,
  reply: import('fastify').FastifyReply
) {
  switch (err.code) {
    case 'INVALID_ARGUMENT':
      return reply.status(400).send({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: err.message },
        meta: { apiVersion: config.apiVersion },
      });
    case 'NOT_FOUND':
      return reply.status(404).send({
        success: false,
        error: { code: 'NOT_FOUND', message: err.message },
        meta: { apiVersion: config.apiVersion },
      });
    default:
      // DATABASE_ERROR (or unknown): never leak internals.
      return reply.status(503).send({
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message:
            'The analysis history service is temporarily unavailable. Please try again later.',
        },
        meta: { apiVersion: config.apiVersion },
      });
  }
}

export async function historyRoutes(
  app: FastifyInstance,
  opts: HistoryRouteOptions
): Promise<void> {
  const { persistence } = opts;
  const meta = {
    apiVersion: config.apiVersion,
    notice: PROTOTYPE_NOTICE,
  };

  // --- GET /api/analyses ---------------------------------------------------
  app.get<{ Querystring: ListAnalysesQuery }>(
    '/api/analyses',
    {
      schema: {
        querystring: ListAnalysesQuerySchema,
        response: { 200: ListAnalysesResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        const result = await persistence.list(request.query);
        reply.header('cache-control', 'no-store');
        return {
          success: true as const,
          data: {
            items: result.items.map(persistedToApiAnalysis),
            total: result.total,
            page: result.page,
            pageSize: result.pageSize,
            totalPages: result.totalPages,
          },
          meta,
        };
      } catch (err) {
        if (err instanceof PersistenceError) {
          request.log.warn({ code: err.code }, 'history list failed');
          return persistenceErrorResponse(err, reply);
        }
        request.log.error({ err }, 'unhandled error listing analyses');
        return persistenceErrorResponse(
          new PersistenceError('DATABASE_ERROR', 'unavailable'),
          reply
        );
      }
    }
  );

  // --- GET /api/analyses/:id ----------------------------------------------
  app.get<{ Params: { id: string } }>(
    '/api/analyses/:id',
    {
      schema: {
        params: IdParamSchema,
        response: { 200: AnalysisRecordResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        const record = await persistence.getById(request.params.id);
        if (!record) {
          return reply.status(404).send({
            success: false,
            error: {
              code: 'NOT_FOUND',
              message: 'Analysis not found.',
            },
            meta: { apiVersion: config.apiVersion },
          });
        }
        reply.header('cache-control', 'no-store');
        return {
          success: true as const,
          data: persistedToApiAnalysis(record),
          meta,
        };
      } catch (err) {
        if (err instanceof PersistenceError) {
          request.log.warn({ code: err.code }, 'history get failed');
          return persistenceErrorResponse(err, reply);
        }
        request.log.error({ err }, 'unhandled error getting analysis');
        return persistenceErrorResponse(
          new PersistenceError('DATABASE_ERROR', 'unavailable'),
          reply
        );
      }
    }
  );

  // --- DELETE /api/analyses/:id -------------------------------------------
  app.delete<{ Params: { id: string } }>(
    '/api/analyses/:id',
    {
      schema: {
        params: IdParamSchema,
        response: { 200: DeleteResponseSchema },
      },
    },
    async (request, reply) => {
      try {
        const deleted = await persistence.delete(request.params.id);
        if (!deleted) {
          return reply.status(404).send({
            success: false,
            error: {
              code: 'NOT_FOUND',
              message: 'Analysis not found.',
            },
            meta: { apiVersion: config.apiVersion },
          });
        }
        return {
          success: true as const,
          data: { id: request.params.id, deleted: true },
          meta,
        };
      } catch (err) {
        if (err instanceof PersistenceError) {
          request.log.warn({ code: err.code }, 'history delete failed');
          return persistenceErrorResponse(err, reply);
        }
        request.log.error({ err }, 'unhandled error deleting analysis');
        return persistenceErrorResponse(
          new PersistenceError('DATABASE_ERROR', 'unavailable'),
          reply
        );
      }
    }
  );
}
