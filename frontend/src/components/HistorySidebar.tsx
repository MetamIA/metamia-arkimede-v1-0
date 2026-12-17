"use client";

import { ChevronLeft, ChevronRight, MessageSquare, Plus, X } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface HistorySession {
  id: string;
  title: string;
  messages?: { id: string; role: string; content: string; timestamp: number }[];
  updatedAt: number;
  mode?: "infrastructure" | "application";
}

interface HistorySidebarProps {
  sessions: HistorySession[];
  currentSessionId: string | null;
  isOpen: boolean;
  onToggle: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  emptyLabel?: string;
  showMode?: boolean;
}

export function HistorySidebar({
  sessions,
  currentSessionId,
  isOpen,
  onToggle,
  onNew,
  onSelect,
  onDelete,
  emptyLabel = "Nessuna sessione",
  showMode = false,
}: HistorySidebarProps) {
  return (
    <aside className={`sidebar ${!isOpen ? "collapsed" : ""}`} style={{ width: isOpen ? 240 : 64 }}>
      <div className="sidebar-head" style={{ padding: "0 4px 16px" }}>
        <div className="logo">
          <MessageSquare size={18} style={{ color: "var(--violet-bright)", flexShrink: 0 }} />
          {isOpen && <span style={{ fontSize: 14, fontWeight: 600, color: "var(--white)" }}>Storico</span>}
        </div>
        <button
          onClick={onToggle}
          className="collapse-btn"
          title={isOpen ? "Comprimi" : "Espandi"}
        >
          {isOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>
      </div>

      <nav className="nav" style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <button
          onClick={onNew}
          className="nav-item"
          style={{
            background: "linear-gradient(135deg, rgba(91,55,227,0.15), rgba(34,211,238,0.08))",
            borderColor: "rgba(91,55,227,0.3)",
            marginBottom: 8,
            justifyContent: isOpen ? "flex-start" : "center",
            cursor: "pointer",
          }}
          title="Nuova sessione"
        >
          <Plus size={18} />
          {isOpen && <span>Nuova Sessione</span>}
        </button>

        <ScrollArea className="flex-1" style={{ margin: "0 -4px", padding: "0 4px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {sessions.length === 0 ? (
              <div style={{ padding: "20px 12px", textAlign: "center", color: "var(--mist-dim)", fontSize: 12 }}>
                {isOpen ? emptyLabel : ""}
              </div>
            ) : (
              sessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => onSelect(session.id)}
                  className={`nav-item${currentSessionId === session.id ? " active" : ""}`}
                  style={{
                    cursor: "pointer",
                    flexDirection: isOpen ? "row" : "column",
                    gap: isOpen ? 10 : 4,
                    padding: isOpen ? "8px 10px" : "10px",
                    alignItems: isOpen ? "center" : "center",
                  }}
                  title={session.title}
                >
                  <MessageSquare size={14} style={{ flexShrink: 0, opacity: 0.6 }} />
                  {isOpen && (
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 500,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {session.title}
                      </div>
                      <div style={{ fontSize: 10, color: "var(--mist-dim)", marginTop: 1 }}>
                        {showMode && session.mode ? `${session.mode === "infrastructure" ? "INFRA" : "APP"} · ` : ""}
                        {session.messages?.length || 0} msg ·{" "}
                        {new Date(session.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  )}
                  {isOpen && (
                    <button
                      onClick={(e) => onDelete(session.id, e)}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--mist-dim)",
                        cursor: "pointer",
                        padding: 2,
                        flexShrink: 0,
                        opacity: 0,
                        transition: "opacity 0.15s",
                      }}
                      className="del-btn"
                      title="Elimina"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </nav>
    </aside>
  );
}