import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, Loader2, MessageCircle, Send, Sparkles, X } from "lucide-react";

import { askRankLensAssistant } from "@/lib/api/chatbot.functions";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const WELCOME_MESSAGE =
  "Hi! I'm the RankLens assistant. I can help with local SEO, Google Business Profile optimisation, website audits, and using RankLens. What would you like to know?";

const SUGGESTED_QUESTIONS = [
  "How can I improve my Google Maps visibility?",
  "What does my RankLens audit score mean?",
  "What should I fix first on my website?",
];

export function RankLensChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: WELCOME_MESSAGE },
  ]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timeout = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timeout);
    }
  }, [isOpen]);

  const sendMessage = async (rawMessage: string) => {
    const content = rawMessage.trim();
    if (!content || isLoading || content.length > 1200) return;

    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setDraft("");
    setIsLoading(true);

    try {
      const result = await askRankLensAssistant({
        data: {
          messages: nextMessages
            .filter((message, index) => !(index === 0 && message.content === WELCOME_MESSAGE))
            .slice(-10),
        },
      });
      setMessages((current) => [...current, { role: "assistant", content: result.reply }]);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "I couldn't send that message. Please try again.";
      setMessages((current) => [...current, { role: "assistant", content: message }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const resetChat = () => {
    if (isLoading) return;
    setMessages([{ role: "assistant", content: WELCOME_MESSAGE }]);
    setDraft("");
  };

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {isOpen ? (
        <section
          aria-label="RankLens AI chat"
          className="flex h-[min(680px,calc(100dvh-110px))] max-h-[min(680px,calc(100dvh-110px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lift"
        >
          <header className="flex items-center gap-3 bg-ink px-4 py-4 text-ink-foreground">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <Sparkles className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-semibold">RankLens AI</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-pass" />
                Here to help
              </p>
            </div>
            <button
              type="button"
              onClick={resetChat}
              disabled={isLoading}
              className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-white/10 hover:text-ink-foreground disabled:opacity-40"
              aria-label="Start a new conversation"
              title="New conversation"
            >
              <span className="text-xs font-medium">New</span>
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-white/10 hover:text-ink-foreground"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div
            className="flex-1 space-y-4 overflow-y-auto bg-background px-4 py-5"
            aria-live="polite"
            aria-relevant="additions"
          >
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Bot className="h-4 w-4" aria-hidden />
              </div>
              <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-3 text-sm leading-relaxed text-foreground shadow-sm">
                {WELCOME_MESSAGE}
              </div>
            </div>

            {messages.slice(1).map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`flex ${message.role === "user" ? "justify-end" : "items-start gap-2.5"}`}
              >
                {message.role === "assistant" ? (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Bot className="h-4 w-4" aria-hidden />
                  </div>
                ) : null}
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-3 text-sm leading-relaxed ${
                    message.role === "user"
                      ? "rounded-tr-sm bg-primary text-primary-foreground"
                      : "rounded-tl-sm border border-border bg-card text-foreground shadow-sm"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {messages.length === 1 ? (
              <div className="space-y-2 pl-9">
                <p className="text-xs font-medium text-muted-foreground">Try asking</p>
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => void sendMessage(question)}
                    className="block w-full rounded-xl border border-border bg-card px-3 py-2.5 text-left text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-surface-subtle"
                  >
                    {question}
                  </button>
                ))}
              </div>
            ) : null}

            {isLoading ? (
              <div className="flex items-start gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Bot className="h-4 w-4" aria-hidden />
                </div>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-3 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Thinking…
                </div>
              </div>
            ) : null}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-border bg-card p-3">
            <div className="flex items-end gap-2 rounded-xl border border-input bg-background p-1.5 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={1200}
                placeholder="Ask RankLens anything…"
                aria-label="Your message"
                className="min-h-10 min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!draft.trim() || isLoading}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              AI can make mistakes. Check important SEO decisions.
            </p>
          </form>
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close RankLens AI chat" : "Open RankLens AI chat"}
        aria-expanded={isOpen}
        className="group flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift transition-all duration-200 hover:-translate-y-1 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30"
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageCircle className="h-6 w-6 transition-transform group-hover:scale-110" />
        )}
      </button>
    </div>
  );
}
