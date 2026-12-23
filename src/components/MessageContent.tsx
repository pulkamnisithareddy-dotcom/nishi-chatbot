import { useState, Fragment, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

interface MessageContentProps {
  text: string;
  isStreaming?: boolean;
  tone: "user" | "assistant";
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-[#93C5FD]/60 bg-[#E0F2FE]">
      <div className="flex items-center justify-between gap-4 border-b border-[#93C5FD]/50 bg-[#BAE6FD]/55 px-3 py-1.5 text-xs text-[#0C4A6E]">
        <span className="font-mono font-medium">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-medium text-[#0369A1] hover:text-[#0C4A6E] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0EA5E9] focus-visible:outline-offset-2 rounded"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed text-[#0C4A6E] font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(line: string, keyPrefix: string): ReactNode[] {
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = line.split(pattern);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded bg-[#E0F2FE] px-1.5 py-0.5 font-mono text-[0.88em] text-[#0C4A6E]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[#0C4A6E]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#0369A1]/60 underline-offset-2 hover:text-[#0C4A6E]"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function renderTextSegment(segment: string, baseKey: string): ReactNode[] {
  const lines = segment.split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      i++;
      continue;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `${baseKey}-h-${i}`);
      const sizeClass =
        level === 1 ? "text-lg font-bold mt-3 mb-1.5" : level === 2 ? "text-base font-bold mt-3 mb-1" : "text-[15px] font-semibold mt-2.5 mb-1";
      blocks.push(
        <p key={`${baseKey}-h-${i}`} className={`${sizeClass} text-[#0C4A6E]`}>
          {content}
        </p>
      );
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`${baseKey}-ul-${i}`} className="my-2 list-disc space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={`${baseKey}-li-${idx}`} className="leading-relaxed">
              {renderInline(item, `${baseKey}-li-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`${baseKey}-ol-${i}`} className="my-2 list-decimal space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={`${baseKey}-oli-${idx}`} className="leading-relaxed">
              {renderInline(item, `${baseKey}-oli-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paragraphLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p key={`${baseKey}-p-${i}`} className="my-1.5 first:mt-0 last:mb-0 leading-relaxed whitespace-pre-wrap">
        {paragraphLines.map((pl, idx) => (
          <Fragment key={`${baseKey}-pl-${idx}`}>
            {idx > 0 && "\n"}
            {renderInline(pl, `${baseKey}-pl-${idx}`)}
          </Fragment>
        ))}
      </p>
    );
  }

  return blocks;
}

export function MessageContent({ text, isStreaming = false, tone }: MessageContentProps) {
  if (tone === "user") {
    return (
      <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed font-medium text-[#9A3412]">
        {text}
      </div>
    );
  }

  const nodes: ReactNode[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const before = text.slice(lastIndex, match.index);
      nodes.push(...renderTextSegment(before, `seg-${idx++}`));
    }
    nodes.push(
      <CodeBlock
        key={`code-${idx++}`}
        language={match[1].trim()}
        code={match[2].replace(/\n$/, "")}
      />
    );
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(...renderTextSegment(text.slice(lastIndex), `seg-${idx++}`));
  }

  return (
    <div className="break-words text-[15px] leading-relaxed text-[#075985]">
      {nodes}
      {isStreaming && <span className="streaming-caret" aria-hidden="true" />}
    </div>
  );
}
