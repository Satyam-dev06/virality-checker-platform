/**
 * Prisma client factory and the narrow database surface the app depends on.
 *
 * The persistence service receives a `DbClient` (just `analysis` + `$queryRaw`
 * + `.$transaction`) rather than a concrete `PrismaClient`. Production wires in
 * the real singleton; tests inject an in-memory fake so the full persistence
 * logic runs without a live database.
 */

import { PrismaClient, Prisma, type Analysis } from '@prisma/client';

type AnalysisWhereInput = Prisma.AnalysisWhereInput;
type AnalysisOrderByWithRelationInput = Prisma.AnalysisOrderByWithRelationInput;
type AnalysisCreateInput = Prisma.AnalysisCreateInput;

/**
 * The exact slice of PrismaClient the persistence layer uses. Declaring it
 * explicitly (instead of `Pick<PrismaClient, ...>`) keeps the mock surface
 * small and the service honest about its database dependencies.
 */
export interface DbClient {
  analysis: {
    create(args: { data: AnalysisCreateInput }): Promise<Analysis>;
    findUnique(args: {
      where: { id: string };
    }): Promise<Analysis | null>;
    count(args?: { where?: AnalysisWhereInput }): Promise<number>;
    findMany(args?: {
      where?: AnalysisWhereInput;
      orderBy?: AnalysisOrderByWithRelationInput;
      skip?: number;
      take?: number;
    }): Promise<Analysis[]>;
    delete(args: { where: { id: string } }): Promise<Analysis>;
  };
  $queryRaw<T = unknown>(query: TemplateStringsArray): Promise<T>;
  /**
   * Array-form transaction. Results align positionally with the operations
   * passed in; callers narrow the tuple at the destructure site.
   */
  $transaction(operations: Array<Promise<unknown>>): Promise<unknown[]>;
}

let singleton: PrismaClient | null = null;

/** Get (or lazily create) the process-wide PrismaClient. */
export function getPrisma(): PrismaClient {
  if (!singleton) {
    singleton = new PrismaClient({
      log: ['warn', 'error'],
    });
  }
  return singleton;
}

/** Close the singleton connection (graceful shutdown). Safe to call twice. */
export async function disconnectPrisma(): Promise<void> {
  if (singleton) {
    await singleton.$disconnect();
    singleton = null;
  }
}

/** Re-export Prisma error helpers so callers can classify failures uniformly. */
export { Prisma };
