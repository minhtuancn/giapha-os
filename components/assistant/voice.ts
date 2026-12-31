/**
 * Speaking instead of typing. Two ways: the browser's own recognition (Chrome, Edge, Safari),
 * which sends the voice to Google or Apple, and TinyASR on the device, where the voice stays,
 * for Vietnamese, after a download of about 38 MB the first time.
 */
export type Engine = "browser" | "device";

/** Where TinyASR lives on this site: fetched at build time, its folder named for the version. */
const DEVICE_BASE = "/tinyasr/c2e03f2/";

export interface Heard {
  /** All that was heard since the start, the words still being heard at the end. */
  text: string;
  final: boolean;
}
export interface Hooks {
  onText: (heard: Heard) => void;
  /** The model comes down the first time: how much of it has come. */
  onProgress?: (got: number, total: number) => void;
  /** Listening has started: the microphone is open and the model ready. */
  onListening?: () => void;
  onEnd: (problem?: "denied" | "unavailable" | "failed") => void;
}
export interface Listening {
  stop: () => void;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionClass = new () => Recognition;

const browserClass = (): RecognitionClass | null => {
  if (typeof window === "undefined") return null;
  const found = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return found.SpeechRecognition ?? found.webkitSpeechRecognition ?? null;
};

/** The ways this browser can listen, for the language of the page. */
export function enginesHere(locale: string): Engine[] {
  if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) return browserClass() ? ["browser"] : [];
  const device = locale === "vi" && typeof WebAssembly === "object" && typeof AudioWorkletNode === "function" && typeof DecompressionStream === "function";
  return [...(browserClass() ? (["browser"] as const) : []), ...(device ? (["device"] as const) : [])];
}

const BROWSER_LANG: Record<string, string> = { vi: "vi-VN", en: "en-US", zh: "zh-CN" };

/** Words are joined with a space, except a word that says it belongs to the one before. */
export const wordsToText = (words: Array<{ text: string; join?: boolean }>) =>
  words.map((word, index) => (word.text === "\n" || word.text === "\n\n" ? word.text : `${index && !word.join ? " " : ""}${word.text}`)).join("");

function listenInBrowser(locale: string, hooks: Hooks): Listening {
  const Class = browserClass();
  if (!Class) {
    hooks.onEnd("unavailable");
    return { stop: () => undefined };
  }
  const recognition = new Class();
  recognition.lang = BROWSER_LANG[locale] ?? "vi-VN";
  recognition.continuous = true;
  recognition.interimResults = true;
  let problem: "denied" | "failed" | undefined;
  recognition.onstart = () => hooks.onListening?.();
  recognition.onresult = (event) => {
    let done = "";
    let still = "";
    for (let index = 0; index < event.results.length; index++) {
      const result = event.results[index];
      if (result.isFinal) done += result[0].transcript;
      else still += result[0].transcript;
    }
    hooks.onText({ text: `${done}${still}`.replace(/\s+/g, " ").trim(), final: !still });
  };
  recognition.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") problem = "denied";
    else if (event.error !== "no-speech" && event.error !== "aborted") problem = "failed";
  };
  recognition.onend = () => hooks.onEnd(problem);
  try {
    recognition.start();
  } catch {
    hooks.onEnd("failed");
  }
  return { stop: () => recognition.stop() };
}

/** One engine for the page: the model loads once, however often one speaks. */
let engine: Promise<Worker> | null = null;
function deviceEngine(onProgress: Hooks["onProgress"]): Promise<Worker> {
  engine ??= new Promise<Worker>((resolve, reject) => {
    const worker = new Worker("/tinyasr/worker.js");
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") onProgress?.(data.got, data.total);
      else if (data.type === "ready") resolve(worker);
      else if (data.type === "error") reject(new Error(data.text));
    };
    worker.onerror = () => reject(new Error("worker"));
    worker.postMessage({ type: "init", base: DEVICE_BASE });
  }).catch((error) => {
    engine = null;
    throw error;
  });
  return engine;
}

async function openMic(raw: boolean, onChunk: (chunk: Float32Array) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: raw ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false } : true });
  let context: AudioContext | null = null;
  const close = () => {
    stream.getTracks().forEach((track) => track.stop());
    void context?.close();
  };
  try {
    context = new AudioContext();
    await context.audioWorklet.addModule("/tinyasr/mic.js");
    const node = new AudioWorkletNode(context, "tinyasr-mic");
    node.port.onmessage = ({ data }) => onChunk(data as Float32Array);
    context.createMediaStreamSource(stream).connect(node);
    if (context.state === "suspended") await context.resume();
  } catch (error) {
    // The microphone was opened: it is closed again, or it would go on hearing.
    close();
    throw error;
  }
  return { close };
}

async function listenOnDevice(hooks: Hooks): Promise<Listening> {
  let stopped = false;
  let mic: { close: () => void } | null = null;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    mic?.close();
    void engine?.then((worker) => worker.postMessage({ type: "stop" }));
  };
  void (async () => {
    let worker: Worker;
    try {
      worker = await deviceEngine(hooks.onProgress);
    } catch {
      return hooks.onEnd("unavailable");
    }
    if (stopped) return hooks.onEnd();
    const committed: Array<{ text: string; join?: boolean }> = [];
    let open: typeof committed = [];
    worker.onmessage = ({ data }) => {
      if (data.type === "events") {
        for (const event of data.ev as Array<{ type: string; words?: typeof committed; open?: typeof committed; tail?: typeof committed }>) {
          if (event.type === "commit") {
            committed.push(...(event.words ?? []));
            open = [];
          } else if (event.type === "replace") {
            committed.splice(0, committed.length, ...(event.words ?? []));
            open = [];
          } else if (event.type === "partial") open = [...(event.open ?? []), ...(event.tail ?? [])];
        }
        hooks.onText({ text: wordsToText([...committed, ...open]).trim(), final: open.length === 0 });
      } else if (data.type === "stopped") hooks.onEnd();
      else if (data.type === "error") hooks.onEnd("failed");
    };
    worker.postMessage({ type: "start", lang: "vi" });
    // The model was taught on the voice as it comes; some microphones give only silence that way, and then the browser's own care is asked for.
    let peak = 0;
    let heard = 0;
    let raw = true;
    const onChunk = (chunk: Float32Array) => {
      if (stopped) return;
      for (const value of chunk) peak = Math.max(peak, Math.abs(value));
      heard += chunk.length;
      if (raw && heard >= 2 * 16000 && peak < 0.001) {
        raw = false;
        mic?.close();
        void openMic(false, onChunk).then((opened) => (stopped ? opened.close() : (mic = opened)));
      }
      worker.postMessage({ type: "audio", x: chunk }, [chunk.buffer]);
    };
    try {
      mic = await openMic(true, onChunk);
      if (stopped) mic.close();
      else hooks.onListening?.();
    } catch (error) {
      stopped = true;
      worker.postMessage({ type: "stop" });
      hooks.onEnd(error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "failed");
    }
  })();
  return { stop };
}

/** Listens until stopped; what is heard comes to `onText` as it is heard. */
export function listen(how: Engine, locale: string, hooks: Hooks): Promise<Listening> {
  return how === "device" ? listenOnDevice(hooks) : Promise.resolve(listenInBrowser(locale, hooks));
}
