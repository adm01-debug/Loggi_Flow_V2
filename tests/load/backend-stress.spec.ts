import { describe, expect, it } from "vitest";
import { mapWithLimit } from "../../supabase/functions/rodonaves-api/fallback";

// Antes este arquivo media Promise.all de setTimeout aleatório: não exercitava
// nenhum código de produção e podia ficar vermelho só por lentidão da máquina
// (ficha 11-01). Agora cobra o contrato do limitador de concorrência real que a
// rodonaves-api usa para não estourar o rate limit do parceiro.

describe("mapWithLimit — limitador de concorrência da rodonaves-api", () => {
  it("nunca passa do limite, mesmo com 100 tarefas", async () => {
    const limite = 5;
    let emVoo = 0;
    let pico = 0;

    await mapWithLimit(
      Array.from({ length: 100 }, (_, i) => i),
      limite,
      async (item) => {
        emVoo += 1;
        pico = Math.max(pico, emVoo);
        await Promise.resolve();
        emVoo -= 1;
        return item;
      },
    );

    expect(pico).toBeLessThanOrEqual(limite);
    expect(pico).toBeGreaterThan(1);
  });

  it("preserva a ordem da entrada, não a de conclusão", async () => {
    const atrasos = [30, 1, 20, 2, 10];
    const resultado = await mapWithLimit(atrasos, 5, async (ms, i) => {
      await new Promise((r) => setTimeout(r, ms));
      return i;
    });
    expect(resultado).toEqual([0, 1, 2, 3, 4]);
  });

  it("processa todos os itens uma única vez", async () => {
    const vistos: number[] = [];
    await mapWithLimit(
      Array.from({ length: 50 }, (_, i) => i),
      7,
      async (item) => {
        vistos.push(item);
        return item;
      },
    );
    expect(vistos).toHaveLength(50);
    expect(new Set(vistos).size).toBe(50);
  });

  it("lista vazia não cria worker nem quebra", async () => {
    await expect(mapWithLimit([], 5, async () => 1)).resolves.toEqual([]);
  });

  it("limite 0 ou negativo ainda processa (cai para 1 worker)", async () => {
    await expect(
      mapWithLimit([1, 2, 3], 0, async (n) => n * 2),
    ).resolves.toEqual([2, 4, 6]);
    await expect(
      mapWithLimit([1, 2, 3], -5, async (n) => n * 2),
    ).resolves.toEqual([2, 4, 6]);
  });

  it("falha de uma tarefa sobe para quem chamou", async () => {
    await expect(
      mapWithLimit([1, 2, 3], 2, async (n) => {
        if (n === 2) throw new Error("parceiro fora do ar");
        return n;
      }),
    ).rejects.toThrow("parceiro fora do ar");
  });
});
