import { CircuitState, ResilienceConfig } from "@/features/incidents/types";
import { registrarEventoSeguranca } from "@/lib/registrarEventoSeguranca";
import { log } from "@/utils/logSeguro";

class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failures: number = 0;
  private lastFailureTime: number | null = null;
  private config: ResilienceConfig;

  constructor(config: ResilienceConfig) {
    this.config = config;
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - (this.lastFailureTime || 0) > this.config.circuitBreakerTimeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit Breaker is OPEN. Request rejected to prevent overload.');
      }
    }

    try {
      const result = await this.retry(fn);
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private async retry<T>(fn: () => Promise<T>, attempt: number = 0): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (attempt < this.config.maxRetries) {
        const delay = this.config.retryDelay * Math.pow(2, attempt); // Exponential backoff
        await new Promise(res => setTimeout(res, delay));
        return this.retry(fn, attempt + 1);
      }
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  private onFailure() {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    // Log state change to database for visibility
    if (this.failures >= this.config.circuitBreakerThreshold && this.state !== 'OPEN') {
      this.state = 'OPEN';
      this.logCircuitEvent('OPEN');
    }
  }

  // Circuito aberto significa integração externa fora do ar, e era gravado
  // direto na tabela com severidade `critical` — ou seja, gravava e não
  // alertava ninguém, que é justamente a hora em que alguém precisa saber.
  // Agora vai pela edge `log-security-event`, o caminho que dispara e-mail e
  // Slack. Esta classe não é hook nem componente, então chama a função direto.
  // Ressalva: a edge rebaixa `critical` para `warning` quando o chamador não é
  // admin (anti-inundação do alerta), então o e-mail sai quando um admin está
  // na sessão em que o circuito abriu.
  private async logCircuitEvent(newState: CircuitState) {
    const resultado = await registrarEventoSeguranca({
      event_type: 'resilience_event',
      description: `Circuit Breaker alterado para: ${newState}`,
      severity: newState === 'OPEN' ? 'critical' : 'warning',
      metadata: {
        failures: this.failures,
        state: newState,
        config: { ...this.config },
        timestamp: new Date().toISOString()
      }
    });
    if (!resultado.ok) {
      log.error('CB logging failure:', resultado.erro);
    }
  }

  public getState() {
    return this.state;
  }
}

// Singleton instances for different domains
export const logisticsBreaker = new CircuitBreaker({
  maxRetries: 3,
  retryDelay: 1000,
  circuitBreakerThreshold: 5,
  circuitBreakerTimeout: 30000
});

export const authBreaker = new CircuitBreaker({
  maxRetries: 2,
  retryDelay: 500,
  circuitBreakerThreshold: 10,
  circuitBreakerTimeout: 10000
});
