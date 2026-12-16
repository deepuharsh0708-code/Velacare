import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  History,
  Loader2,
  MessageSquarePlus,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  ChatThread,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import { makeSafeId } from '../utils/healthLogic';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech';

interface VcBotViewProps {
  uid: string;
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  savedChats: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
  onSaveThread: (thread: ChatThread) => Promise<void>;
  onDeleteThread: (threadId: string) => Promise<void>;
}

const STARTER_PROMPTS = [
  'Explain my latest checkup reports in simple words',
  'When and how should I take my medicines today?',
  'What daily food and rest habits will help me most?',
  'मेरी अभी की दवाइयों और रिपोर्ट का आसान मतलब बताएं',
];

function buildFullHealthContext(params: {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
}): string {
  const { profile, prescriptions, checkups, medicines } = params;
  const sections: string[] = [];

  const profileBits = [
    `Name: ${[profile.firstName, profile.surname].filter(Boolean).join(' ') || profile.preferredName}`,
    profile.age ? `Age: ${profile.age}` : '',
    profile.bloodGroup ? `Blood Group: ${profile.bloodGroup}` : '',
    profile.weight ? `Weight: ${profile.weight}` : '',
    profile.height ? `Height: ${profile.height}` : '',
    profile.allergies ? `Allergies: ${profile.allergies}` : '',
    profile.symptoms ? `Current Symptoms: ${profile.symptoms}` : '',
    profile.conditions ? `Ongoing Focus: ${profile.conditions}` : '',
  ].filter(Boolean);
  sections.push(`Profile: ${profileBits.join(' | ')}`);

  if (medicines.length > 0) {
    sections.push(
      `Current Medicines:\n${medicines
        .map(
          (m) =>
            `- ${m.name} (${m.dosageQuantity}) at ${m.scheduledTime || m.timingSlot}, ${m.mealInstruction || 'anytime'}${m.notes ? ` — Note: ${m.notes}` : ''}`,
        )
        .join('\n')}`,
    );
  }

  if (prescriptions.length > 0) {
    sections.push(
      `Saved Prescriptions:\n${prescriptions
        .slice(0, 4)
        .map((p) => `- ${p.recordedDate} (${p.conditionName}): ${p.diagnosisSummary}`)
        .join('\n')}`,
    );
  }

  if (checkups.length > 0) {
    sections.push(
      `Checkup Reports:\n${checkups
        .slice(-6)
        .map((c) => `- ${c.reportDate} ${c.title}: ${c.findingsSummary} [${c.markersText}]`)
        .join('\n')}`,
    );
  }

  return sections.join('\n\n');
}

