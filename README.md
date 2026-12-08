# Pixel Atelier

A Next.js app where the model is a pixel artist. It has exactly two OpenUI components and paints whatever you ask, pixel by pixel, through OpenUI Gateway.

- `Canvas(width, height, pixels)` – a blank grid (width = length, height = breadth)
- `Pixel(x, y, color)` – one square at column x, row y, in a hex color

## Run

```bash
pnpm install
pnpm dev   # http://localhost:3360
```

Create `.env.local` first:

```bash
THESYS_API_KEY=sk-th-...                 # from console.thesys.dev/keys, server only
OPENUI_MODEL=google/gemini-3.6-flash-free  # optional fallback model
```

The page picks the model from its dropdown. Fast, non-thinking models work best: a drawing is hundreds of `Pixel(...)` calls.

## How it works

1. `src/lib/library.tsx` defines the two components; `src/lib/prompt.ts` holds the artist rules.
2. `POST /api/draw` turns the library into a Gateway config with `generateSystemPrompt({ cloud: true, library, promptOptions })` and streams `chat.completions` from `https://api.thesys.dev/v1`.
3. The page feeds the streamed OpenUI Lang into `<Renderer>`, so each `Pixel(...)` appears as it arrives.

The last drawing is sent back with each request, so "make the sky orange" edits it.
