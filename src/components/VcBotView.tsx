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
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech';

export type BotLanguagePref = 'auto' | 'en' | 'hi';

interface VcBotViewProps {
  appLanguage: AppLanguage;
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  savedChats: ChatThread[];
  activeThreadId: string | null;
  draftMessages: ChatMessage[];
  inputText: string;
  sending: boolean;
  chatError: string | null;
  languagePref: BotLanguagePref;
  onChangeLanguagePref: (pref: BotLanguagePref) => void;
  onChangeInputText: (val: string) => void;
  onSelectThread: (threadId: string | null) => void;
  onStartNewChat: () => void;
  onSendMessage: (rawPrompt: string) => Promise<void>;
  onDeleteThread: (threadId: string) => Promise<void>;
}

export const VcBotView: React.FC<VcBotViewProps> = ({
  appLanguage,
  profile,
  prescriptions,
  checkups,
  medicines,
  savedChats,
  activeThreadId,
  draftMessages,
  inputText,
  sending,
  chatError,
  languagePref,
  onChangeLanguagePref,
  onChangeInputText,
  onSelectThread,
  onStartNewChat,
  onSendMessage,
  onDeleteThread,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [historyOpenMobile, setHistoryOpenMobile] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const t = SITE_STRINGS[appLanguage].vcbot;

  const activeSavedThread = activeThreadId
    ? savedChats.find((c) => c.id === activeThreadId) ?? null
    : null;

  const displayedMessages = activeSavedThread ? activeSavedThread.messages : draftMessages;

  useEffect(() => {
    if ((displayedMessages.length > 0 || sending) && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [displayedMessages.length, sending]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleStartNewChat = () => {
    stopSpeech();
    setSpeakingId(null);
    onStartNewChat();
    setHistoryOpenMobile(false);
  };

  const handleChooseSavedThread = (id: string) => {
    stopSpeech();
    setSpeakingId(null);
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
      language: msg.language ?? (appLanguage === 'hi' ? 'hi' : 'en'),
      onStart: () => setSpeakingId(msg.id),
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSendMessage(inputText);
  };

  const historySidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#2DD4BF]" />
          <h2 className="text-sm font-semibold text-[#F0FDFA]">
            {t.historyTitle} ({savedChats.length})
          </h2>
        </div>
        <button
          type="button"
          onClick={handleStartNewChat}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-medium hover:bg-[#14B8A6] cursor-pointer whitespace-nowrap"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          {t.newChat}
        </button>
      </div>

      {savedChats.length === 0 ? (
        <p className="py-8 text-xs text-[#9CD3CB] text-center leading-relaxed">{t.historyEmpty}</p>
      ) : (
        <ul className="mt-3 space-y-1.5 overflow-y-auto max-h-[440px] pr-1">
          {savedChats.map((thread) => {
            const isSelected = activeSavedThread?.id === thread.id;
            return (
              <li key={thread.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleChooseSavedThread(thread.id)}
                  className={`flex-1 min-w-0 text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0F766E]/40 border-[#2DD4BF]/45 text-[#F0FDFA]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10 text-[#CBE7E3]'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{thread.title}</p>
                  <p className="text-[11px] text-[#9CD3CB] mt-0.5 tabular-nums">
                    {thread.updatedAt.slice(0, 10)} · {thread.messages.length} {t.msgsLabel}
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
                  className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#9CD3CB] hover:text-[#FDA4AF] hover:bg-white/10 cursor-pointer shrink-0"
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
      {/* Rich Colored Dark-Glass Header Banner */}
      <section className="glass-panel-teal rounded-3xl p-5 lg:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#0A252B] border border-[#2DD4BF]/35 shadow-sm shrink-0 flex items-center justify-center">
            {!avatarFailed ? (
              <img
                src="/src/assets/images/vc_bot_emblem_1797429800265.jpg"
                alt="VC Bot emblem"
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Bot className="w-7 h-7 text-[#2DD4BF]" />
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-[#5EEAD4]">{t.eyebrow}</p>
            <h1 className="text-2xl font-bold text-[#F0FDFA]">{t.title}</h1>
            <p className="text-xs sm:text-sm text-[#CBE7E3] mt-0.5 max-w-2xl">{t.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center p-1 rounded-xl bg-white/8 border border-white/15 text-xs">
            {(
              [
                { id: 'auto', label: t.autoLang },
                { id: 'en', label: t.englishLang },
                { id: 'hi', label: t.hindiLang },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLanguagePref(opt.id)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  languagePref === opt.id
                    ? 'bg-[#0D9488] text-white'
                    : 'text-[#CBE7E3] hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpenMobile((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-[#F0FDFA] cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#2DD4BF]" />
            {t.historyTitle} ({savedChats.length})
          </button>

          <button
            type="button"
            onClick={handleStartNewChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/12 border border-[#2DD4BF]/30 text-xs font-semibold text-[#5EEAD4] hover:bg-white/20 cursor-pointer whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            {t.newChat}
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
              className="p-1.5 rounded-lg text-[#CBE7E3] hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {historySidebarContent}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Desktop History Drawer */}
        <aside className="hidden lg:block lg:col-span-4 glass-card-indigo rounded-2xl p-5">
          {historySidebarContent}
        </aside>

        {/* Active Conversation Panel */}
        <section className="lg:col-span-8 glass-panel rounded-2xl p-5 lg:p-6 flex flex-col min-h-[520px]">
          <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-white/10">
            <div>
              <p className="text-xs font-semibold text-[#5EEAD4]">
                {activeSavedThread ? t.savedConversation : t.freshSession}
              </p>
              <h2 className="text-base font-semibold text-[#F0FDFA]">
                {activeSavedThread
                  ? activeSavedThread.title
                  : `${t.askAnythingPrefix} ${profile.preferredName || profile.firstName || t.friendFallback}`}
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#9CD3CB] tabular-nums">
              {medicines.length} {t.medsWord} · {checkups.length} {t.reportsLinkedWord}
            </span>
          </div>

          {/* Messages Scroll Area */}
          <div ref={messagesContainerRef} className="flex-1 overflow-y-auto py-4 space-y-4 max-h-[380px] pr-1">
            {displayedMessages.length === 0 ? (
              <div className="py-4 space-y-5">
                <div className="p-4 rounded-2xl glass-card-teal text-sm text-[#E2F7F4] leading-relaxed">
                  {t.introBeforeMeds} {profile.preferredName || profile.firstName || t.friendFallback}!{' '}
                  <strong>{medicines.length} {t.introBetweenMedsRx}</strong>,{' '}
                  <strong>{prescriptions.length} {t.introBetweenRxChk}</strong>,{' '}
                  <strong>{checkups.length} {t.introAfterChk}</strong>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#9CD3CB] mb-2">{t.quickQuestionsLabel}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {t.starterPrompts.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void onSendMessage(q)}
                        className="text-left p-3 rounded-xl bg-white/8 border border-white/15 hover:bg-white/15 text-xs font-medium text-[#F0FDFA] transition-colors cursor-pointer"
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
                          ? 'bg-gradient-to-r from-[#0F766E] to-[#0D9488] text-white shadow-sm'
                          : 'bg-[#0F2A33]/90 border border-[#2DD4BF]/25 text-[#F0FDFA]'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {!isUser && isSpeechSupported() && (
                        <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => handleSpeak(msg)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5EEAD4] hover:text-[#99F6E4] cursor-pointer"
                          >
                            {isSpeaking ? (
                              <>
                                <Square className="w-3 h-3" />
                                {t.stop}
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                {t.listen}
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
                <div className="rounded-2xl px-4 py-3 bg-[#0F2A33]/85 border border-[#2DD4BF]/25 text-xs text-[#99F6E4] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2DD4BF]" />
                  {t.thinking}
                </div>
              </div>
            )}
            <div aria-hidden="true" />
          </div>

          {chatError && (
            <div role="alert" className="mb-3 p-3 rounded-xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
              {chatError}
            </div>
          )}

          {/* Input Bar */}
          <form onSubmit={handleSubmit} className="pt-3 border-t border-white/10 space-y-2">
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={inputText}
                onChange={(e) => onChangeInputText(e.target.value)}
                maxLength={1200}
                placeholder={
                  languagePref === 'hi' || appLanguage === 'hi'
                    ? t.inputPlaceholderHi
                    : t.inputPlaceholderEn
                }
                className="glass-input flex-1 px-4 py-3 rounded-xl text-sm"
              />
              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                aria-label="Send message to VC Bot"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{t.send}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#9CD3CB]">{t.hinglishTip}</p>
          </form>
        </section>
      </div>
    </div>
  );
};
