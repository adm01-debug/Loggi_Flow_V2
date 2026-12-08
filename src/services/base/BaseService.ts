import { logisticsBreaker } from "../resilience/CircuitBreaker";

export class BaseService {
  static async call<R extends { error: unknown }>(
    operation: () => PromiseLike<R>,
    metadata: { category: string; message: string },
  ): Promise<R> {
    return await logisticsBreaker.execute(async () => {
      const startTime = Date.now();
      const result = await operation();
      const duration = Date.now() - startTime;

      if (result.error) {
        console.error(`[Service Error] ${metadata.category} - ${metadata.message}:`, result.error);
        throw result.error;
      }

      if (duration > 1000) {
        console.warn(`[Slow Query] ${metadata.category} took ${duration}ms`);
      }

      return result;
    });
  }
}
