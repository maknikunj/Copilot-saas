"use client";
// src/app/editor/page.tsx
import { useState, useRef } from "react";
import {
  Sparkles, Code2, Bug, RefreshCw, TestTube2, Lightbulb,
  Copy, Check, Loader2, ChevronDown, Zap
} from "lucide-react";

const LANGUAGES = ["javascript", "typescript", "python", "rust", "go", "css", "sql"];

const MODES = [
  { id: "complete", label: "Complete", icon: Sparkles, color: "text-violet-400", desc: "Auto-complete code at cursor" },
  { id: "explain", label: "Explain", icon: Lightbulb, color: "text-amber-400", desc: "Understand what code does" },
  { id: "refactor", label: "Refactor", icon: RefreshCw, color: "text-blue-400", desc: "Improve code quality" },
  { id: "fix", label: "Fix Bugs", icon: Bug, color: "text-red-400", desc: "Find and fix all bugs" },
  { id: "generate", label: "Generate", icon: Code2, color: "text-green-400", desc: "Generate from description" },
  { id: "test", label: "Write Tests", icon: TestTube2, color: "text-pink-400", desc: "Generate unit tests" },
];

const SAMPLE_CODE = `// Sample: buggy function to flatten nested arrays
function flattenArray(arr) {
  let result = []
  for (let i = 0; i <= arr.length; i++) {  // bug: <= should be <
    if (Array.isArray(arr[i])) {
      result = result.concat(flattenArray(arr[i]))
    } else {
      result.push(arr[i])
    }
  }
  return result
}

// Missing error handling
const data = flattenArray([[1,2],[3,[4,5]],6])
console.log(data)
`;

