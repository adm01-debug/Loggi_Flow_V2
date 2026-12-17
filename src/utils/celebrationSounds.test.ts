// Sons de celebração (Web Audio). O jsdom não implementa `AudioContext`, então
// cada efeito do arquivo é exercitado contra um dublê que só registra as chamadas — o
// que se mede é a regra: mudo não toca nada, volume fica entre 0 e 1, e cada
// efeito sabe qual nota/ruído disparar.
import { beforeEach, describe, expect, it, vi } from "vitest";

const gravacoes = {
  notas: [] as number[],
  buffers: 0,
  resumed: 0,
};

class AudioContextFalso {
  state = "suspended";
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  resume() {
    gravacoes.resumed += 1;
    this.state = "running";
    return Promise.resolve();
  }
  createOscillator() {
    return {
      type: "sine",
      frequency: {
        setValueAtTime: (valor: number) => {
          gravacoes.notas.push(valor);
        },
      },
      connect: () => {},
      start: () => {},
      stop: () => {},
    };
  }
  createGain() {
    return {
      connect: () => {},
      gain: {
        setValueAtTime: () => {},
        linearRampToValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
    };
  }
  createBuffer(canais: number, tamanho: number, taxa: number) {
    gravacoes.buffers += 1;
    return {
      getChannelData: () => new Float32Array(tamanho),
      length: tamanho,
      numberOfChannels: canais,
      sampleRate: taxa,
    };
  }
  createBufferSource() {
    return { buffer: null, connect: () => {}, start: () => {}, stop: () => {} };
  }
  createBiquadFilter() {
    return { type: "highpass", frequency: { value: 0 }, connect: () => {} };
  }
}

async function carregar() {
  vi.resetModules();
  return import("./celebrationSounds");
}

describe("celebrationSounds", () => {
  beforeEach(() => {
    gravacoes.notas = [];
    gravacoes.buffers = 0;
    gravacoes.resumed = 0;
    vi.stubGlobal("AudioContext", AudioContextFalso);
  });

  it("começa ligado, com volume padrão de 30%", async () => {
    const sons = await carregar();
    expect(sons.isSoundEnabled()).toBe(true);
    expect(sons.getVolume()).toBeCloseTo(0.3);
  });

  it("alterna o mudo e aceita o estado explícito", async () => {
    const sons = await carregar();
    expect(sons.toggleMute()).toBe(true);
    expect(sons.isSoundEnabled()).toBe(false);
    expect(sons.toggleMute()).toBe(false);
    sons.setMuted(true);
    expect(sons.isSoundEnabled()).toBe(false);
    sons.setMuted(false);
    expect(sons.isSoundEnabled()).toBe(true);
  });

  it("mantém o volume entre 0 e 1", async () => {
    const sons = await carregar();
    sons.setVolume(2);
    expect(sons.getVolume()).toBe(1);
    sons.setVolume(-1);
    expect(sons.getVolume()).toBe(0);
  });

  it("retoma o contexto suspenso na primeira nota", async () => {
    const sons = await carregar();
    sons.playClickSound();
    expect(gravacoes.resumed).toBe(1);
  });

  it("não toca nada quando está mudo", async () => {
    const sons = await carregar();
    sons.setMuted(true);
    sons.playCommonSound();
    expect(gravacoes.notas).toEqual([]);
  });

  it("cada efeito de celebração emite pelo menos uma nota", async () => {
    const sons = await carregar();
    const efeitos = [
      sons.playCommonSound,
      sons.playRareSound,
      sons.playEpicSound,
      sons.playLegendarySound,
      sons.playLevelUpSound,
      sons.playXPGainSound,
      sons.playCoinSound,
      sons.playStreakSound,
      sons.playAchievementSound,
      sons.playClickSound,
      sons.playErrorSound,
      sons.playSuccessSound,
      sons.playWarningSound,
      sons.playNotificationSound,
      sons.playMessageSound,
      sons.playWhooshSound,
      sons.playPopSound,
    ] as const;
    for (const efeito of efeitos) {
      const notasAntes = gravacoes.notas.length;
      const buffersAntes = gravacoes.buffers;
      efeito();
      expect(gravacoes.notas.length + gravacoes.buffers).toBeGreaterThan(
        notasAntes + buffersAntes,
      );
    }
  });

  it("o toggle recebe o estado do interruptor", async () => {
    const sons = await carregar();
    sons.playToggleSound(true);
    const ligado = gravacoes.notas.length;
    sons.playToggleSound(false);
    expect(gravacoes.notas.length).toBeGreaterThan(ligado);
  });

  it("o ruído do whoosh usa buffer de áudio", async () => {
    const sons = await carregar();
    sons.playWhooshSound();
    expect(gravacoes.buffers).toBeGreaterThan(0);
  });

  it("playCelebrationSound escolhe o efeito pela raridade", async () => {
    const sons = await carregar();
    for (const raridade of ["common", "rare", "epic", "legendary"] as const) {
      const antes = gravacoes.notas.length;
      sons.playCelebrationSound(raridade);
      expect(gravacoes.notas.length).toBeGreaterThan(antes);
    }
  });

  it("expõe todos os efeitos no mapa soundEffects", async () => {
    const sons = await carregar();
    const nomes = Object.keys(sons.soundEffects);
    expect(nomes).toEqual(
      expect.arrayContaining([
        "common",
        "rare",
        "epic",
        "legendary",
        "levelUp",
        "xpGain",
        "coin",
        "streak",
        "achievement",
        "click",
        "toggle",
        "error",
        "success",
        "warning",
        "notification",
        "message",
        "whoosh",
        "pop",
      ]),
    );
    for (const nome of nomes) {
      const efeito =
        sons.soundEffects[nome as keyof typeof sons.soundEffects];
      expect(() => (efeito as (arg?: unknown) => void)(true)).not.toThrow();
    }
  });
});