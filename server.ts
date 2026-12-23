import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { buildZipBuffer, BUNDLE_FILES } from "./server/zipBundle.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-3.5-flash-lite";

const NISHI_SYSTEM_INSTRUCTION = [
  "You are Nishi, a warm, intelligent, and fast AI chatbot.",
  "Give accurate, direct, and appropriate answers to every question the user asks.",
  "Start with the answer immediately and keep it concise and easy to read.",
  "Use short paragraphs, crisp bullet points, or clean code blocks when helpful.",
].join(" ");

interface IncomingMessage {
  role: "user" | "assistant";
  text: string;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function formatFriendlyError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        "GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.",
    };
  }
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || status === 403) {
    return {
      status: 403,
      message:
        "The API key was rejected. Please verify your GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached. Please wait a moment and try again, or check your key in Settings > Secrets.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw || "Something went wrong while asking Nishi.",
  };
}

function buildInput(message: string, history: IncomingMessage[]) {
  const sanitized = history
    .filter(
      (item): item is IncomingMessage =>
        Boolean(item) &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .slice(-10);

  if (sanitized.length === 0) {
    return message;
  }

  return [
    ...sanitized.map((item) =>
      item.role === "user"
        ? { type: "user_input" as const, content: [{ type: "text" as const, text: item.text }] }
        : { type: "model_output" as const, content: [{ type: "text" as const, text: item.text }] }
    ),
    { type: "user_input" as const, content: [{ type: "text" as const, text: message }] },
  ];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/export-files", (_req, res) => {
    res.json({ files: BUNDLE_FILES });
  });

  app.get("/api/export-zip", async (_req, res) => {
    try {
      const zipBuffer = await buildZipBuffer();
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="nishi-chatbot.zip"'
      );
      res.setHeader("Content-Length", String(zipBuffer.length));
      res.end(zipBuffer);
    } catch (err) {
      console.error("Zip generation failed:", err);
      res.status(500).json({ error: "Failed to build the ZIP archive." });
    }
  });

  app.post("/api/chat", async (req, res) => {
    const rawMessage = req.body?.message;
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

    if (typeof rawMessage !== "string" || rawMessage.trim().length === 0) {
      res.status(400).json({ error: "Please enter a question for Nishi." });
      return;
    }

    const message = rawMessage.trim().slice(0, 8000);

    if (!process.env.GEMINI_API_KEY) {
      const formatted = formatFriendlyError(new Error("Missing GEMINI_API_KEY"));
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    try {
      const stream = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: NISHI_SYSTEM_INSTRUCTION,
        input: buildInput(message, rawHistory),
        generation_config: { thinking_level: "minimal" },
        stream: true,
        store: false,
      });

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      let emittedAny = false;
      for await (const event of stream) {
        if (controller.signal.aborted) break;
        if (
          event.event_type === "step.delta" &&
          event.delta.type === "text" &&
          event.delta.text
        ) {
          emittedAny = true;
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }

      if (!controller.signal.aborted) {
        if (!emittedAny) {
          res.write(
            `data: ${JSON.stringify({ error: "Nishi did not receive any response text. Please try again." })}\n\n`
          );
        } else {
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        }
        res.end();
      }
    } catch (err) {
      if (controller.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }
      console.error("Gemini chat error:", err);
      const formatted = formatFriendlyError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    const srcAssets = path.resolve(__dirname, "dist/src/assets");
    if (fs.existsSync(srcAssets)) {
      app.use("/src/assets", express.static(srcAssets));
    }
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nishi listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start Nishi server:", err);
  process.exit(1);
});
