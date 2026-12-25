"use client";

import { fetchApi } from "@/lib/rete";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  History,
  Loader2,
  RotateCcw,
  Filter,
  FileText,
  Database,
  Network,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Activity,
  BarChart3,
  Layers
} from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Changelog {
  id: number;
  createdAt: string;
  actionType: "document_parse" | "manual_edit" | "rollback";
  entityType: "application" | "technology" | "infrastructure";
  entityId: number | null;
  entityAlias: string | null;
  changes: any;
  confidence: number | null;
  snapshotId: number | null;
  status: "pending" | "approved" | "rejected" | "applied";
}

interface Snapshot {
  id: number;
  createdAt: string;
  description: string | null;
  changesCount: number;
}

interface Stats {
  total: number;
  byStatus: {
    pending: number;
    approved: number;
    rejected: number;
    applied: number;
  };
  byEntityType: {
    application: number;
    technology: number;
    infrastructure: number;
  };
  confidence: {
    average: number;
    highConfidence: number;
    mediumConfidence: number;
    lowConfidence: number;
  };
  recentActivity: {
    last24Hours: number;
    last7Days: number;
    last30Days: number;
  };
}

const statusConfig: Record<string, { label: string; dot: string }> = {
  applied: { label: "Applicata", dot: "#22c55e" },
  approved: { label: "Approvata", dot: "#3b82f6" },
  rejected: { label: "Rifiutata", dot: "#ef4444" },
  pending: { label: "Pendente", dot: "#eab308" },
};

