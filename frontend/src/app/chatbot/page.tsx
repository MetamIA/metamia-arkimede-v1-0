"use client";

import { fetchApi } from "@/lib/rete";
import { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Send, Loader2, Database, Sparkles, Brain, Upload, Plus, MessageSquare, History, Trash2, X, Edit2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DocumentParserDialog } from "@/components/document-parser-dialog";
import { HistorySidebar } from "@/components/HistorySidebar";
import { toast } from "sonner";
import Markdown from "@/components/ui/markdown";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};

type ChatSession = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};

const STORAGE_KEY = "arkimede_chatbot_sessions_v2";
const MAX_SESSIONS = 50;

export default function ChatbotPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ChatSession[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sorted = [...parsed].sort((a, b) => b.updatedAt - a.updatedAt);
          setSessions(sorted);
          setCurrentSessionId(sorted[0].id);
          setMessages(sorted[0].messages);
        }
      } catch (e) {
        console.error("Failed to parse sessions", e);
      }
    }
  }, []);

  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, MAX_SESSIONS)));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [sessions]);

  useEffect(() => {
    if (currentSessionId && messages.length > 0) {
      setSessions(prev => {
        const sessionIndex = prev.findIndex(s => s.id === currentSessionId);
        if (sessionIndex === -1) return prev;
        const updatedSessions = [...prev];
        const currentSession = updatedSessions[sessionIndex];
        if (currentSession.messages.length !== messages.length) {
          updatedSessions[sessionIndex] = {
            ...currentSession,
            messages: messages,
            updatedAt: Date.now()
          };
          return updatedSessions;
        }
        return prev;
      });
    }
  }, [messages, currentSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
  };

  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  };

  const createNewSession = () => {
    const newId = Date.now().toString();
    const newSession: ChatSession = {
      id: newId,
      title: "Nuova Conversazione",
      messages: [],
      updatedAt: Date.now(),
    };
    setSessions(prev => [newSession, ...prev].slice(0, MAX_SESSIONS));
    setCurrentSessionId(newId);
    setMessages([]);
    setInputValue("");
    inputRef.current?.focus();
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) {
      setCurrentSessionId(null);
      setMessages([]);
    }
    toast.success("Conversazione rimossa");
  };

  const renameSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const session = sessions.find(s => s.id === id);
    if (!session) return;
    const newTitle = window.prompt("Rinomina conversazione:", session.title);
    if (newTitle && newTitle.trim()) {
      setSessions(prev => prev.map(s =>
        s.id === id ? { ...s, title: newTitle.trim() } : s
      ));
      toast.success("Conversazione rinominata");
    }
  };

  const switchSession = (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (session) {
      setCurrentSessionId(id);
      setMessages(session.messages);
      setInputValue("");
      inputRef.current?.focus();
    }
  };

  const handleExampleClick = (text: string) => {
    setInputValue(text);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    let sessionId = currentSessionId;
    const userMessageContent = inputValue.trim();

    if (!sessionId) {
      const newId = Date.now().toString();
      const newSession: ChatSession = {
        id: newId,
        title: userMessageContent.slice(0, 40) + (userMessageContent.length > 40 ? "..." : ""),
        messages: [],
        updatedAt: Date.now(),
      };
      setSessions(prev => [newSession, ...prev]);
      setCurrentSessionId(newId);
      sessionId = newId;
    } else {
      setSessions(prev => prev.map(s =>
        s.id === sessionId && s.messages.length === 0
          ? { ...s, title: userMessageContent.slice(0, 40) + (userMessageContent.length > 40 ? "..." : "") }
          : s
      ));
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userMessageContent,
      timestamp: Date.now(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInputValue("");
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchApi("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok) throw new Error(`Errore server: ${response.status}`);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("Nessuna risposta dal server");

      let assistantMessage = "";
      const assistantMessageId = (Date.now() + 1).toString();

      setMessages((prev) => [
        ...prev,
        { id: assistantMessageId, role: "assistant", content: "", timestamp: Date.now() },
      ]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        assistantMessage += text;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMessageId ? { ...m, content: assistantMessage } : m
          )
        );
      }
    } catch (err) {
      console.error("Chat error:", err);
      setError(err instanceof Error ? err.message : "Errore sconosciuto");
      toast.error("Errore durante la generazione della risposta");
    } finally {
      setIsLoading(false);
    }
  };

  const currentSession = sessions.find(s => s.id === currentSessionId);

  return (
    <div className="flex h-full">
      {/* Chat History Sidebar */}
      <HistorySidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        isOpen={historyOpen}
        onToggle={() => setHistoryOpen(!historyOpen)}
        onNew={createNewSession}
        onSelect={switchSession}
        onDelete={deleteSession}
        emptyLabel="Nessuna conversazione"
      />

      {/* Main Chat Area */}
      <div className="chat">
        {/* Slim Header */}
        <div className="chat-header" style={{ padding: "10px 20px" }}>
          <div className="chat-title" style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 10 }}>
            <Brain size={18} style={{ color: "var(--violet-bright)" }} />
            ENTERPRISE ARCHITECT
            <Badge variant="outline" style={{ fontSize: 9, height: 18, padding: "0 6px", fontWeight: 600, background: "rgba(91,55,227,0.1)", color: "var(--violet-bright)", borderColor: "rgba(91,55,227,0.2)" }}>
              SINC-PRO
            </Badge>
          </div>
          <div className="chat-actions" style={{ gap: 6 }}>
            <DocumentParserDialog
              onSuccess={() => toast.success("Database aggiornato")}
              trigger={
                <button className="icon-btn" style={{ width: 32, height: 32, fontSize: 11 }} title="Document Parser">
                  <Upload size={13} />
                </button>
              }
            />
            <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 8px", height: 28, borderRadius: 6, background: "rgba(255,255,255,0.03)", border: "1px solid var(--ink-line)", fontSize: 10, color: "var(--mist-dim)" }}>
              <Sparkles size={11} style={{ color: "#eab308" }} />
              OpenAI GPT-5.4 mini
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="messages" style={{ padding: "20px 24px", gap: 16 }}>
          {messages.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" style={{ width: 48, height: 48 }}>
                <Database size={22} style={{ color: "var(--violet-bright)" }} />
              </div>
              <h3>Come posso supportare il tuo business?</h3>
              <p>Interroga il database aziendale in linguaggio naturale per ottenere insight su applicazioni, tecnologie e infrastrutture.</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 20, textAlign: "left" }}>
                {[
                  "Quali sono le applicazioni più critiche?",
                  "Analisi delle tecnologie legacy",
                  "Distribuzione geografica dell'infrastruttura",
                  "Elenco applicazioni migrate nel cloud"
                ].map((text) => (
                  <div
                    key={text}
                    onClick={() => handleExampleClick(text)}
                    style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--ink-line)", background: "rgba(255,255,255,0.02)", cursor: "pointer", fontSize: 12, color: "var(--mist)", transition: "border-color 0.15s", lineHeight: 1.4 }}
                    className="hover:border-[var(--violet-bright)]/40"
                  >
                    {text}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`msg ${msg.role}`}>
                <div className={`avatar ${msg.role === "assistant" ? "ai" : "human"}`}>
                  {msg.role === "assistant" ? <Brain size={16} style={{ color: "var(--violet-bright)" }} /> : <span style={{ fontSize: 12, fontWeight: 600, color: "var(--mist)" }}>U</span>}
                </div>
                <div className={msg.role === "user" ? "bubble" : "bubble vetro"} style={msg.role === "user" ? { background: "linear-gradient(135deg, var(--violet), var(--violet-bright))", borderTopRightRadius: 4, boxShadow: "0 8px 24px -10px rgba(91,55,227,0.5)" } : {}}>
                  {msg.role === "assistant" && (
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, paddingBottom: 8, borderBottom: "1px solid var(--ink-line)", fontSize: 10, color: "var(--violet-bright)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      <Sparkles size={11} />
                      Analisi Certificata
                    </div>
                  )}
                  {msg.role === "assistant" ? (
                    <Markdown testo={msg.content} />
                  ) : (
                    <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55, fontSize: 13.5 }}>{msg.content}</p>
                  )}
                </div>
              </div>
            ))
          )}

          {error && (
            <div style={{ textAlign: "center", padding: "12px 16px", borderRadius: 10, border: "1px solid rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.05)", fontSize: 12, color: "#ef4444" }}>
              ERRORE: {error}
            </div>
          )}

          {isLoading && (
            <div className="msg">
              <div className="avatar ai">
                <Brain size={16} style={{ color: "var(--violet-bright)" }} />
              </div>
              <div className="bubble vetro" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", gap: 3 }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--violet-bright)", animation: "bounce 1.4s infinite ease-in-out both" }} />
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--violet-bright)", animation: "bounce 1.4s infinite ease-in-out both", animationDelay: "0.16s" }} />
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--violet-bright)", animation: "bounce 1.4s infinite ease-in-out both", animationDelay: "0.32s" }} />
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: "var(--violet-bright)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Analisi in corso...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <div className="composer" style={{ padding: "12px 20px 16px" }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", gap: 8, alignItems: "flex-end", width: "100%" }}>
            <textarea
              ref={inputRef as any}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Chiedi qualcosa sull'architettura..."
              disabled={isLoading}
              rows={1}
              style={{ flex: 1, background: "var(--ink-panel)", border: "1px solid var(--ink-line)", borderRadius: 10, padding: "10px 14px", color: "var(--white)", fontFamily: "var(--font-plex), sans-serif", fontSize: 13.5, outline: "none", resize: "none", minHeight: 40, maxHeight: 120, lineHeight: 1.4 }}
              onFocus={(e) => { e.target.style.borderColor = "rgba(91,55,227,0.55)"; e.target.style.boxShadow = "0 0 0 3px rgba(91,55,227,0.12)"; }}
              onBlur={(e) => { e.target.style.borderColor = "var(--ink-line)"; e.target.style.boxShadow = "none"; }}
              onInput={(e) => { const el = e.currentTarget; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px'; }}
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="send-btn"
              style={{ width: 40, height: 40, borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, var(--violet), var(--violet-bright))", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px -8px rgba(91,55,227,0.6)", transition: "transform 0.15s ease", opacity: isLoading || !inputValue.trim() ? 0.5 : 1 }}
              onMouseEnter={(e) => { if (!isLoading && inputValue.trim()) e.currentTarget.style.transform = "translateY(-2px)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}
            >
              {isLoading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Send size={15} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}