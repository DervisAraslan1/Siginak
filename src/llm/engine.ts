import { useSyncExternalStore } from 'react';
import { getBackendDevicesInfo, initLlama, releaseAllLlama, type LlamaContext } from 'llama.rn';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { AppState } from 'react-native';
import { getSetting } from '../db/db';

export const SYSTEM_PROMPT = "Kısa ve net Türkçe cevap ver. Emin değilsen 'emin değilim' de, uydurma.";
const VISION_HINT =
  ' Kullanıcı fotoğraf gönderirse önce fotoğrafta gördüğünü kısaca anlat, sonra soruyu cevapla. ' +
  'Fotoğraftan emin olamıyorsan bunu söyle; tıbbi durumlarda tanı koyma, ne yapılması gerektiğini ve ne zaman 112’nin aranacağını söyle.';
export const N_CTX = 4096;

/**
 * Pil modu (Ayarlar): bağlam 2048, cevap en fazla 400 token, uygulama 2 dakikadan uzun arka planda kalırsa
 * model bellekten boşaltılır (Sor ekranına dönünce yeniden yüklenir).
 */
export const isBatteryMode = () => getSetting('batteryMode') === '1';
const BATTERY_CTX = 2048;
const BATTERY_MAX_TOKENS = 400;
let bgTimer: ReturnType<typeof setTimeout> | null = null;
AppState.addEventListener('change', (st) => {
  if (bgTimer) clearTimeout(bgTimer);
  bgTimer = null;
  if (st === 'background' && isBatteryMode()) {
    bgTimer = setTimeout(() => {
      if (state.status === 'ready') {
        log('pil modu: arka planda, model bosaltiliyor');
        unloadModel();
      }
    }, 120000);
  }
});

/** image: yerel dosya yolu (file:// olmadan). Yalnızca en son kullanıcı mesajının fotoğrafı modele gider. */
export type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: string; image?: string | null };

export type EngineState = {
  status: 'idle' | 'loading' | 'ready' | 'generating' | 'error';
  modelPath: string | null;
  loadProgress: number;
  /** "GPU", "GPU + NPU" ya da "CPU" — hangi arka ucun çalıştığı */
  backend: string;
  /** Görüntü desteği açık mı (mmproj yüklendi mi) */
  vision: boolean;
  error: string | null;
  lastTps: number | null;
  lastTokens: number | null;
  loadMs: number | null;
};

let state: EngineState = {
  status: 'idle',
  modelPath: null,
  loadProgress: 0,
  backend: '',
  vision: false,
  error: null,
  lastTps: null,
  lastTokens: null,
  loadMs: null,
};
const listeners = new Set<() => void>();
function set(p: Partial<EngineState>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}
export function useEngine() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
export const getEngineState = () => state;

let ctx: LlamaContext | null = null;

// JS yeniden yüklenince (geliştirmede fast refresh) eski native modeller sahipsiz kalıp RAM'i dolduruyordu
// (ölçüldü: 7,2 GB native heap). Modül açılırken hepsini serbest bırak; ilk yükleme bunu bekler.
const cleanup: Promise<void> = releaseAllLlama().catch(() => {});

/** Ölçüm (S26 Ultra, Qwen3-4B Q4_K_M): GPU 13,3 tok/sn; GPU+NPU 8,4; CPU 8,1 → varsayılan GPU. */
export const DEFAULT_GPU_MODE = 'gpu';

function log(...a: unknown[]) {
  console.log('[Siginak/LLM]', ...a);
}

export async function unloadModel() {
  if (ctx) {
    try {
      await ctx.release();
    } catch {}
  }
  ctx = null;
  set({ status: 'idle', modelPath: null, backend: '', vision: false, loadProgress: 0 });
}

/**
 * Modeli yükler. Önce GPU (OpenCL/Adreno) dener; hata olursa CPU'ya düşer.
 * mmprojPath verilirse görüntü desteği de açılır (Qwen3.5 gibi çok kipli modeller).
 */
