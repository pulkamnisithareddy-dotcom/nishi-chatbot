import JSZip from "jszip";

export interface BundleFile {
  path: string;
  language: "html" | "css" | "java" | "javascript" | "markdown" | "env";
  description: string;
  content: string;
}

const INDEX_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nishi — AI Chatbot</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">N</span>
        <span class="brand-name">Nishi</span>
      </div>
      <button type="button" id="newChatBtn" class="btn-secondary">New chat</button>
    </header>

    <main class="chat-viewport" id="chatViewport" aria-live="polite">
      <section class="welcome" id="welcomeState">
        <div class="welcome-avatar" aria-hidden="true">N</div>
        <h1>Ask Nishi anything</h1>
        <p>Clear, thoughtful answers powered by Gemini.</p>
        <div class="starter-grid">
          <button type="button" class="starter-btn" data-prompt="Explain how HTTP works in simple steps.">
            Explain how HTTP works in simple steps.
          </button>
          <button type="button" class="starter-btn" data-prompt="Write a Java method to reverse a string safely.">
            Write a Java method to reverse a string safely.
          </button>
          <button type="button" class="starter-btn" data-prompt="Plan a 3-day beginner study schedule for HTML and CSS.">
            Plan a 3-day study schedule for HTML and CSS.
          </button>
          <button type="button" class="starter-btn" data-prompt="Give me five healthy quick dinner ideas.">
            Give me five healthy quick dinner ideas.
          </button>
        </div>
      </section>

      <div class="messages" id="messages" hidden></div>
    </main>

    <footer class="composer-wrap">
      <p class="error-banner" id="errorBanner" role="alert" hidden></p>
      <form class="composer" id="chatForm" autocomplete="off">
        <label for="questionInput" class="sr-only">Ask Nishi a question</label>
        <textarea
          id="questionInput"
          rows="1"
          placeholder="Type your question for Nishi..."
          required
        ></textarea>
        <button type="submit" id="sendBtn" class="btn-send">Send</button>
      </form>
      <p class="composer-hint">Press Enter to send · Shift+Enter for a new line</p>
    </footer>
  </div>

  <script src="app.js"></script>
</body>
</html>
`;

const STYLES_CSS = `:root {
  /* Yellow theme */
  --yellow-canvas: #FFF9DB;
  --yellow-bar: #FFE985;
  --yellow-border: #E5C64C;

  /* Pink bot (Nishi) */
  --pink-surface: #FFD6E7;
  --pink-border: #EB8DB6;
  --pink-accent: #C92A76;

  /* Sky blue text */
  --sky-text: #075985;
  --sky-strong: #0C4A6E;
  --sky-muted: #0369A1;
  --sky-ring: #0EA5E9;

  /* Orange user questions */
  --orange-surface: #FFE5C6;
  --orange-border: #F58A29;
  --orange-text: #9A3412;
  --orange-button: #C2410C;
  --orange-button-hover: #A83509;

  --radius: 14px;
  --max-width: 820px;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  height: 100%;
  margin: 0;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  background-color: var(--yellow-canvas);
  color: var(--sky-text);
  line-height: 1.55;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

.app-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  background-color: var(--yellow-bar);
  border-bottom: 1px solid var(--yellow-border);
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.brand-mark {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background-color: var(--pink-accent);
  color: #FFFFFF;
  font-weight: 700;
}

.brand-name {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--sky-strong);
}

.btn-secondary {
  padding: 0.45rem 0.9rem;
  border: 1px solid var(--pink-border);
  border-radius: 9px;
  background-color: var(--pink-surface);
  color: var(--sky-strong);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-secondary:hover {
  background-color: #FFC4DD;
}

.btn-secondary:focus-visible,
.btn-send:focus-visible,
.starter-btn:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--sky-ring);
  outline-offset: 2px;
}

.chat-viewport {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem 1rem;
}

.welcome {
  max-width: 680px;
  margin: 2.5rem auto 0;
  text-align: center;
}

