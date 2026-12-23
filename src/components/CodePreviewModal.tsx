import { useEffect, useState } from "react";
import { Check, Copy, Download, FileCode, X } from "lucide-react";
import type { ExportFile } from "../types";

interface CodePreviewModalProps {
  open: boolean;
  onClose: () => void;
  onDownloadZip: () => void;
  downloading: boolean;
}

export function CodePreviewModal({
  open,
  onClose,
  onDownloadZip,
  downloading,
}: CodePreviewModalProps) {
  const [files, setFiles] = useState<ExportFile[]>([]);
  const [activePath, setActivePath] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || files.length > 0) return;
    setLoading(true);
    setError(null);
    fetch("/api/export-files")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load source files.");
        return res.json();
      })
      .then((data: { files: ExportFile[] }) => {
        const list = Array.isArray(data.files) ? data.files : [];
        setFiles(list);
        if (list.length > 0) setActivePath(list[0].path);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load files.");
      })
      .finally(() => setLoading(false));
  }, [open, files.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeFile = files.find((f) => f.path === activePath) ?? files[0];

  const handleCopy = () => {
    if (!activeFile) return;
    navigator.clipboard?.writeText(activeFile.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C4A6E]/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bundle-modal-title"
      onClick={onClose}
    >
      <div
        className="flex h-[min(86vh,720px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E5C64C] bg-[#FFF9DB] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E5C64C] bg-[#FFE985] px-5 py-3.5">
          <div>
            <h2
              id="bundle-modal-title"
              className="text-lg font-bold text-[#0C4A6E]"
            >
              Source Bundle Preview
            </h2>
            <p className="text-xs text-[#0369A1]">
              HTML, CSS, Java, and JavaScript · Zero external dependencies
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadZip}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#C2410C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A83509] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? "Preparing..." : "Download ZIP"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#EB8DB6] bg-[#FFD6E7] text-[#9B1C5A] hover:bg-[#FFC4DD] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <aside className="w-full shrink-0 overflow-x-auto border-b border-[#E5C64C] bg-[#FFF1B8] p-3 md:w-64 md:overflow-y-auto md:border-b-0 md:border-r">
            <div className="flex gap-1.5 md:flex-col">
              {files.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => {
                      setActivePath(file.path);
                      setCopied(false);
                    }}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? "border border-[#EB8DB6] bg-[#FFD6E7] text-[#0C4A6E]"
                        : "border border-transparent text-[#075985] hover:bg-[#FFE67A]"
                    }`}
                  >
                    <FileCode className="h-3.5 w-3.5 shrink-0 text-[#C92A76]" />
                    <span className="truncate font-mono">{file.path}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="flex min-h-0 flex-1 flex-col">
            {loading && (
              <div className="flex flex-1 items-center justify-center text-sm text-[#0369A1]">
                Loading bundle files...
              </div>
            )}
            {error && (
              <div className="m-4 rounded-lg border border-[#F87171] bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">
                {error}
              </div>
            )}
            {!loading && !error && activeFile && (
              <>
                <div className="flex items-center justify-between gap-4 border-b border-[#E5C64C] bg-[#FFF3C4] px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-semibold text-[#0C4A6E]">
                      {activeFile.path}
                    </div>
                    <div className="truncate text-xs text-[#0369A1]">
                      {activeFile.description}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#EB8DB6] bg-[#FFD6E7] px-3 py-1.5 text-xs font-semibold text-[#0C4A6E] hover:bg-[#FFC4DD] transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copied ? "Copied" : "Copy file"}
                  </button>
                </div>
                <pre className="min-h-0 flex-1 overflow-auto bg-[#FFFDF2] p-4 font-mono text-[12.5px] leading-relaxed text-[#0C4A6E]">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