export async function loadModel(path: string, mmprojPath?: string | null) {
  if (state.modelPath === path && ctx && state.status !== 'error') return;
  await unloadModel();
  set({ status: 'loading', modelPath: path, loadProgress: 0, error: null });
  const t0 = Date.now();
  try {
    const devices = await getBackendDevicesInfo();
    log('backend cihazlari:', JSON.stringify(devices));
  } catch (e) {
    log('cihaz bilgisi alinamadi', String(e));
  }
  // gpuMode: 'auto' = tüm cihazlar (GPU + NPU + CPU), 'gpu' = yalnız Adreno/OpenCL, 'cpu' = yalnız CPU.
  // Boş devices listesi llama.rn'de "hepsi" demek; CPU'ya zorlamak için cihaz adı açıkça verilir.
  await cleanup;
  const mode = getSetting('gpuMode') ?? DEFAULT_GPU_MODE;
  const base = {
    model: 'file://' + path,
    n_ctx: isBatteryMode() ? BATTERY_CTX : N_CTX,
    use_mlock: false,
    use_mmap: true,
    n_batch: 512,
    ctx_shift: false, // çok kipli modellerde bağlam kaydırma kapalı olmalı (llama.rn README)
  };
  const onProgress = (p: number) => set({ loadProgress: p / 100 });
  try {
    if (mode !== 'cpu') {
      try {
        ctx = await initLlama(
          { ...base, n_gpu_layers: 99, ...(mode === 'gpu' ? { devices: ['GPUOpenCL'] } : {}) },
          onProgress,
        );
      } catch (e) {
        log('GPU ile yukleme basarisiz, CPU deneniyor:', String(e));
        ctx = null;
      }
    }
    if (!ctx) ctx = await initLlama({ ...base, n_gpu_layers: 0, devices: ['CPU'] }, onProgress);
    const devs = (ctx.devices ?? []).filter((d) => d !== 'CPU');
    const hasNpu = devs.some((d) => d.startsWith('HTP'));
    const hasGpu = devs.includes('GPUOpenCL');
    const backend = hasGpu && hasNpu ? 'GPU + NPU' : hasGpu ? 'GPU' : hasNpu ? 'NPU' : 'CPU';

    let vision = false;
    if (mmprojPath) {
      try {
        // image_max_tokens: büyük fotoğraflarda süreyi ve belleği sınırlar
        vision = await ctx.initMultimodal({ path: mmprojPath, use_gpu: mode !== 'cpu', image_max_tokens: 768 });
      } catch (e) {
        log('goruntu destegi acilamadi:', String(e));
      }
    }
    log(
      'model yuklendi',
      JSON.stringify({
        mode,
        backend,
        vision,
        gpu: ctx.gpu,
        reasonNoGPU: ctx.reasonNoGPU,
        devices: ctx.devices,
        androidLib: ctx.androidLib,
        ms: Date.now() - t0,
      }),
    );
    log('systemInfo:', ctx.systemInfo);
    set({ status: 'ready', backend, vision, loadMs: Date.now() - t0 });
  } catch (e) {
    ctx = null;
    log('model yuklenemedi:', String(e));
    set({
      status: 'error',
      error: 'Model yüklenemedi. Dosya bozuk ya da telefonda yeterli bellek yok.\n(' + String(e) + ')',
    });
  }
}

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

/** Mesajları modele hazırlar: yalnızca son fotoğraflı kullanıcı mesajının görüntüsü gönderilir (eskiler yeniden işlenmez). */
function toModelMessages(history: ChatMsg[]) {
  let lastImg = -1;
  if (state.vision) history.forEach((m, i) => m.image && m.role === 'user' && (lastImg = i));
  return history.map((m, i) => {
    if (i === lastImg && m.image) {
      const parts: Part[] = [
        { type: 'image_url', image_url: { url: 'file://' + m.image } },
        { type: 'text', text: m.content || 'Bu fotoğrafta ne görüyorsun?' },
      ];
      return { role: m.role, content: parts };
    }
    return { role: m.role, content: m.image ? `[fotoğraf] ${m.content}` : m.content };
  });
}

/** Akışlı sohbet. onText birikimli cevap metnini alır. */
export async function chat(
  history: ChatMsg[],
  onText: (text: string) => void,
  opts: { maxTokens?: number; system?: string; temperature?: number } = {},
): Promise<string> {
  if (!ctx) throw new Error('Model yüklü değil.');
  set({ status: 'generating' });
  // Cevap üretilirken ekran kapanmasın; bitince kilidi bırak (arka plandaysa hata yutulur).
  activateKeepAwakeAsync('llm').catch(() => {});
  let acc = '';
  const system = (opts.system ?? SYSTEM_PROMPT) + (state.vision ? VISION_HINT : '');
  try {
    const res = await ctx.completion(
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        messages: [{ role: 'system', content: system }, ...toModelMessages(history)] as any,
        n_predict: isBatteryMode() ? Math.min(opts.maxTokens ?? 768, BATTERY_MAX_TOKENS) : (opts.maxTokens ?? 768),
        temperature: opts.temperature ?? 0.7,
        top_p: 0.8,
        top_k: 20,
        min_p: 0,
        jinja: true,
        enable_thinking: false, // Qwen3/3.5: düşünme modu kapalı
        reasoning_format: 'auto', // olası <think> blokları cevaptan ayrılır
      },
      (d) => {
        if (typeof d.content === 'string') acc = d.content;
        else acc += d.token;
        onText(acc);
      },
    );
    const text = (res.content ?? res.text ?? acc).trim();
    const tps = res.timings?.predicted_per_second ?? null;
    log(
      'cevap bitti',
      JSON.stringify({
        tps,
        tokens: res.timings?.predicted_n,
        promptN: res.timings?.prompt_n,
        promptTps: res.timings?.prompt_per_second,
        stopped: res.interrupted,
      }),
    );
    set({ status: 'ready', lastTps: tps, lastTokens: res.timings?.predicted_n ?? null });
    return text;
  } catch (e) {
    set({ status: 'ready' });
    throw e;
  } finally {
    deactivateKeepAwake('llm').catch(() => {});
  }
}

export async function stopGeneration() {
  try {
    await ctx?.stopCompletion();
  } catch {}
}