.welcome-avatar {
  width: 64px;
  height: 64px;
  margin: 0 auto 1rem;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background-color: var(--pink-surface);
  border: 2px solid var(--pink-border);
  color: var(--pink-accent);
  font-size: 1.75rem;
  font-weight: 700;
}

.welcome h1 {
  margin: 0 0 0.4rem;
  font-size: 2rem;
  color: var(--sky-strong);
}

.welcome p {
  margin: 0 0 1.75rem;
  color: var(--sky-muted);
}

.starter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
}

.starter-btn {
  padding: 0.9rem 1rem;
  border: 1px solid var(--pink-border);
  border-radius: 12px;
  background-color: var(--pink-surface);
  color: var(--sky-text);
  text-align: left;
  font-size: 0.92rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.starter-btn:hover {
  background-color: #FFC4DD;
}

.messages {
  max-width: var(--max-width);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.msg-row {
  display: flex;
}

.msg-row.user {
  justify-content: flex-end;
}

.msg-row.bot {
  justify-content: flex-start;
}

.bubble {
  max-width: min(82%, 640px);
  padding: 0.85rem 1.05rem;
  border-radius: var(--radius);
  white-space: pre-wrap;
  word-wrap: break-word;
}

.bubble.user {
  background-color: var(--orange-surface);
  border: 1px solid var(--orange-border);
  color: var(--orange-text);
  font-weight: 500;
}

.bubble.bot {
  background-color: var(--pink-surface);
  border: 1px solid var(--pink-border);
  color: var(--sky-text);
}

.bubble-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.3rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.bubble.user .bubble-meta {
  color: var(--orange-button);
}

.bubble.bot .bubble-meta {
  color: var(--pink-accent);
}

.copy-btn {
  border: none;
  background: transparent;
  color: var(--sky-muted);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.copy-btn:hover {
  text-decoration: underline;
}

.composer-wrap {
  padding: 0.75rem 1rem 1rem;
  background-color: var(--yellow-bar);
  border-top: 1px solid var(--yellow-border);
}

.error-banner {
  max-width: var(--max-width);
  margin: 0 auto 0.6rem;
  padding: 0.6rem 0.9rem;
  border: 1px solid #F87171;
  border-radius: 10px;
  background-color: #FEE2E2;
  color: #991B1B;
  font-size: 0.9rem;
}

.composer {
  max-width: var(--max-width);
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
  padding: 0.5rem;
  border: 1px solid var(--orange-border);
  border-radius: 14px;
  background-color: #FFFDF2;
}

textarea {
  flex: 1;
  resize: none;
  border: none;
  background: transparent;
  color: var(--orange-text);
  font-family: inherit;
  font-size: 0.98rem;
  line-height: 1.45;
  padding: 0.45rem 0.6rem;
  max-height: 160px;
}

textarea::placeholder {
  color: #B45309;
  opacity: 0.75;
}

.btn-send {
  padding: 0.6rem 1.2rem;
  border: none;
  border-radius: 10px;
  background-color: var(--orange-button);
  color: #FFFFFF;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-send:hover:not(:disabled) {
  background-color: var(--orange-button-hover);
}

.btn-send:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.composer-hint {
  max-width: var(--max-width);
  margin: 0.45rem auto 0;
  text-align: center;
  font-size: 0.78rem;
  color: var(--sky-muted);
}

@media (max-width: 600px) {
  .bubble {
    max-width: 92%;
  }

  .welcome h1 {
    font-size: 1.65rem;
  }
}
`;

const APP_JS = `(function () {
  "use strict";

  const chatViewport = document.getElementById("chatViewport");
  const welcomeState = document.getElementById("welcomeState");
  const messagesEl = document.getElementById("messages");
  const chatForm = document.getElementById("chatForm");
  const questionInput = document.getElementById("questionInput");
  const sendBtn = document.getElementById("sendBtn");
  const newChatBtn = document.getElementById("newChatBtn");
  const errorBanner = document.getElementById("errorBanner");

  /** @type {Array<{role: "user" | "assistant", text: string}>} */
  let history = [];
  let isBusy = false;

  function showError(message) {
    errorBanner.textContent = message;
    errorBanner.hidden = false;
  }

  function clearError() {
    errorBanner.textContent = "";
    errorBanner.hidden = true;
  }

  function scrollToBottom() {
    chatViewport.scrollTop = chatViewport.scrollHeight;
  }

  function autoResize() {
    questionInput.style.height = "auto";
    questionInput.style.height = Math.min(questionInput.scrollHeight, 160) + "px";
  }

  function renderMessage(role, text) {
    welcomeState.hidden = true;
    messagesEl.hidden = false;

    const row = document.createElement("div");
    row.className = "msg-row " + (role === "user" ? "user" : "bot");

    const bubble = document.createElement("article");
    bubble.className = "bubble " + (role === "user" ? "user" : "bot");

    const meta = document.createElement("div");
    meta.className = "bubble-meta";

    const author = document.createElement("span");
    author.textContent = role === "user" ? "You" : "Nishi";
    meta.appendChild(author);

    if (role === "bot") {
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "copy-btn";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", function () {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(body.textContent || "").then(function () {
          copyBtn.textContent = "Copied";
          setTimeout(function () {
            copyBtn.textContent = "Copy";
          }, 1500);
        });
      });
      meta.appendChild(copyBtn);
    }

    const body = document.createElement("div");
    body.textContent = text;

    bubble.appendChild(meta);
    bubble.appendChild(body);
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollToBottom();
    return body;
  }

  async function askNishi(question) {
    const trimmed = question.trim();
    if (!trimmed || isBusy) return;

    clearError();
    isBusy = true;
    sendBtn.disabled = true;
    sendBtn.textContent = "Thinking...";

    renderMessage("user", trimmed);
    const botBody = renderMessage("bot", "Thinking...");
    history.push({ role: "user", text: trimmed });

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: history.slice(0, -1),
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || "Failed to get a response from Nishi.");
      }

      const reply = (data.reply || "").trim() || "I did not receive a text reply.";
      botBody.textContent = reply;
      history.push({ role: "assistant", text: reply });
    } catch (err) {
      botBody.textContent = "Could not load an answer.";
      history.pop();
      showError(err instanceof Error ? err.message : "Network error while contacting server.");
    } finally {
      isBusy = false;
      sendBtn.disabled = false;
      sendBtn.textContent = "Send";
      scrollToBottom();
      questionInput.focus();
    }
  }

  chatForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const value = questionInput.value;
    questionInput.value = "";
    autoResize();
    askNishi(value);
  });

  questionInput.addEventListener("input", autoResize);

  questionInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      chatForm.requestSubmit();
    }
  });

  newChatBtn.addEventListener("click", function () {
    history = [];
    messagesEl.textContent = "";
    messagesEl.hidden = true;
    welcomeState.hidden = false;
    clearError();
    questionInput.value = "";
    autoResize();
    questionInput.focus();
  });

  document.querySelectorAll(".starter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const prompt = btn.getAttribute("data-prompt");
      if (prompt) askNishi(prompt);
    });
  });
})();
`;

const NISHI_SERVER_JAVA = `import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.Map;

