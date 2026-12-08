"use client";

import { useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { library } from "@/lib/library";

type Drawing = { id: number; prompt: string; code: string };

const MODELS = [
  "google/gemini-3.6-flash-free",
  "google/gemini-4-neon-free",
  "openai/gpt-5.5",
  "anthropic/claude-sonnet-5.5",
];

const IDEAS = [
  "A red mushroom with white spots",
  "A cat face, 24×24",
  "Sunset over the sea",
  "A tiny rocket blasting off",
  "A strawberry",
  "Mount Fuji at night, 32×20",
];

// Reads the stream text back into pixels for the stats line and PNG export.
function parse(code: string) {
  const size = code.match(/Canvas\(\s*(\d+)\s*,\s*(\d+)/);
  const pixels = [...code.matchAll(/Pixel\(\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*"([^"]+)"\s*\)/g)].map(
    (m) => ({ x: +m[1], y: +m[2], color: m[3] }),
  );
  return { width: size ? +size[1] : 0, height: size ? +size[2] : 0, pixels };
}

export default function Studio() {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [current, setCurrent] = useState<Drawing | null>(null);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState(MODELS[0]);
  const [painting, setPainting] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);

  async function draw(text: string) {
    const ask = text.trim();
    if (!ask || painting) return;
    setPrompt("");
    setError("");
    setPainting(true);

    // The artist sees the last drawing, so "make it blue" edits it.
    const previous = current?.code
      ? [
          { role: "user", content: current.prompt },
          { role: "assistant", content: current.code },
        ]
      : [];
    const drawing: Drawing = { id: Date.now(), prompt: ask, code: "" };
    setCurrent(drawing);

    const controller = new AbortController();
    abort.current = controller;
    try {
      const res = await fetch("/api/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [...previous, { role: "user", content: ask }] }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `The artist couldn't start (${res.status})`);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        drawing.code += value;
        setCurrent({ ...drawing });
      }
    } catch (err) {
      if (!controller.signal.aborted) setError((err as Error).message);
    } finally {
      setPainting(false);
      abort.current = null;
      if (drawing.code) setDrawings((all) => [{ ...drawing }, ...all]);
    }
  }

  function download() {
    if (!current) return;
    const { width, height, pixels } = parse(current.code);
    const scale = 16;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d")!;
    for (const p of pixels) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * scale, p.y * scale, scale, scale);
    }
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${current.prompt.slice(0, 40).replace(/\W+/g, "-").toLowerCase() || "pixel-art"}.png`;
    a.click();
  }

  const stats = current ? parse(current.code) : null;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
          Pixel Atelier
        </div>
        <label className="model">
          Artist model
          <select value={model} onChange={(e) => setModel(e.target.value)} disabled={painting}>
            {MODELS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </header>

      <main className="studio">
        <section className="stage">
          <div className="easel">
            {current?.code ? (
              <Renderer response={current.code} library={library} isStreaming={painting} />
            ) : (
              <div className="empty">
                <p className="empty-title">{painting ? "Picking up the brush…" : "A blank canvas"}</p>
                <p>Describe anything and the artist paints it, one pixel at a time.</p>
              </div>
            )}
          </div>

          <div className="meta">
            {current ? (
              <>
                <span className="caption">“{current.prompt}”</span>
                <span className="stat">
                  {stats?.width ? `${stats.width}×${stats.height}` : "—"} · {stats?.pixels.length ?? 0} pixels
                  {painting && <span className="live">painting</span>}
                </span>
              </>
            ) : (
              <span className="caption muted">No drawing yet</span>
            )}
          </div>
          {error && <p className="error">{error}</p>}
        </section>

        <aside className="panel">
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              draw(prompt);
            }}
          >
            <label htmlFor="ask">What should the artist draw?</label>
            <textarea
              id="ask"
              rows={3}
              value={prompt}
              placeholder={current ? "Draw something new, or ask for a change: “make the sky orange”" : "A lighthouse on a cliff"}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  draw(prompt);
                }
              }}
            />
            <div className="actions">
              {painting ? (
                <button type="button" className="secondary" onClick={() => abort.current?.abort()}>
                  Stop
                </button>
              ) : (
                <button type="submit" disabled={!prompt.trim()}>
                  Paint
                </button>
              )}
              <button type="button" className="secondary" onClick={download} disabled={painting || !stats?.pixels.length}>
                Download PNG
              </button>
            </div>
          </form>

          <div className="ideas">
            <h2>Try</h2>
            {IDEAS.map((idea) => (
              <button key={idea} className="chip" onClick={() => draw(idea)} disabled={painting}>
                {idea}
              </button>
            ))}
          </div>

          <div className="gallery">
            <h2>Gallery</h2>
            {drawings.length === 0 && <p className="muted">Finished drawings land here.</p>}
            <div className="thumbs">
              {drawings.map((d) => (
                <button
                  key={d.id}
                  className={`thumb ${current?.id === d.id ? "active" : ""}`}
                  title={d.prompt}
                  onClick={() => !painting && setCurrent(d)}
                >
                  <Renderer response={d.code} library={library} />
                </button>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
