"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type M = { role: "user" | "assistant"; text: string };
export function Chat({ suggestions }: { suggestions: string[] }) {
  const [msgs, setMsgs] = useState<M[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const conv = useRef<string | undefined>(undefined);
  const end = useRef<HTMLDivElement>(null);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setErr(null); setBusy(true); setInput("");
    setMsgs((m) => [...m, { role: "user", text }]);
    try {
      const r = await fetch("/api/v1/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: text, conversationId: conv.current }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Something went wrong");
      conv.current = j.conversationId;
      setMsgs((m) => [...m, { role: "assistant", text: j.answer }]);
    } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong"); }
    finally { setBusy(false); setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth" }), 50); }
  }
  return (
    <div className="flex h-[calc(100vh-11rem)] min-h-96 flex-col rounded-xl border border-line bg-white">
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && (
          <div><p className="mb-3 text-sm text-muted">Ask about attendance, results, assignments or fees. The assistant only sees what your role allows.</p>
            <div className="flex flex-wrap gap-2">{suggestions.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas">{s}</button>)}</div></div>)}
        {msgs.map((m, i) => <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-xl bg-navy-900 px-3 py-2 text-sm text-white" : "max-w-[85%] whitespace-pre-line rounded-xl bg-canvas px-3 py-2 text-sm text-ink"}>{m.text}</div>)}
        {busy && <div className="max-w-[85%] rounded-xl bg-canvas px-3 py-2 text-sm text-muted">Thinking…</div>}
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-line p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={2000} placeholder="Ask a question…" aria-label="Message" className="h-10 flex-1 rounded-lg border border-line px-3 text-sm" />
        <Button type="submit" variant="accent" disabled={busy || !input.trim()}>Send</Button>
      </form>
      <p className="px-4 pb-2 text-xs text-muted">AI can make mistakes. Check important information with your school.</p>
    </div>
  );
}
