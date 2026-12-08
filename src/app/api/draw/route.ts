import OpenAI from "openai";
import { generateSystemPrompt } from "@openuidev/lang-core";
import { library } from "@/lib/library";
import { promptOptions } from "@/lib/prompt";

// Gateway builds the real prompt from this config block and validates output against the same spec.
const instructions = generateSystemPrompt({
  cloud: true,
  library: library.toSpec(),
  promptOptions,
});

type Turn = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  if (!process.env.THESYS_API_KEY) {
    return Response.json({ error: "Set THESYS_API_KEY in .env.local" }, { status: 500 });
  }
  const { messages, model } = (await req.json()) as { messages: Turn[]; model?: string };
  const gateway = new OpenAI({
    apiKey: process.env.THESYS_API_KEY,
    baseURL: process.env.THESYS_BASE_URL ?? "https://api.thesys.dev/v1",
  });

  let completion;
  try {
    completion = await gateway.chat.completions.create(
      {
        model: model || process.env.OPENUI_MODEL || "google/gemini-3.6-flash-free",
        messages: [{ role: "system", content: instructions }, ...messages],
        stream: true,
        reasoning_effort: "low"
      },
      { signal: req.signal },
    );
  } catch (err) {
    const status = err instanceof OpenAI.APIError ? (err.status ?? 502) : 502;
    return Response.json({ error: (err as Error).message }, { status });
  }

  // Forward only the OpenUI Lang text so the browser can feed it straight to <Renderer>.
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content;
          if (text) controller.enqueue(encoder.encode(text));
        }
      } catch (err) {
        if (!req.signal.aborted) controller.error(err);
        return;
      }
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
