import { useSyncExternalStore } from 'react';
import { getBackendDevicesInfo, initLlama, releaseAllLlama, type LlamaContext } from 'llama.rn';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { getSetting } from '../db/db';

export const SYSTEM_PROMPT = "Kısa ve net Türkçe cevap ver. Emin değilsen 'emin değilim' de, uydurma.";
export const N_CTX = 4096;

export type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: string };

export type EngineState = {
  status: 'idle' | 'loading' | 'ready' | 'generating' | 'error';
  modelPath: string | null;
  loadProgress: number;
  /** "GPU (OpenCL: Adreno ...)" ya da "CPU" — hangi arka ucun çalıştığı */
  backend: string;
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
  set({ status: 'idle', modelPath: null, backend: '', loadProgress: 0 });
}

/**
 * Modeli yükler. Önce GPU (OpenCL/Adreno) dener; hata olursa CPU'ya düşer.
 * Ayarlarda gpuMode = 'cpu' ise doğrudan CPU.
 */
export async function loadModel(path: string) {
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
  const base = { model: 'file://' + path, n_ctx: N_CTX, use_mlock: false, use_mmap: true, n_batch: 512 };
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
    log(
      'model yuklendi',
      JSON.stringify({ mode, backend, gpu: ctx.gpu, reasonNoGPU: ctx.reasonNoGPU, devices: ctx.devices, androidLib: ctx.androidLib, ms: Date.now() - t0 }),
    );
    log('systemInfo:', ctx.systemInfo);
    set({ status: 'ready', backend, loadMs: Date.now() - t0 });
  } catch (e) {
    ctx = null;
    log('model yuklenemedi:', String(e));
    set({ status: 'error', error: 'Model yüklenemedi. Dosya bozuk ya da telefonda yeterli bellek yok.\n(' + String(e) + ')' });
  }
}

/** Akışlı sohbet. onText birikimli cevap metnini alır. */
export async function chat(
  history: ChatMsg[],
  onText: (text: string) => void,
  opts: { maxTokens?: number; system?: string } = {},
): Promise<string> {
  if (!ctx) throw new Error('Model yüklü değil.');
  set({ status: 'generating' });
  // Cevap üretilirken ekran kapanmasın; bitince kilidi bırak (arka plandaysa hata yutulur).
  activateKeepAwakeAsync('llm').catch(() => {});
  let acc = '';
  try {
    const res = await ctx.completion(
      {
        messages: [{ role: 'system', content: opts.system ?? SYSTEM_PROMPT }, ...history],
        n_predict: opts.maxTokens ?? 768,
        temperature: 0.7,
        top_p: 0.8,
        top_k: 20,
        min_p: 0,
        jinja: true,
        enable_thinking: false, // Qwen3: düşünme modu kapalı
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
    log('cevap bitti', JSON.stringify({ tps, tokens: res.timings?.predicted_n, promptTps: res.timings?.prompt_per_second, stopped: res.interrupted }));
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