/**
 * Nishi AI Chatbot Backend (Java 17+, zero external dependencies).
 *
 * Requires GEMINI_API_KEY in your environment variables.
 * Run from the backend/ directory:
 *   javac NishiServer.java && java NishiServer
 */
public class NishiServer {

    private static final String MODEL = "gemini-3.5-flash-lite";
    private static final String GEMINI_ENDPOINT =
            "https://generativelanguage.googleapis.com/v1beta/interactions";
    private static final String SYSTEM_INSTRUCTION =
            "You are Nishi, a warm, clear, and helpful AI chatbot. "
          + "Give accurate, concise, and appropriate answers to every question. "
          + "Use simple formatting when explaining steps or code.";

    private static final Map<String, String> MIME_TYPES = Map.of(
            ".html", "text/html; charset=utf-8",
            ".css", "text/css; charset=utf-8",
            ".js", "application/javascript; charset=utf-8",
            ".json", "application/json; charset=utf-8",
            ".svg", "image/svg+xml"
    );

    private static final HttpClient HTTP_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    public static void main(String[] args) throws IOException {
        int port = parsePort(System.getenv("PORT"), 8080);
        Path frontendDir = Paths.get("../frontend").toAbsolutePath().normalize();

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/chat", NishiServer::handleChat);
        server.createContext("/api/health", exchange ->
                sendJson(exchange, 200, "{\\"ok\\":true}"));
        server.createContext("/", exchange -> serveStatic(exchange, frontendDir));

        server.setExecutor(null);
        server.start();
        System.out.println("Nishi server running at http://localhost:" + port);
    }