export default function EditorPage() {
  const [code, setCode] = useState(SAMPLE_CODE);
  const [language, setLanguage] = useState("javascript");
  const [mode, setMode] = useState(MODES[0]);
  const [instruction, setInstruction] = useState("");
  const [output, setOutput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copied, setCopied] = useState(false);
  const [usage, setUsage] = useState({ used: 12, limit: 50 });
  const abortRef = useRef<AbortController | null>(null);

  const runCopilot = async () => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
      return;
    }

    setOutput("");
    setIsStreaming(true);
    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abortRef.current.signal,
        body: JSON.stringify({
          mode: mode.id,
          code,
          language,
          instruction: instruction || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setOutput(`Error: ${err.error}`);
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        full += chunk;
        setOutput(full);
      }

      setUsage((prev) => ({ ...prev, used: prev.used + 1 }));
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setOutput(`Error: ${err.message}`);
      }
    } finally {
      setIsStreaming(false);
    }
  };

  const copyOutput = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const usagePct = Math.min((usage.used / usage.limit) * 100, 100);

  return (
    <div
      className="min-h-screen bg-[#090910] text-white"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* Nav */}
      <nav className="h-13 border-b border-white/[0.06] flex items-center px-5 gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-violet-600 rounded-lg flex items-center justify-center">
            <Zap size={12} />
          </div>
          <span className="font-semibold text-sm">CodePilot</span>
        </div>

        <div className="flex-1" />

        {/* Usage indicator */}
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-white/30">{usage.used}/{usage.limit} requests</span>
            <div className="w-24 h-1 bg-white/10 rounded-full mt-0.5">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${usagePct}%`,
                  background: usagePct > 80 ? "#ef4444" : "#8b5cf6",
                }}
              />
            </div>
          </div>
          <button className="text-xs bg-violet-600 hover:bg-violet-500 px-3 py-1.5 rounded-lg transition-all font-medium">
            Upgrade → Pro
          </button>
        </div>
      </nav>

      <div className="flex h-[calc(100vh-52px)]">
        {/* Left toolbar */}
        <aside className="w-56 border-r border-white/[0.06] p-3 space-y-1 overflow-y-auto">
          <p className="text-[10px] text-white/30 uppercase tracking-widest px-2 pb-1">Mode</p>
          {MODES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                onClick={() => setMode(m)}
                className={`w-full flex items-start gap-2.5 p-2.5 rounded-xl text-left transition-all ${
                  mode.id === m.id
                    ? "bg-white/[0.08] border border-white/[0.1]"
                    : "hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <Icon size={14} className={`${m.color} mt-0.5 shrink-0`} />
                <div>
                  <p className="text-xs font-medium">{m.label}</p>
                  <p className="text-[10px] text-white/30 leading-tight mt-0.5">{m.desc}</p>
                </div>
              </button>
            );
          })}

          <div className="pt-3 border-t border-white/[0.06]">
            <p className="text-[10px] text-white/30 uppercase tracking-widest px-2 pb-2">Language</p>
            <div className="relative">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs outline-none appearance-none cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l} className="bg-[#1a1a2e]">{l}</option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-2.5 top-2.5 text-white/40 pointer-events-none" />
            </div>
          </div>
        </aside>

        {/* Main editor area */}
        <div className="flex-1 flex gap-0">
          {/* Code input */}
          <div className="flex-1 flex flex-col border-r border-white/[0.06]">
            <div className="h-9 border-b border-white/[0.06] flex items-center px-4 gap-2">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-green-500/50" />
              </div>
              <span className="text-[11px] text-white/30 ml-2">input.{language === "javascript" ? "js" : language === "typescript" ? "ts" : language === "python" ? "py" : language}</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="flex-1 bg-transparent p-4 text-xs font-mono text-white/80 outline-none resize-none leading-relaxed"
              placeholder="// Paste your code here..."
              spellCheck={false}
            />
            {(mode.id === "generate" || mode.id === "complete") && (
              <div className="border-t border-white/[0.06] p-3">
                <input
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  placeholder={
                    mode.id === "generate"
                      ? "Describe what code to generate..."
                      : "Additional context (optional)..."
                  }
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-xs outline-none focus:border-violet-500/40 transition-all placeholder:text-white/20"
                />
              </div>
            )}
          </div>

          {/* Output panel */}
          <div className="flex-1 flex flex-col">
            <div className="h-9 border-b border-white/[0.06] flex items-center px-4 gap-2">
              <div className="flex items-center gap-1.5">
                <mode.icon size={12} className={mode.color} />
                <span className="text-[11px] text-white/30">{mode.label} output</span>
              </div>
              <div className="flex-1" />
              {output && (
                <button onClick={copyOutput} className="flex items-center gap-1 text-[10px] text-white/30 hover:text-white/60 transition-colors">
                  {copied ? <Check size={10} className="text-green-400" /> : <Copy size={10} />}
                  {copied ? "Copied!" : "Copy"}
                </button>
              )}
              <button
                onClick={runCopilot}
                className={`flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-lg transition-all ml-2 ${
                  isStreaming
                    ? "bg-red-600/80 hover:bg-red-600 text-white"
                    : "bg-violet-600 hover:bg-violet-500 text-white"
                }`}
              >
                {isStreaming ? (
                  <><Loader2 size={11} className="animate-spin" /> Stop</>
                ) : (
                  <><Sparkles size={11} /> Run</>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {!output && !isStreaming && (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
                  <div className="w-10 h-10 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center">
                    <mode.icon size={18} className={mode.color} />
                  </div>
                  <div>
                    <p className="text-xs font-medium mb-1">Ready to {mode.label}</p>
                    <p className="text-[11px] text-white/25 max-w-xs">{mode.desc}</p>
                  </div>
                </div>
              )}

              {(output || isStreaming) && (
                <pre className="text-xs font-mono text-white/75 leading-relaxed whitespace-pre-wrap">
                  {output}
                  {isStreaming && <span className="inline-block w-1.5 h-3.5 bg-violet-400 ml-0.5 animate-pulse align-middle" />}
                </pre>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