export const VcBotView: React.FC<VcBotViewProps> = ({
  uid,
  profile,
  prescriptions,
  checkups,
  medicines,
  savedChats,
  activeThreadId,
  onSelectThread,
  onSaveThread,
  onDeleteThread,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [historyOpenMobile, setHistoryOpenMobile] = useState(false);
  const [languagePref, setLanguagePref] = useState<'auto' | 'en' | 'hi'>('auto');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [draftThreadId, setDraftThreadId] = useState<string>(() => makeSafeId('chat'));
  const [draftMessages, setDraftMessages] = useState<ChatMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeSavedThread = activeThreadId
    ? savedChats.find((c) => c.id === activeThreadId) ?? null
    : null;

  const displayedMessages = activeSavedThread ? activeSavedThread.messages : draftMessages;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedMessages.length, sending]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleStartNewChat = () => {
    stopSpeech();
    setSpeakingId(null);
    setChatError(null);
    setDraftThreadId(makeSafeId('chat'));
    setDraftMessages([]);
    onSelectThread(null);
    setHistoryOpenMobile(false);
  };

  const handleChooseSavedThread = (id: string) => {
    stopSpeech();
    setSpeakingId(null);
    setChatError(null);
    onSelectThread(id);
    setHistoryOpenMobile(false);
  };

  const handleSpeak = (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopSpeech();
      setSpeakingId(null);
      return;
    }
    speakText({
      text: msg.text,
      language: msg.language ?? 'en',
      onStart: () => setSpeakingId(msg.id),
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const sendPrompt = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || sending) return;

    setChatError(null);
    setSending(true);
    setInputText('');

    const nowIso = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: makeSafeId('msg'),
      role: 'user',
      text: trimmed,
      createdAt: nowIso,
      language: /[\u0900-\u097F]/.test(trimmed) || languagePref === 'hi' ? 'hi' : 'en',
    };

    const currentHistory = activeSavedThread ? activeSavedThread.messages : draftMessages;
    const optimisticMessages = [...currentHistory, userMsg];

    if (!activeSavedThread) {
      setDraftMessages(optimisticMessages);
    }

    try {
      const healthContext = buildFullHealthContext({ profile, prescriptions, checkups, medicines });
      const res = await fetch('/api/vc-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          healthContext,
          history: currentHistory.slice(-10),
          preferredLanguage: languagePref,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'VelaCare Bot could not reply right now.');
      }

      const botMsg: ChatMessage = {
        id: makeSafeId('msg'),
        role: 'assistant',
        text: String(data.reply || ''),
        createdAt: new Date().toISOString(),
        language: data.language === 'hi' ? 'hi' : 'en',
      };

      const completedMessages = [...optimisticMessages, botMsg];
      const threadId = activeSavedThread ? activeSavedThread.id : draftThreadId;
      const threadTitle =
        activeSavedThread?.title ||
        (typeof data.suggestedTitle === 'string' && data.suggestedTitle.trim()
          ? data.suggestedTitle.trim().slice(0, 90)
          : trimmed.slice(0, 72));

      const nextThread: ChatThread = {
        id: threadId,
        ownerId: uid,
        title: threadTitle,
        updatedAt: new Date().toISOString(),
        messages: completedMessages,
      };

      await onSaveThread(nextThread);
      onSelectThread(threadId);
      setDraftMessages([]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to get an answer right now.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(inputText);
  };

  const historySidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/75">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#0F766E]" />
          <h2 className="text-sm font-semibold text-[#102421]">Chat History ({savedChats.length})</h2>
        </div>
        <button
          type="button"
          onClick={handleStartNewChat}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D625B] cursor-pointer whitespace-nowrap"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          New Chat
        </button>
      </div>

      {savedChats.length === 0 ? (
        <p className="py-8 text-xs text-[#47605C] text-center">
          Your past conversations with VelaCare Bot appear here automatically so you can revisit them anytime.
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5 overflow-y-auto max-h-[440px] pr-1">
          {savedChats.map((thread) => {
            const isSelected = activeSavedThread?.id === thread.id;
            return (
              <li key={thread.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleChooseSavedThread(thread.id)}
                  className={`flex-1 min-w-0 text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white/95 border border-white shadow-xs text-[#0F4C45]'
                      : 'bg-white/45 hover:bg-white/80 text-[#102421]'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{thread.title}</p>
                  <p className="text-[11px] text-[#47605C] mt-0.5 tabular-nums">
                    {thread.updatedAt.slice(0, 10)} · {thread.messages.length} msgs
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeSavedThread?.id === thread.id) {
                      handleStartNewChat();
                    }
                    void onDeleteThread(thread.id);
                  }}
                  aria-label={`Delete chat ${thread.title}`}
                  className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#B91C1C] hover:bg-white/80 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="glass-panel rounded-3xl p-5 lg:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white/80 border border-white shadow-sm shrink-0 flex items-center justify-center">
            {!avatarFailed ? (
              <img
                src="/src/assets/images/velacare_bot_portrait_1797426688703.jpg"
                alt="VelaCare Bot emblem"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Bot className="w-7 h-7 text-[#0F766E]" />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-[#0F766E]">
              Personal Health Helper · Reads Your Reports &amp; Medicines
            </p>
            <h1 className="text-2xl font-bold text-[#102421]">VelaCare Bot</h1>
            <p className="text-xs sm:text-sm text-[#47605C] mt-0.5">
              Every visit opens a fresh chat. Previous talks stay safe in your History panel.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center p-1 rounded-xl bg-white/65 border border-white text-xs">
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'en', label: 'English' },
                { id: 'hi', label: 'हिन्दी' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguagePref(opt.id)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  languagePref === opt.id
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#334155] hover:bg-white/80'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpenMobile((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 border border-white text-xs font-semibold text-[#102421] cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#0F766E]" />
            History ({savedChats.length})
          </button>

          <button
            type="button"
            onClick={handleStartNewChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 border border-white text-xs font-semibold text-[#0F4C45] hover:bg-white cursor-pointer whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>
      </section>

      {historyOpenMobile && (
        <div className="lg:hidden glass-panel rounded-2xl p-5">
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={() => setHistoryOpenMobile(false)}
              aria-label="Close chat history"
              className="p-1.5 rounded-lg text-[#47605C] hover:bg-white/70 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {historySidebarContent}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Desktop History Drawer */}
        <aside className="hidden lg:block lg:col-span-4 glass-panel rounded-2xl p-5">
          {historySidebarContent}
        </aside>

        {/* Active Conversation Panel */}
        <section className="lg:col-span-8 glass-panel rounded-2xl p-5 lg:p-6 flex flex-col min-h-[520px]">
          <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-white/75">
            <div>
              <p className="text-xs font-semibold text-[#0F766E]">
                {activeSavedThread ? 'Saved Conversation' : 'Fresh Session'}
              </p>
              <h2 className="text-base font-semibold text-[#102421]">
                {activeSavedThread ? activeSavedThread.title : `Ask anything, ${profile.preferredName || profile.firstName || 'Friend'}`}
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#47605C] tabular-nums">
              {medicines.length} meds · {checkups.length} reports linked
            </span>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto py-4 space-y-4 max-h-[380px] pr-1">
            {displayedMessages.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="p-4 rounded-2xl bg-white/70 border border-white text-sm text-[#243E3A] leading-relaxed">
                  Hi {profile.preferredName || profile.firstName || 'there'}! I can see your saved Health ID, your{' '}
                  <strong>{medicines.length} medicines</strong>,{' '}
                  <strong>{prescriptions.length} prescriptions</strong>, and{' '}
                  <strong>{checkups.length} checkup reports</strong>. Ask me anything about your health, test results, food habits, or daily steps in plain English or Hindi.
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#47605C] mb-2">Quick questions to try:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {STARTER_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendPrompt(q)}
                        className="text-left p-3 rounded-xl bg-white/70 border border-white hover:bg-white text-xs font-medium text-[#102421] transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              displayedMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const isSpeaking = speakingId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-white/85 border border-white text-[#102421]'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {!isUser && isSpeechSupported() && (
                        <div className="mt-2 pt-2 border-t border-[#E2E8E5]/70 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => handleSpeak(msg)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F766E] hover:text-[#0B5A54] cursor-pointer"
                          >
                            {isSpeaking ? (
                              <>
                                <Square className="w-3 h-3" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                Listen
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-white/80 border border-white text-xs text-[#47605C] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E]" />
                  Checking your reports &amp; writing a simple answer...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {chatError && (
            <div role="alert" className="mb-3 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
              {chatError}
            </div>
          )}

          {/* Input Bar */}
          <form onSubmit={handleSubmit} className="pt-3 border-t border-white/75 flex items-center gap-2.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              maxLength={1200}
              placeholder={
                languagePref === 'hi'
                  ? 'अपना सवाल लिखें (जैसे: मेरी रिपोर्ट क्या कहती है?)...'
                  : 'Ask VelaCare Bot anything about your reports, medicines, or health...'
              }
              className="flex-1 px-4 py-3 rounded-xl bg-white/85 border border-white text-sm text-[#102421] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              aria-label="Send message to VelaCare Bot"
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D625B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
