import {
  Brain,
  History,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import type { Challenge, DifficultyTier } from '../../engine/types.ts';
import { DIFFICULTY_LABELS } from '../../i18n/translations.ts';
import { apiUrl } from '../../lib/api.ts';
import { auth, authFetch } from '../../lib/firebase.ts';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface ConversationSummary {
  id: number;
  title: string;
  language: string;
  messages: Array<{ id: number; role: string; content: string }>;
}

export function CoachScreen() {
  const {
    t,
    language,
    firebaseUser,
    signIn,
    coachContextChallenge,
    clearCoachContext,
    subscriptionTier,
    aiMessagesUsedToday,
    setAiMessagesUsedToday,
    launchGame,
    fmtNum,
  } = useApp();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: 'welcome', role: 'assistant', content: t.coach.welcomeMessage },
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  // Custom AI Drill Generator state
  const [drillTopic, setDrillTopic] = useState('');
  const [drillDifficulty, setDrillDifficulty] = useState<DifficultyTier>(3);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillError, setDrillError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const res = await authFetch('/api/ai/conversations');
      if (res.ok) {
        const data = (await res.json()) as { conversations: ConversationSummary[] };
        setConversations(data.conversations ?? []);
      }
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [firebaseUser, loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  // Update welcome text when switching language on an empty chat
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0]?.id === 'welcome'
        ? [{ id: 'welcome', role: 'assistant', content: t.coach.welcomeMessage }]
        : prev,
    );
  }, [t.coach.welcomeMessage]);

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || streaming) return;

    setErrorMsg(null);
    if (!overrideText) setInput('');

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', content: text };
    const assistantMsgId = `a-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantMsgId, role: 'assistant', content: '' },
    ]);
    setStreaming(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }

      const payload: Record<string, unknown> = {
        message: text,
        language,
        conversationId: activeConvId,
        guestHistory: auth.currentUser
          ? undefined
          : messages
              .filter((m) => m.id !== 'welcome')
              .slice(-6)
              .map((m) => ({ role: m.role, content: m.content })),
      };

      if (coachContextChallenge) {
        payload['activeChallenge'] = {
          gameId: coachContextChallenge.challenge.gameId,
          prompt: coachContextChallenge.challenge.prompt,
          userAnswer: coachContextChallenge.userAnswer,
          expectedAnswer: coachContextChallenge.challenge.expectedAnswer,
        };
      }

      const res = await fetch(apiUrl('/api/ai/coach/stream'), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Request failed (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Streaming unavailable');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const block of lines) {
          const line = block.trim();
          if (!line.startsWith('data: ')) continue;
          const evt = JSON.parse(line.slice(6)) as {
            type: string;
            text?: string;
            error?: string;
            conversationId?: number | null;
            aiMessagesUsedToday?: number;
          };
          if (evt.type === 'chunk' && evt.text) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + evt.text } : m,
              ),
            );
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'AI Coach error');
          } else if (evt.type === 'done') {
            if (typeof evt.conversationId === 'number') {
              setActiveConvId(evt.conversationId);
              void loadConversations();
            }
            if (typeof evt.aiMessagesUsedToday === 'number') {
              setAiMessagesUsedToday(evt.aiMessagesUsedToday);
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Coach.';
      setErrorMsg(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.length > 0));
    } finally {
      setStreaming(false);
    }
  };

  const handleGenerateDrills = async () => {
    if (drillLoading) return;
    setDrillLoading(true);
    setDrillError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(apiUrl('/api/ai/generate-drills'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          topic: drillTopic.trim() || 'mental percentages and multi-step arithmetic',
          difficulty: drillDifficulty,
          count: 3,
          language,
        }),
      });
      const data = (await res.json()) as { drills?: Challenge[]; error?: string };
      if (!res.ok || !data.drills || data.drills.length === 0) {
        throw new Error(data.error || 'Failed to generate drills');
      }
      launchGame(data.drills[0]!.gameId, 'zen', undefined, data.drills);
    } catch (err) {
      setDrillError(err instanceof Error ? err.message : 'Failed to generate drills');
    } finally {
      setDrillLoading(false);
    }
  };

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([{ id: 'welcome', role: 'assistant', content: t.coach.welcomeMessage }]);
    setErrorMsg(null);
  };

  const openConversation = (conv: ConversationSummary) => {
    setActiveConvId(conv.id);
    setMessages(
      conv.messages.map((m) => ({
        id: String(m.id),
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    );
    setShowHistoryDrawer(false);
  };

  const deleteConversation = async (id: number) => {
    if (!auth.currentUser) return;
    await authFetch(`/api/ai/conversations/${id}`, { method: 'DELETE' });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) startNewChat();
  };

  const dailyLimit = subscriptionTier === 'pro' ? '∞' : fmtNum(Math.max(0, 15 - aiMessagesUsedToday));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Sessions & Custom Drill Generator */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/coach_astrolabe_emblem_1797120738787.jpg"
                alt="AI Brain Coach"
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
              />
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t.coach.title}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.coach.quotaRemaining}: <strong className="tabular-nums">{dailyLimit}</strong>
                </p>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={startNewChat}
                className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                {t.coach.newChat}
              </button>
              <button
                type="button"
                onClick={() => setShowHistoryDrawer((s) => !s)}
                className="lg:hidden min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <History className="h-3.5 w-3.5" />
                {t.coach.history}
              </button>
            </div>

            {!firebaseUser && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <p>{t.auth.syncPrompt}</p>
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="mt-2 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {t.auth.signIn}
                </button>
              </div>
            )}

            {/* Saved conversations list */}
            {firebaseUser && (
              <div className={`mt-4 space-y-1.5 ${showHistoryDrawer ? 'block' : 'hidden lg:block'}`}>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t.coach.history}
                </div>
                {conversations.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No saved sessions yet.</p>
                ) : (
                  conversations.map((c) => (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                        activeConvId === c.id
                          ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'hover:bg-slate-50 text-slate-700 dark:hover:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openConversation(c)}
                        className="flex-1 truncate text-start font-medium"
                      >
                        {c.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteConversation(c.id)}
                        aria-label={t.common.clear}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* AI Verified Drill Generator */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-4 w-4" />
              <span>{t.coach.generateTitle}</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {t.coach.generateDesc}
            </p>

            <div className="mt-4 space-y-3">
              <input
                type="text"
                value={drillTopic}
                onChange={(e) => setDrillTopic(e.target.value)}
                placeholder="e.g. Discount percentages, speed & time..."
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {([1, 2, 3, 4, 5, 6] as DifficultyTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setDrillDifficulty(tier)}
                    className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                      drillDifficulty === tier
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
                    }`}
                  >
                    {DIFFICULTY_LABELS[language][tier - 1]}
                  </button>
                ))}
              </div>
              {drillError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{drillError}</p>
              )}
              <button
                type="button"
                disabled={drillLoading}
                onClick={() => void handleGenerateDrills()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
              >
                <ShieldCheck className="h-4 w-4" />
                {drillLoading ? t.common.loading : t.coach.generateBtn}
              </button>
            </div>
          </div>
        </aside>

        {/* Right Main Chat Canvas */}
        <section className="flex h-[70vh] min-h-[480px] flex-col rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          {/* Active exercise context strip */}
          {coachContextChallenge && (
            <div className="flex items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/70 px-5 py-3 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200 rounded-t-3xl">
              <div className="truncate">
                <span className="font-semibold">Context: </span>
                <span>{coachContextChallenge.challenge.prompt}</span>
                {coachContextChallenge.userAnswer && (
                  <span className="ms-2 opacity-80">
                    (Your answer: {coachContextChallenge.userAnswer})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={clearCoachContext}
                aria-label={t.common.close}
                className="rounded-lg p-1 hover:bg-indigo-100 dark:hover:bg-indigo-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      <Brain className="h-3.5 w-3.5" />
                      <span>{t.coach.title}</span>
                    </div>
                  )}
                  {msg.content || (streaming ? '...' : '')}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Suggested Prompts */}
          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
              {t.coach.suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={streaming}
                  onClick={() => void sendMessage(s)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <div className="mx-5 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-4 dark:border-slate-800"
          >
            <input
              type="text"
              value={input}
              disabled={streaming}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.coach.placeholder}
              className="flex-1 min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label={t.coach.send}
              className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors"
            >
              <Send className="h-4 w-4 rtl:rotate-180" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