    private static void handleChat(HttpExchange exchange) throws IOException {
        if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, "{\\"error\\":\\"Method not allowed.\\"}");
            return;
        }

        String apiKey = System.getenv("GEMINI_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            sendJson(exchange, 500,
                    "{\\"error\\":\\"GEMINI_API_KEY environment variable is not set.\\"}");
            return;
        }

        String body;
        try (InputStream in = exchange.getRequestBody()) {
            body = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }

        String message = extractJsonString(body, "message");
        if (message == null || message.isBlank()) {
            sendJson(exchange, 400, "{\\"error\\":\\"Please enter a question.\\"}");
            return;
        }

        String payload = "{"
                + "\\"model\\":\\"" + MODEL + "\\","
                + "\\"system_instruction\\":\\"" + escapeJson(SYSTEM_INSTRUCTION) + "\\","
                + "\\"input\\":\\"" + escapeJson(message.trim()) + "\\","
                + "\\"generation_config\\":{\\"thinking_level\\":\\"minimal\\"},"
                + "\\"store\\":false"
                + "}";

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(GEMINI_ENDPOINT))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "application/json")
                    .header("x-goog-api-key", apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response =
                    HTTP_CLIENT.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String upstreamError = extractJsonString(response.body(), "message");
                String safeMsg = upstreamError != null
                        ? upstreamError
                        : "Gemini API returned HTTP " + response.statusCode();
                sendJson(exchange, response.statusCode(),
                        "{\\"error\\":\\"" + escapeJson(safeMsg) + "\\"}");
                return;
            }

            String reply = extractJsonString(response.body(), "output_text");
            if (reply == null || reply.isBlank()) {
                reply = extractLastModelText(response.body());
            }
            if (reply == null || reply.isBlank()) {
                sendJson(exchange, 502, "{\\"error\\":\\"No reply text returned by Gemini.\\"}");
                return;
            }

            sendJson(exchange, 200, "{\\"reply\\":\\"" + escapeJson(reply) + "\\"}");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            sendJson(exchange, 500, "{\\"error\\":\\"Request was interrupted.\\"}");
        } catch (Exception e) {
            sendJson(exchange, 502,
                    "{\\"error\\":\\"" + escapeJson("Failed to reach Gemini API: " + e.getMessage()) + "\\"}");
        }
    }

    private static void serveStatic(HttpExchange exchange, Path frontendDir) throws IOException {
        if (!"GET".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, "{\\"error\\":\\"Method not allowed.\\"}");
            return;
        }

        String rawPath = exchange.getRequestURI().getPath();
        String relPath = ("/".equals(rawPath) || rawPath.isBlank()) ? "index.html" : rawPath.substring(1);
        Path target = frontendDir.resolve(relPath).normalize();

        if (!target.startsWith(frontendDir) || !Files.isRegularFile(target)) {
            byte[] notFound = "Not found".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(404, notFound.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(notFound);
            }
            return;
        }

        String filename = target.getFileName().toString();
        int dot = filename.lastIndexOf('.');
        String ext = dot >= 0 ? filename.substring(dot) : "";
        String contentType = MIME_TYPES.getOrDefault(ext, "application/octet-stream");

        byte[] bytes = Files.readAllBytes(target);
        exchange.getResponseHeaders().set("Content-Type", contentType);
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static int parsePort(String value, int fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return Integer.parseInt(value.trim());
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    private static String escapeJson(String value) {
        StringBuilder sb = new StringBuilder(value.length() + 16);
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '\\\\' -> sb.append("\\\\\\\\");
                case '"' -> sb.append("\\\\\\"");
                case '\\n' -> sb.append("\\\\n");
                case '\\r' -> sb.append("\\\\r");
                case '\\t' -> sb.append("\\\\t");
                default -> {
                    if (c < 0x20) {
                        sb.append(String.format("\\\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
                }
            }
        }
        return sb.toString();
    }

    private static String extractJsonString(String json, String key) {
        String token = "\\"" + key + "\\"";
        int idx = json.indexOf(token);
        if (idx < 0) return null;

        int colon = json.indexOf(':', idx + token.length());
        if (colon < 0) return null;

        int i = colon + 1;
        while (i < json.length() && Character.isWhitespace(json.charAt(i))) i++;
        if (i >= json.length() || json.charAt(i) != '"') return null;

        return readJsonString(json, i + 1);
    }

    private static String extractLastModelText(String json) {
        String marker = "\\"text\\"";
        int idx = json.lastIndexOf(marker);
        if (idx < 0) return null;
        int colon = json.indexOf(':', idx + marker.length());
        if (colon < 0) return null;
        int i = colon + 1;
        while (i < json.length() && Character.isWhitespace(json.charAt(i))) i++;
        if (i >= json.length() || json.charAt(i) != '"') return null;
        return readJsonString(json, i + 1);
    }

    private static String readJsonString(String json, int start) {
        StringBuilder sb = new StringBuilder();
        for (int i = start; i < json.length(); i++) {
            char c = json.charAt(i);
            if (c == '"') return sb.toString();
            if (c == '\\\\' && i + 1 < json.length()) {
                char next = json.charAt(++i);
                switch (next) {
                    case '"' -> sb.append('"');
                    case '\\\\' -> sb.append('\\\\');
                    case '/' -> sb.append('/');
                    case 'n' -> sb.append('\\n');
                    case 'r' -> sb.append('\\r');
                    case 't' -> sb.append('\\t');
                    case 'b' -> sb.append('\\b');
                    case 'f' -> sb.append('\\f');
                    case 'u' -> {
                        if (i + 4 < json.length()) {
                            String hex = json.substring(i + 1, i + 5);
                            sb.append((char) Integer.parseInt(hex, 16));
                            i += 4;
                        }
                    }
                    default -> sb.append(next);
                }
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }
}
`;

const SERVER_JS = `import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "../frontend");
const port = Number(process.env.PORT || 8080);

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
const SYSTEM_INSTRUCTION =
  "You are Nishi, a warm, clear, and helpful AI chatbot. Give accurate, concise, and appropriate answers to every question.";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function handleChat(req, res) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 500, {
      error: "GEMINI_API_KEY environment variable is not set.",
    });
  }

  let raw = "";
  for await (const chunk of req) raw += chunk;

  let body;
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    return sendJson(res, 400, { error: "Invalid JSON request body." });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return sendJson(res, 400, { error: "Please enter a question." });
  }

  const history = Array.isArray(body.history) ? body.history : [];
  const input =
    history.length > 0
      ? [
          ...history
            .filter(
              (m) =>
                m &&
                (m.role === "user" || m.role === "assistant") &&
                typeof m.text === "string"
            )
            .map((m) =>
              m.role === "user"
                ? { type: "user_input", content: [{ type: "text", text: m.text }] }
                : { type: "model_output", content: [{ type: "text", text: m.text }] }
            ),
          { type: "user_input", content: [{ type: "text", text: message }] },
        ]
      : message;

  try {
    const upstream = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        system_instruction: SYSTEM_INSTRUCTION,
        input,
        generation_config: { thinking_level: "minimal" },
        store: false,
      }),
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      return sendJson(res, upstream.status, {
        error: data?.error?.message || "Gemini API request failed.",
      });
    }

    const reply =
      data.output_text ||
      (data.steps || [])
        .filter((s) => s.type === "model_output")
        .flatMap((s) => s.content || [])
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("");

    return sendJson(res, 200, { reply });
  } catch (err) {
    return sendJson(res, 502, {
      error: "Failed to reach Gemini API: " + err.message,
    });
  }
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "POST" && urlPath === "/api/chat") {
    return handleChat(req, res);
  }
  if (req.method === "GET" && urlPath === "/api/health") {
    return sendJson(res, 200, { ok: true });
  }

  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\\/+/, "");
  const filePath = path.normalize(path.join(frontendDir, rel));

  if (!filePath.startsWith(frontendDir) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, () => {
  console.log(\`Nishi server running at http://localhost:\${port}\`);
});
`;

const ENV_EXAMPLE = `GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
PORT="8080"
`;

const README_MD = `# Nishi — AI Chatbot

Clean, zero-dependency frontend and backend source bundle for **Nishi**, powered by the Gemini API.

## Color Palette

- **Theme**: Yellow (\`#FFF9DB\` canvas, \`#FFE985\` bars)
- **Bot (Nishi)**: Pink (\`#FFD6E7\` bubbles, \`#C92A76\` accents)
- **Text**: Sky Blue (\`#075985\` primary, \`#0369A1\` muted)
- **User Questions**: Orange (\`#FFE5C6\` bubbles, \`#9A3412\` text, \`#C2410C\` button)

## Folder Structure

\`\`\`text
nishi-chatbot/
├── .env.example
├── README.md
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── backend/
    ├── NishiServer.java   (Java 17+ zero-dependency server)
    └── server.js          (Node.js 18+ zero-dependency alternative)
\`\`\`

## Option 1: Run with Java (17+)

\`\`\`bash
export GEMINI_API_KEY="your_actual_key"
cd backend
javac NishiServer.java
java NishiServer
\`\`\`

Open \`http://localhost:8080\`.

## Option 2: Run with Node.js (18+)

\`\`\`bash
export GEMINI_API_KEY="your_actual_key"
node backend/server.js
\`\`\`

Open \`http://localhost:8080\`.
`;

export const BUNDLE_FILES: BundleFile[] = [
  {
    path: "frontend/index.html",
    language: "html",
    description: "Semantic HTML5 markup for Nishi chat interface",
    content: INDEX_HTML,
  },
  {
    path: "frontend/styles.css",
    language: "css",
    description: "Yellow theme, pink bot, sky blue text, orange user questions",
    content: STYLES_CSS,
  },
  {
    path: "frontend/app.js",
    language: "javascript",
    description: "Clean vanilla JS client using safe DOM rendering",
    content: APP_JS,
  },
  {
    path: "backend/NishiServer.java",
    language: "java",
    description: "Zero-dependency Java 17+ server calling Gemini via GEMINI_API_KEY",
    content: NISHI_SERVER_JAVA,
  },
  {
    path: "backend/server.js",
    language: "javascript",
    description: "Zero-dependency Node.js 18+ alternative backend",
    content: SERVER_JS,
  },
  {
    path: ".env.example",
    language: "env",
    description: "Environment variable template",
    content: ENV_EXAMPLE,
  },
  {
    path: "README.md",
    language: "markdown",
    description: "Quick start instructions for Java and Node.js",
    content: README_MD,
  },
];

export async function buildZipBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder("nishi-chatbot");
  if (!root) {
    throw new Error("Could not initialize zip archive.");
  }
  for (const file of BUNDLE_FILES) {
    root.file(file.path, file.content);
  }
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
