// Speech recognition on the device, for the assistant: the voice never leaves it.
// Adapted from the web page of TinyASR, https://github.com/dkaraush/tinyasr (Apache License 2.0);
// its files are fetched at build time by scripts/fetch-tinyasr.sh, with their licence beside them.
// One thread, so the site needs no cross-origin isolation.
"use strict";
const STORE = "tinyasr-c2e03f2";
const BEAM = 1;
let x = null, MEM = null, models = 0, session = 0;
const mem = () => new Uint8Array(MEM.buffer);
function str(p) { if (!p) return null; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); }
function put(b) { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return [p, b.length]; }
function cstr(s) { return put(new TextEncoder().encode(s + "\0")); }
function free([p, n]) { x.tinyasr_dealloc(p, n); }
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }
}
function failed(err, size) { const e = str(err); x.tinyasr_dealloc(err, size); return e; }

/** A file of the model, kept on the device after the first time; with how much of it has come. */
async function bytes(url, tell) {
  const store = typeof caches === "undefined" ? null : await caches.open(STORE).catch(() => null);
  let response = store && (await store.match(url));
  if (!response) {
    const fetched = await fetch(url);
    if (!fetched.ok) throw new Error(url + ": " + fetched.status);
    const total = Number(fetched.headers.get("content-length")) || 0, reader = fetched.body.getReader(), parts = [];
    let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; tell(got, total); }
    const whole = new Blob(parts);
    if (store) await store.put(url, new Response(whole)).catch(() => undefined);
    return gunzip(await whole.arrayBuffer());
  }
  return gunzip(await response.arrayBuffer());
}
async function gunzip(buf) {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

async function start(base) {
  const sizes = {};
  const tell = (name) => (got, total) => { sizes[name] = [got, total]; let g = 0, t = 0; for (const [a, b] of Object.values(sizes)) { g += a; t += b; } postMessage({ type: "progress", got: g, total: t }); };
  const relaxed = await fetch(base + "tinyasr-relaxed.wasm").then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  const wasm = relaxed && WebAssembly.validate(relaxed) ? relaxed : await bytes(base + "tinyasr.wasm", tell("wasm"));
  const [vad, para, model] = await Promise.all([bytes(base + "silero_vad.onnx.gz", tell("vad")), bytes(base + "tinypar.tpar.gz", tell("para")).catch(() => null), bytes(base + "vi.tzf.gz", tell("model"))]);
  x = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env: { now: () => performance.now() / 1000 } }).exports;
  MEM = x.memory;
  const a = put(new Uint8Array(model)), v = put(new Uint8Array(vad)), err = x.tinyasr_alloc(256);
  models = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a); free(v);
  const why = failed(err, 256);
  if (!models) throw new Error(why || "the model did not load");
  if (para) {
    const p = put(new Uint8Array(para)), e = x.tinyasr_alloc(256);
    x.tinyasr_set_para(models, p[0], p[1], e, 256);
    free(p); x.tinyasr_dealloc(e, 256);
  }
}

function finish() {
  if (!session) return;
  postMessage({ type: "events", ev: JSON.parse(str(x.tinyasr_session_finish(session))) });
  x.tinyasr_session_free(session);
  session = 0;
}

onmessage = async (event) => {
  const m = event.data;
  try {
    if (m.type === "init") {
      await start(m.base);
      postMessage({ type: "ready" });
    } else if (m.type === "start") {
      finish();
      const l = cstr(m.lang || "vi"), err = x.tinyasr_alloc(512);
      mem()[err] = 0;
      session = x.tinyasr_session_new(models, l[0], x.tinyasr_clock(), BEAM, 0, err, 512);
      free(l);
      const why = failed(err, 512);
      if (!session) throw new Error(why || "could not start");
    } else if (m.type === "audio") {
      if (session) postMessage({ type: "events", ev: JSON.parse(str(withPcm(m.x, (p) => x.tinyasr_session_push(session, p, m.x.length)))) });
    } else if (m.type === "stop") {
      finish();
      postMessage({ type: "stopped" });
    }
  } catch (err) {
    postMessage({ type: "error", text: String((err && err.message) || err) });
  }
};