export default function ChangelogsPage() {
  const [changelogs, setChangelogs] = useState<Changelog[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<number | null>(null);

  const [filterEntityType, setFilterEntityType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterActionType, setFilterActionType] = useState<string>("all");

  useEffect(() => {
    loadData();
  }, [filterEntityType, filterStatus, filterActionType]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterEntityType !== "all") params.append("entity_type", filterEntityType);
      if (filterStatus !== "all") params.append("status", filterStatus);
      if (filterActionType !== "all") params.append("action_type", filterActionType);
      params.append("limit", "50");

      const [changelogsRes, snapshotsRes, statsRes] = await Promise.all([
        fetchApi(`/api/changelogs?${params.toString()}`),
        fetchApi("/api/snapshots?limit=20"),
        fetchApi("/api/changelogs/stats"),
      ]);

      const [changelogsData, snapshotsData, statsData] = await Promise.all([
        changelogsRes.json(),
        snapshotsRes.json(),
        statsRes.json(),
      ]);

      setChangelogs(changelogsData);
      setSnapshots(snapshotsData);
      setStats(statsData);
    } catch (error) {
      toast.error("Errore nel caricamento dei dati");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (snapshotId: number) => {
    if (!confirm(`Sei sicuro di voler ripristinare lo snapshot #${snapshotId}?`)) return;
    setRestoring(snapshotId);
    try {
      const response = await fetchApi(`/api/snapshots/${snapshotId}/restore`, { method: "POST" });
      const data = await response.json();
      if (response.ok) {
        toast.success(`Snapshot #${snapshotId} ripristinato!`);
        loadData();
      } else {
        toast.error(data.error || "Errore durante il ripristino");
      }
    } catch (error) {
      toast.error("Errore durante il ripristino");
    } finally {
      setRestoring(null);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString("it-IT", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  const getEntityIcon = (type: string) => {
    switch (type) {
      case "application": return <FileText className="h-4 w-4" />;
      case "technology": return <Database className="h-4 w-4" />;
      case "infrastructure": return <Network className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <main className="min-h-full">
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="flex items-center justify-center h-[60vh]">
            <Loader2 className="h-8 w-8 animate-spin" style={{ color: "var(--violet)" }} />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-full" style={{ color: "var(--white)" }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
        {/* Header */}
        <div className="mb-8">
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, rgba(91,55,227,0.2), rgba(34,211,238,0.1))", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Activity size={18} style={{ color: "var(--violet-bright)" }} />
            </div>
            <div>
              <h1 className="text-xl font-bold" style={{ fontFamily: "var(--font-grotesk), sans-serif" }}>
                Storico Modifiche
              </h1>
              <p style={{ fontSize: 13, color: "var(--mist)" }}>
                Visualizza e gestisci tutte le modifiche al database con rollback
              </p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)" }}>
              <div style={{ fontSize: 11, color: "var(--mist)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Modifiche Totali</div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "var(--font-grotesk), sans-serif" }}>{stats.total}</div>
              <div style={{ fontSize: 12, color: "var(--mist-dim)", marginTop: 4 }}>{stats.recentActivity.last24Hours} nelle ultime 24h</div>
            </div>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)" }}>
              <div style={{ fontSize: 11, color: "var(--mist)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Confidence Media</div>
              <div style={{ fontSize: 28, fontWeight: 700, fontFamily: "var(--font-grotesk), sans-serif" }}>{Math.round(stats.confidence.average * 100)}%</div>
              <div style={{ fontSize: 12, color: "var(--mist-dim)", marginTop: 4 }}>{stats.confidence.highConfidence} ad alta confidence</div>
            </div>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)" }}>
              <div style={{ fontSize: 11, color: "var(--mist)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Per Tipo</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--mist)" }}>Applicazioni</span><span style={{ fontWeight: 600 }}>{stats.byEntityType.application}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--mist)" }}>Tecnologie</span><span style={{ fontWeight: 600 }}>{stats.byEntityType.technology}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--mist)" }}>Infrastrutture</span><span style={{ fontWeight: 600 }}>{stats.byEntityType.infrastructure}</span></div>
              </div>
            </div>
            <div style={{ padding: "16px 20px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)" }}>
              <div style={{ fontSize: 11, color: "var(--mist)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Per Status</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--mist)" }}>Applicate</span><span style={{ fontWeight: 600, color: "#22c55e" }}>{stats.byStatus.applied}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--mist)" }}>Pendenti</span><span style={{ fontWeight: 600, color: "#eab308" }}>{stats.byStatus.pending}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--mist)" }}>Rifiutate</span><span style={{ fontWeight: 600, color: "#ef4444" }}>{stats.byStatus.rejected}</span></div>
              </div>
            </div>
          </div>
        )}

        {/* Filters Section */}
        <div style={{ marginBottom: 20, padding: "14px 18px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Filter size={14} style={{ color: "var(--mist-dim)", flexShrink: 0 }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flex: 1 }}>
            <Select value={filterEntityType} onValueChange={setFilterEntityType}>
              <SelectTrigger style={{ height: 32, fontSize: 12, minWidth: 130, background: "rgba(255,255,255,0.03)", border: "1px solid var(--ink-line)" }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i tipi</SelectItem>
                <SelectItem value="application">Applicazioni</SelectItem>
                <SelectItem value="technology">Tecnologie</SelectItem>
                <SelectItem value="infrastructure">Infrastrutture</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger style={{ height: 32, fontSize: 12, minWidth: 130, background: "rgba(255,255,255,0.03)", border: "1px solid var(--ink-line)" }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti gli stati</SelectItem>
                <SelectItem value="applied">Applicate</SelectItem>
                <SelectItem value="pending">Pendenti</SelectItem>
                <SelectItem value="approved">Approvate</SelectItem>
                <SelectItem value="rejected">Rifiutate</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterActionType} onValueChange={setFilterActionType}>
              <SelectTrigger style={{ height: 32, fontSize: 12, minWidth: 130, background: "rgba(255,255,255,0.03)", border: "1px solid var(--ink-line)" }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le azioni</SelectItem>
                <SelectItem value="document_parse">Document Parse</SelectItem>
                <SelectItem value="manual_edit">Modifica Manuale</SelectItem>
                <SelectItem value="rollback">Rollback</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Snapshots */}
        <div style={{ marginBottom: 20, padding: "18px 20px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <RotateCcw size={15} style={{ color: "var(--violet-bright)" }} />
            <span style={{ fontSize: 14, fontWeight: 600, fontFamily: "var(--font-grotesk), sans-serif" }}>Snapshot Disponibili</span>
            <span style={{ fontSize: 11, color: "var(--mist-dim)", marginLeft: "auto" }}>Ripristina a uno stato precedente</span>
          </div>
          {snapshots.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "var(--mist-dim)", fontSize: 13 }}>
              Nessuno snapshot disponibile
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {snapshots.map((snapshot) => (
                <div key={snapshot.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: 8, border: "1px solid var(--ink-line)", background: "rgba(255,255,255,0.015)" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>Snapshot #{snapshot.id}</span>
                      <Badge variant="outline" style={{ fontSize: 9, height: 18, padding: "0 6px" }}>{snapshot.changesCount} modifiche</Badge>
                    </div>
                    <p style={{ fontSize: 12, color: "var(--mist)", margin: "2px 0" }}>{snapshot.description || "Nessuna descrizione"}</p>
                    <p style={{ fontSize: 11, color: "var(--mist-dim)" }}>{formatDate(snapshot.createdAt)}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRestore(snapshot.id)}
                    disabled={restoring === snapshot.id}
                    style={{ height: 30, fontSize: 11, borderRadius: 8, borderColor: "var(--ink-line)", background: "rgba(255,255,255,0.03)", color: "var(--mist)", flexShrink: 0 }}
                  >
                    {restoring === snapshot.id ? (
                      <><Loader2 className="mr-1.5 h-3 w-3 animate-spin" />Ripristino...</>
                    ) : (
                      <><RotateCcw className="mr-1.5 h-3 w-3" />Ripristina</>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Changelog List */}
        <div style={{ padding: "18px 20px", borderRadius: 12, border: "1px solid var(--ink-line)", background: "var(--ink-panel)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <Layers size={15} style={{ color: "var(--violet-bright)" }} />
            <span style={{ fontSize: 14, fontWeight: 600, fontFamily: "var(--font-grotesk), sans-serif" }}>Log Modifiche</span>
            <span style={{ fontSize: 11, color: "var(--mist-dim)", marginLeft: "auto" }}>Cronologia con timestamp</span>
          </div>
          {changelogs.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "var(--mist-dim)", fontSize: 13 }}>
              Nessuna modifica trovata con i filtri selezionati
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {changelogs.map((log) => {
                const sc = statusConfig[log.status] || { label: log.status, dot: "#94a3b8" };
                return (
                  <div key={log.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 14px", borderRadius: 8, border: "1px solid var(--ink-line)", background: "rgba(255,255,255,0.015)" }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: sc.dot, marginTop: 5, flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 11, color: "var(--mist)", opacity: 0.8 }}>{getEntityIcon(log.entityType)}</span>
                        <Badge variant="outline" style={{ fontSize: 9, height: 18, padding: "0 6px", background: "rgba(255,255,255,0.03)" }}>{log.entityType}</Badge>
                        <span style={{ fontSize: 10, color: "var(--mist-dim)", textTransform: "uppercase", letterSpacing: "0.03em" }}>{log.actionType.replace("_", " ")}</span>
                        {log.entityAlias && <span style={{ fontSize: 11, fontFamily: "monospace", color: "var(--mist)" }}>{log.entityAlias}</span>}
                        {log.confidence !== null && (
                          <Badge variant={log.confidence >= 0.8 ? "default" : "secondary"} style={{ fontSize: 9, height: 17, padding: "0 5px" }}>
                            {Math.round(log.confidence * 100)}%
                          </Badge>
                        )}
                        {log.snapshotId && <Badge variant="outline" style={{ fontSize: 9, height: 17, padding: "0 5px" }}>#{log.snapshotId}</Badge>}
                        <span style={{ fontSize: 10, color: "var(--mist-dim)", marginLeft: "auto" }}>{formatDate(log.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}