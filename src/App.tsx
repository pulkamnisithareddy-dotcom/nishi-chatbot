import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  Menu,
  Plus,
  RotateCcw,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { NishiAvatar } from "./components/NishiAvatar";
import { MessageContent } from "./components/MessageContent";
import { CodePreviewModal } from "./components/CodePreviewModal";
import type { ChatMessage, Conversation } from "./types";

const STORAGE_KEY = "nishi_conversations_v1";

const STARTER_PROMPTS = [
  {
    title: "Learn a concept",
    prompt: "Explain how REST APIs work using a simple restaurant analogy.",
  },
  {
    title: "Write Java code",
    prompt: "Write a clean Java method to check if a string is a palindrome.",
  },
  {
    title: "Plan a study week",
    prompt: "Create a practical 5-day beginner plan to learn HTML and CSS.",
  },
  {
    title: "Quick everyday help",
    prompt: "Suggest four balanced breakfast ideas I can make in under 10 minutes.",
  },
];

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Conversation =>
        Boolean(c) &&
        typeof c.id === "string" &&
        typeof c.title === "string" &&
        Array.isArray(c.messages)
    );
  } catch {
    return [];
  }
}

function makeTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  return cleaned.length > 44 ? `${cleaned.slice(0, 44)}...` : cleaned;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShortDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return formatTime(timestamp);
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeId, setActiveId] = useState<string | null>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? null;
  const messages = activeConversation?.messages ?? [];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [conversations]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [input]);

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveId(null);
    setErrorMsg(null);
    setInput("");
    setSidebarOpen(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleSelectConversation = (id: string) => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveId(id);
    setErrorMsg(null);
    setSidebarOpen(false);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setErrorMsg(null);
    }
  };

  const handleClearAll = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setConversations([]);
    setActiveId(null);
    setErrorMsg(null);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const handleCopyMessage = (msg: ChatMessage) => {
    navigator.clipboard?.writeText(msg.text).then(() => {
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1600);
    });
  };

  const handleDownloadZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    setErrorMsg(null);
    try {
      const response = await fetch("/api/export-zip");
      if (!response.ok) {
        throw new Error("Could not generate the ZIP download.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "nishi-chatbot.zip";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to download the ZIP file."
      );
    } finally {
      setDownloadingZip(false);
    }
  };

  const streamAnswer = async (
    conversationId: string,
    question: string,
    historyForApi: Array<{ role: "user" | "assistant"; text: string }>,
    assistantMsgId: string
  ) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          history: historyForApi,
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || contentType.includes("application/json")) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : `Request failed (HTTP ${response.status}).`
        );
      }

      if (!response.body) {
        throw new Error("Streaming response body was empty.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame
            .split("\n")
            .find((l) => l.startsWith("data:"));
          if (!line) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;

          const payload = JSON.parse(payloadStr) as {
            delta?: string;
            done?: boolean;
            error?: string;
          };

          if (payload.error) {
            throw new Error(payload.error);
          }
          if (payload.delta) {
            accumulated += payload.delta;
            const snapshot = accumulated;
            setConversations((prev) =>
              prev.map((conv) =>
                conv.id !== conversationId
                  ? conv
                  : {
                      ...conv,
                      updatedAt: Date.now(),
                      messages: conv.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, text: snapshot } : m
                      ),
                    }
              )
            );
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error("Nishi returned an empty response. Please try again.");
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id !== conversationId
              ? conv
              : {
                  ...conv,
                  messages: conv.messages.filter(
                    (m) => m.id !== assistantMsgId || m.text.trim().length > 0
                  ),
                }
          )
        );
        return;
      }

      const friendly =
        err instanceof Error
          ? err.message
          : "Could not reach Nishi. Please try again.";
      setErrorMsg(friendly);
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id !== conversationId
            ? conv
            : {
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, text: friendly, error: true }
                    : m
                ),
              }
        )
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsStreaming(false);
    }
  };

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isStreaming) return;

    setInput("");
    setErrorMsg(null);
    setSidebarOpen(false);

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: createId(),
      role: "user",
      text: question,
      createdAt: now,
    };
    const assistantMsgId = createId();
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      text: "",
      createdAt: now,
    };

    let targetId = activeId;
    let historyForApi: Array<{ role: "user" | "assistant"; text: string }> = [];

    if (!targetId || !conversations.some((c) => c.id === targetId)) {
      const newConv: Conversation = {
        id: createId(),
        title: makeTitle(question),
        createdAt: now,
        updatedAt: now,
        messages: [userMsg, assistantPlaceholder],
      };
      targetId = newConv.id;
      setActiveId(targetId);
      setConversations((prev) => [newConv, ...prev]);
    } else {
      const current = conversations.find((c) => c.id === targetId);
      historyForApi = (current?.messages ?? [])
        .filter((m) => !m.error && m.text.trim().length > 0)
        .map((m) => ({ role: m.role, text: m.text }));

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === targetId
            ? {
                ...conv,
                updatedAt: now,
                messages: [...conv.messages, userMsg, assistantPlaceholder],
              }
            : conv
        )
      );
    }

    await streamAnswer(targetId, question, historyForApi, assistantMsgId);
    textareaRef.current?.focus();
  };

  const handleRegenerate = async () => {
    if (!activeConversation || isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUserIndex = [...msgs].reverse().findIndex((m) => m.role === "user");
    if (lastUserIndex === -1) return;
    const realIndex = msgs.length - 1 - lastUserIndex;
    const lastUserMsg = msgs[realIndex];

    const prior = msgs
      .slice(0, realIndex)
      .filter((m) => !m.error && m.text.trim().length > 0)
      .map((m) => ({ role: m.role, text: m.text }));

    const assistantMsgId = createId();
    const updatedMessages: ChatMessage[] = [
      ...msgs.slice(0, realIndex + 1),
      {
        id: assistantMsgId,
        role: "assistant",
        text: "",
        createdAt: Date.now(),
      },
    ];

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, updatedAt: Date.now(), messages: updatedMessages }
          : c
      )
    );

    await streamAnswer(activeConversation.id, lastUserMsg.text, prior, assistantMsgId);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  };

  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === "assistant")?.id;

  return (
    <div className="flex h-dvh overflow-hidden bg-[#FFF9DB] text-[#075985]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0C4A6E]/30 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (Yellow Theme) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-[#E5C64C] bg-[#FFF1B8] transition-transform duration-200 md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Chat history"
      >
        <div className="flex h-14 items-center justify-between border-b border-[#E5C64C] px-4">
          <div className="flex items-center gap-2.5">
            <NishiAvatar size="sm" />
            <span
              className="text-lg font-bold tracking-tight text-[#0C4A6E] whitespace-nowrap"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Nishi
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#0369A1] hover:bg-[#FFE67A] md:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#EB8DB6] bg-[#FFD6E7] px-3.5 py-2.5 text-sm font-semibold text-[#0C4A6E] hover:bg-[#FFC4DD] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0EA5E9] focus-visible:outline-offset-2"
          >
            <Plus className="h-4 w-4 text-[#C92A76]" />
            New chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3">
          <div className="mb-2 flex items-center justify-between px-1 text-xs font-medium text-[#0369A1]">
            <span>History</span>
            {conversations.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs font-medium text-[#0369A1] hover:text-[#9A3412] transition-colors cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          {conversations.length === 0 ? (
            <p className="px-2 py-4 text-xs leading-relaxed text-[#0369A1]">
              Your conversations with Nishi appear here and stay saved in this browser.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeId;
                return (
                  <li key={conv.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      className={`w-full rounded-lg border px-3 py-2.5 pr-9 text-left transition-colors cursor-pointer ${
                        isActive
                          ? "border-[#EB8DB6] bg-[#FFD6E7] text-[#0C4A6E]"
                          : "border-transparent text-[#075985] hover:bg-[#FFE67A]"
                      }`}
                    >
                      <div className="truncate text-[13px] font-semibold">
                        {conv.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#0369A1] tabular-nums">
                        <span>{formatShortDate(conv.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{conv.messages.length} msgs</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(conv.id)}
                      aria-label={`Delete ${conv.title}`}
                      className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-[#0369A1] opacity-70 hover:bg-[#FFE5C6] hover:text-[#9A3412] hover:opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[#E5C64C] p-3 space-y-2">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              setPreviewOpen(true);
            }}
            className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg border border-[#E5C64C] bg-[#FFF9DB] px-3 py-2 text-xs font-semibold text-[#0C4A6E] hover:bg-[#FFE67A] transition-colors cursor-pointer"
          >
            <Code2 className="h-4 w-4 text-[#C92A76]" />
            Inspect HTML, CSS &amp; Java
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (3-zone contract) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#E5C64C] bg-[#FFE985] px-4 md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open chat history"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5C64C] bg-[#FFF9DB] text-[#0C4A6E] hover:bg-[#FFE67A] md:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span
              className="text-lg font-bold tracking-tight text-[#0C4A6E] whitespace-nowrap shrink-0 truncate"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {activeConversation ? activeConversation.title : "Nishi"}
            </span>
          </div>

          <nav className="hidden items-center gap-6 md:flex">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="text-sm font-medium text-[#075985] hover:text-[#0C4A6E] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Inspect code
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              className="text-sm font-medium text-[#075985] hover:text-[#0C4A6E] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              New chat
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloadingZip}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#C2410C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A83509] disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0EA5E9] focus-visible:outline-offset-2"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingZip ? "Preparing..." : "Download ZIP"}
            </button>
          </div>
        </header>

        {/* Chat Viewport */}
        <main
          className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8"
          aria-live="polite"
        >
          {messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center py-6 text-center">
              <NishiAvatar size="lg" className="mb-5 border-2 shadow-sm" />
              <h1 className="text-3xl font-bold tracking-tight text-[#0C4A6E] sm:text-4xl">
                Ask Nishi anything
              </h1>
              <p className="mt-2.5 max-w-md text-[15px] leading-relaxed text-[#0369A1]">
                Clear, helpful answers for coding, learning, writing, and everyday questions.
              </p>

              <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => void sendQuestion(item.prompt)}
                    className="group rounded-xl border border-[#EB8DB6] bg-[#FFD6E7] p-4 text-left transition-colors hover:bg-[#FFC4DD] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0EA5E9] focus-visible:outline-offset-2"
                  >
                    <div className="text-xs font-semibold text-[#C92A76]">
                      {item.title}
                    </div>
                    <div className="mt-1 text-sm font-medium leading-snug text-[#075985]">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                const isThisStreaming =
                  !isUser && isStreaming && msg.id === lastAssistantId;

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <article className="max-w-[85%] rounded-2xl border border-[#F58A29] bg-[#FFE5C6] px-4 py-3 sm:max-w-[74%]">
                        <div className="mb-1 flex items-center justify-between gap-4 text-xs">
                          <span className="font-semibold text-[#C2410C]">You</span>
                          <span className="text-[#9A3412]/75 tabular-nums">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                        <MessageContent text={msg.text} tone="user" />
                      </article>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <NishiAvatar size="sm" className="mt-1" />
                    <article
                      className={`min-w-0 max-w-[88%] rounded-2xl border px-4 py-3 sm:max-w-[80%] ${
                        msg.error
                          ? "border-[#F87171] bg-[#FEE2E2]"
                          : "border-[#EB8DB6] bg-[#FFD6E7]"
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-4 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#C92A76]">
                            Nishi
                          </span>
                          <span aria-hidden="true" className="text-[#0369A1]/60">
                            ·
                          </span>
                          <span className="text-[#0369A1] tabular-nums">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>

                        {!isThisStreaming && !msg.error && msg.text && (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg)}
                              className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#0369A1] hover:text-[#0C4A6E] transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedId === msg.id ? "Copied" : "Copy"}
                            </button>
                            {msg.id === lastAssistantId && !isStreaming && (
                              <button
                                type="button"
                                onClick={() => void handleRegenerate()}
                                className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#0369A1] hover:text-[#0C4A6E] transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Retry
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {msg.error ? (
                        <div className="flex items-start gap-2 text-sm text-[#991B1B]">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{msg.text}</span>
                        </div>
                      ) : msg.text ? (
                        <MessageContent
                          text={msg.text}
                          tone="assistant"
                          isStreaming={isThisStreaming}
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-sm text-[#0369A1]">
                          <span>Thinking</span>
                          <span className="streaming-caret" aria-hidden="true" />
                        </div>
                      )}
                    </article>
                  </div>
                );
              })}
              <div ref={scrollEndRef} />
            </div>
          )}
        </main>

        {/* Bottom Composer Dock */}
        <footer className="shrink-0 border-t border-[#E5C64C] bg-[#FFE985] px-4 py-3 md:px-8">
          <div className="mx-auto max-w-3xl">
            {errorMsg && (
              <div
                role="alert"
                className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-[#F87171] bg-[#FEE2E2] px-3.5 py-2 text-xs font-medium text-[#991B1B]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span className="truncate">{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  aria-label="Dismiss error"
                  className="shrink-0 hover:text-[#7F1D1D] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2.5 rounded-2xl border border-[#F58A29] bg-[#FFFDF2] p-2 focus-within:outline-2 focus-within:outline-[#0EA5E9] focus-within:outline-offset-1"
            >
              <label htmlFor="nishi-input" className="sr-only">
                Type your question for Nishi
              </label>
              <textarea
                id="nishi-input"
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder="Ask Nishi a question..."
                className="min-h-[40px] max-h-[168px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] leading-relaxed text-[#9A3412] placeholder:text-[#B45309]/70 focus:outline-none"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#EB8DB6] bg-[#FFD6E7] px-4 text-sm font-semibold text-[#9B1C5A] hover:bg-[#FFC4DD] transition-colors cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#C2410C] px-4 text-sm font-semibold text-white hover:bg-[#A83509] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              )}
            </form>

            <p className="mt-2 text-center text-xs text-[#0369A1]">
              Enter to send · Shift+Enter for a new line · Download ZIP for standalone HTML, CSS &amp; Java code
            </p>
          </div>
        </footer>
      </div>

      <CodePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onDownloadZip={handleDownloadZip}
        downloading={downloadingZip}
      />
    </div>
  );
}
