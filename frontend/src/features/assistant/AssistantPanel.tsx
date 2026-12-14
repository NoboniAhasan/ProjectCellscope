import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, RotateCcw, Send, Sparkles, TriangleAlert, X } from 'lucide-react';
import { GuideAnswer } from './GuideAnswer';
import { Segmented } from '../../components/ui/Segmented';
import { USE_MOCK, api } from '../../services/api';
import { errorMessage } from '../../services/errors';
import { cn } from '../../lib/cn';

type Lang = 'en' | 'bn';
interface Msg {
  role: 'user' | 'guide' | 'error';
  text: string;
  question?: string;
}

const SUGGESTED: Record<Lang, string[]> = {
  en: ['Summarise this analysis', 'Why were some objects not detected?', 'What does this warning mean?', 'What does circularity mean?', 'Why are areas in px²?'],
  bn: ['এই বিশ্লেষণের সারাংশ দিন', 'কিছু বস্তু কেন শনাক্ত হয়নি?', 'এই সতর্কতার মানে কী?', 'বৃত্তাকারতা (circularity) কী?', 'ক্ষেত্রফল px² এককে কেন?'],
};
const UI: Record<Lang, { title: string; placeholder: string; empty: string; note: string; thinking: string }> = {
  en: {
    title: 'CellScope Guide',
    placeholder: 'Ask about this analysis…',
    empty: 'Ask me what a metric, warning or setting means. My answers use this analysis’s real numbers.',
    note: 'AI explanations may be wrong and are not scientific or medical advice.',
    thinking: 'Thinking…',
  },
  bn: {
    title: 'সেলস্কোপ গাইড',
    placeholder: 'এই বিশ্লেষণ সম্পর্কে জিজ্ঞাসা করুন…',
    empty: 'কোনো মেট্রিক, সতর্কতা বা সেটিং-এর মানে জানতে চাইলে জিজ্ঞাসা করুন। উত্তর এই বিশ্লেষণের প্রকৃত সংখ্যার উপর ভিত্তি করে দেওয়া হয়।',
    note: 'এআই-এর ব্যাখ্যা ভুল হতে পারে এবং এটি বৈজ্ঞানিক বা চিকিৎসা পরামর্শ নয়।',
    thinking: 'ভাবছি…',
  },
};

export function AssistantPanel({ open, onClose, analysisId }: { open: boolean; onClose: () => void; analysisId: number }) {
  const [lang, setLang] = useState<Lang>('en');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sim, setSim] = useState(() => localStorage.getItem('cs_sim_assistant') ?? '');
  const end = useRef<HTMLDivElement>(null);

  const ask = useMutation({
    mutationFn: (question: string) => api.explain({ analysisId, question, language: lang }),
    onSuccess: (r) => setMsgs((m) => [...m, { role: 'guide', text: r.answer }]),
    onError: (e, question) => setMsgs((m) => [...m, { role: 'error', text: errorMessage(e), question }]),
  });

  const send = (q: string) => {
    const text = q.trim();
    if (!text || ask.isPending) return;
    setMsgs((m) => [...m, { role: 'user', text }]);
    setInput('');
    ask.mutate(text);
  };

  useEffect(() => {
    const thread = end.current?.parentElement;
    const latest = end.current?.previousElementSibling;
    if (thread && latest) thread.scrollTo?.({ top: thread.scrollTop + latest.getBoundingClientRect().top - thread.getBoundingClientRect().top - 12, behavior: 'smooth' });
  }, [msgs, ask.isPending]);

  const t = UI[lang];
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-[55] bg-ink-950/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-label={t.title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="glass-strong fixed bottom-3 right-3 top-3 z-[56] flex w-[min(30rem,calc(100vw-1.5rem))] flex-col !rounded-3xl"
          >
            <header className="flex items-center justify-between gap-3 border-b border-border p-5">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-[#e5ecdf] p-2.5">
                  <Bot className="h-5 w-5 text-foreground" />
                </span>
                <div>
                  <h2 className="font-display text-xl font-semibold tracking-tight">{t.title}</h2>
                  <p className="text-[11px] text-muted-foreground">{USE_MOCK ? 'Demo guide · mocked responses' : 'Based on this saved run'}</p>
                </div>
              </div>
              <button onClick={onClose} aria-label="Close guide" className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex items-center justify-between px-5 pt-4">
              <Segmented id="lang" size="sm" value={lang} onChange={setLang} options={[{ value: 'en', label: 'English' }, { value: 'bn', label: 'বাংলা' }]} />
              {msgs.length > 0 && (
                <button disabled={ask.isPending} onClick={() => setMsgs([])} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <RotateCcw className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {!msgs.length && (
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-muted-foreground">{t.empty}</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED[lang].map((q) => (
                      <button key={q} onClick={() => send(q)} className="glass-pill px-3.5 py-1.5 text-left text-xs text-foreground transition hover:border-cyan-300/50 hover:bg-muted">
                        <Sparkles className="mr-1.5 inline h-3 w-3 text-cyan-800" />
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {m.role === 'error' ? (
                    <div className="max-w-[92%] rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-800">
                      <p className="flex items-center gap-2 font-medium"><TriangleAlert className="h-4 w-4" /> Guide unavailable</p>
                      <p className="mt-1 text-[13px] opacity-90">{m.text} The analysis itself still works normally.</p>
                      {m.question && (
                        <button onClick={() => send(m.question!)} className="mt-2 text-xs font-medium text-rose-800 underline underline-offset-2">Try again</button>
                      )}
                    </div>
                  ) : (
                    <div className={cn('max-w-[92%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-relaxed', m.role === 'user' ? 'rounded-br-sm bg-[#e3ebde] text-[#293d2b]' : 'w-full max-w-full whitespace-normal rounded-tl-sm border border-border bg-card text-foreground shadow-sm')}>
                      {m.role === 'guide' ? <GuideAnswer text={m.text} /> : m.text}
                    </div>
                  )}
                </motion.div>
              ))}
              {ask.isPending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((d) => (
                      <motion.span key={d} className="h-1.5 w-1.5 rounded-full bg-cyan-300" animate={{ opacity: [0.2, 1, 0.2], y: [0, -3, 0] }} transition={{ duration: 1, repeat: Infinity, delay: d * 0.15 }} />
                    ))}
                  </span>
                  {t.thinking}
                </div>
              )}
              <div ref={end} />
            </div>

            <footer className="space-y-3 border-t border-border p-4">
              <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
                <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.placeholder} aria-label="Question" className="input" />
                <button type="submit" aria-label="Send" disabled={!input.trim() || ask.isPending} className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:brightness-95 disabled:opacity-40">
                  <Send className="h-4 w-4" />
                </button>
              </form>
              <p className="text-[11px] leading-snug text-muted-foreground">{t.note}</p>
              {USE_MOCK && <details className="text-[11px] text-muted-foreground/80">
                <summary className="cursor-pointer select-none hover:text-muted-foreground">Developer: simulate guide failure</summary>
                <select
                  value={sim}
                  onChange={(e) => { setSim(e.target.value); if (e.target.value) localStorage.setItem('cs_sim_assistant', e.target.value); else localStorage.removeItem('cs_sim_assistant'); }}
                  className="input mt-2 !py-1.5 text-xs"
                >
                  <option value="">Working normally</option>
                  <option value="timeout">Timeout</option>
                  <option value="quota">Quota exceeded</option>
                  <option value="error">Generic error</option>
                </select>
              </details>}
            </footer>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
