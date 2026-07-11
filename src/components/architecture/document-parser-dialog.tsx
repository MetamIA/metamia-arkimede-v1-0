"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, FileText, CheckCircle2, AlertCircle, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";

interface ParsedChange {
  type: "application" | "technology" | "infrastructure";
  action: "create" | "update";
  id?: number;
  alias?: string;
  data: Record<string, any>;
  confidence: number;
}

interface ParseResult {
  success: boolean;
  changes: ParsedChange[];
  summary: {
    total: number;
    applications: number;
    technologies: number;
    infrastructure: number;
    creates: number;
    updates: number;
  };
  filtered?: {
    lowConfidence: number;
    totalParsed: number;
  };
  sizeWarning?: {
    level: "info" | "warning" | "critical";
    message: string;
    estimatedTokens: number;
  };
  documentStats?: {
    characters: number;
    estimatedTokens: number;
  };
}

interface DocumentParserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function DocumentParserDialog({ open, onOpenChange, onSuccess }: DocumentParserDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [selectedChanges, setSelectedChanges] = useState<Set<number>>(new Set());

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setParseResult(null);
      setSelectedChanges(new Set());
    }
  };

  const handleParseDocument = async () => {
    if (!file) return;

    setParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/parse-document", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        setParseResult(data);
        setSelectedChanges(new Set(data.changes.map((_: any, idx: number) => idx)));
        
        let message = `Documento analizzato: ${data.summary.total} modifiche trovate`;
        if (data.filtered?.lowConfidence > 0) {
          message += ` (${data.filtered.lowConfidence} modifiche a bassa confidence filtrate)`;
        }
        toast.success(message);
      } else {
        toast.error(data.message || data.error || "Errore durante l'analisi del documento");
      }
    } catch (error) {
      toast.error("Errore durante l'analisi del documento");
      console.error(error);
    } finally {
      setParsing(false);
    }
  };

  const handleCommitChanges = async () => {
    if (!parseResult) return;

    const changesToCommit = parseResult.changes.filter((_, idx) => selectedChanges.has(idx));

    if (changesToCommit.length === 0) {
      toast.error("Seleziona almeno una modifica da applicare");
      return;
    }

    setCommitting(true);
    try {
      const response = await fetch("/api/commit-changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes: changesToCommit }),
      });

      const data = await response.json();

      if (data.success) {
        toast.success(data.message || `${data.applied.length} modifiche applicate con successo`);
        if (data.errors.length > 0) {
          toast.error(`${data.errors.length} modifiche fallite`);
        }
        
        // Reset state and close dialog
        setFile(null);
        setParseResult(null);
        setSelectedChanges(new Set());
        onOpenChange(false);
        
        // Call onSuccess callback
        if (onSuccess) {
          onSuccess();
        }
      } else {
        toast.error(data.error || "Errore durante l'applicazione delle modifiche");
      }
    } catch (error) {
      toast.error("Errore durante l'applicazione delle modifiche");
      console.error(error);
    } finally {
      setCommitting(false);
    }
  };

  const toggleChange = (idx: number) => {
    const newSelected = new Set(selectedChanges);
    if (newSelected.has(idx)) {
      newSelected.delete(idx);
    } else {
      newSelected.add(idx);
    }
    setSelectedChanges(newSelected);
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) return "default";
    if (confidence >= 0.6) return "secondary";
    return "destructive";
  };

  const getWarningStyle = (level?: string) => {
    switch (level) {
      case "critical":
        return {
          border: "border-red-500/20",
          bg: "bg-red-500/5",
          icon: <AlertCircle className="h-4 w-4 text-red-600" />,
        };
      case "warning":
        return {
          border: "border-yellow-500/20",
          bg: "bg-yellow-500/5",
          icon: <AlertCircle className="h-4 w-4 text-yellow-600" />,
        };
      case "info":
        return {
          border: "border-blue-500/20",
          bg: "bg-blue-500/5",
          icon: <AlertCircle className="h-4 w-4 text-blue-600" />,
        };
      default:
        return {
          border: "border-yellow-500/20",
          bg: "bg-yellow-500/5",
          icon: <AlertCircle className="h-4 w-4 text-yellow-600" />,
        };
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Document Parsing AI
          </DialogTitle>
          <DialogDescription>
            Carica un documento per estrarre automaticamente informazioni su applicazioni, tecnologie e infrastrutture
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Security Info */}
          <Alert className="border-primary/20 bg-primary/5">
            <Shield className="h-4 w-4" />
            <AlertDescription>
              <strong>Sicurezza:</strong> Validazione documenti, filtro automatico modifiche a bassa confidence, sistema di rollback con snapshot
            </AlertDescription>
          </Alert>

          {/* Upload Section */}
          {!parseResult && (
            <Card>
              <CardContent className="p-6">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <label
                      htmlFor="file-upload-dialog"
                      className="flex-1 flex items-center justify-center border-2 border-dashed rounded-lg p-8 cursor-pointer hover:bg-muted/50 transition-colors"
                    >
                      <div className="text-center">
                        <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                        <p className="text-sm font-medium mb-1">
                          {file ? file.name : "Clicca per caricare o trascina qui"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          TXT, CSV, JSON, MD (max 5MB)
                        </p>
                      </div>
                      <input
                        id="file-upload-dialog"
                        type="file"
                        className="hidden"
                        accept=".txt,.csv,.json,.md"
                        onChange={handleFileChange}
                      />
                    </label>
                  </div>

                  <Button
                    onClick={handleParseDocument}
                    disabled={!file || parsing}
                    className="w-full"
                  >
                    {parsing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Analisi in corso...
                      </>
                    ) : (
                      <>
                        <FileText className="mr-2 h-4 w-4" />
                        Analizza Documento
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Results */}
          {parseResult && (
            <>
              {/* Size Warning */}
              {parseResult.sizeWarning && (
                <Alert className={`${getWarningStyle(parseResult.sizeWarning.level).border} ${getWarningStyle(parseResult.sizeWarning.level).bg}`}>
                  {getWarningStyle(parseResult.sizeWarning.level).icon}
                  <AlertDescription>
                    <strong>Avviso:</strong> {parseResult.sizeWarning.message}
                  </AlertDescription>
                </Alert>
              )}

              {/* Filtered Warning */}
              {parseResult.filtered && parseResult.filtered.lowConfidence > 0 && (
                <Alert className="border-yellow-500/20 bg-yellow-500/5">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription>
                    <strong>Filtro Automatico:</strong> {parseResult.filtered.lowConfidence} modifiche con confidence &lt; 40% escluse
                  </AlertDescription>
                </Alert>
              )}

              {/* Summary */}
              <Card>
                <CardContent className="p-4">
                  <h4 className="font-semibold mb-3">Riepilogo - {parseResult.summary.total} modifiche</h4>
                  <div className="grid grid-cols-5 gap-3">
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-xl font-bold">{parseResult.summary.applications}</div>
                      <div className="text-xs text-muted-foreground">Apps</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-xl font-bold">{parseResult.summary.technologies}</div>
                      <div className="text-xs text-muted-foreground">Tech</div>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <div className="text-xl font-bold">{parseResult.summary.infrastructure}</div>
                      <div className="text-xs text-muted-foreground">Infra</div>
                    </div>
                    <div className="text-center p-3 bg-green-100 dark:bg-green-900/20 rounded-lg">
                      <div className="text-xl font-bold">{parseResult.summary.creates}</div>
                      <div className="text-xs text-muted-foreground">Create</div>
                    </div>
                    <div className="text-center p-3 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                      <div className="text-xl font-bold">{parseResult.summary.updates}</div>
                      <div className="text-xs text-muted-foreground">Update</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Changes List */}
              <div className="max-h-[300px] overflow-y-auto space-y-2 border rounded-lg p-3">
                <p className="text-sm font-medium mb-2">Modifiche ({selectedChanges.size} selezionate)</p>
                {parseResult.changes.map((change, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedChanges.has(idx) ? "bg-primary/5 border-primary" : "hover:bg-muted/50"
                    }`}
                    onClick={() => toggleChange(idx)}
                  >
                    <input
                      type="checkbox"
                      checked={selectedChanges.has(idx)}
                      onChange={() => toggleChange(idx)}
                      className="mt-1"
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <Badge variant={change.action === "create" ? "default" : "secondary"} className="text-xs">
                          {change.action.toUpperCase()}
                        </Badge>
                        <Badge variant="outline" className="text-xs">{change.type}</Badge>
                        {change.alias && <span className="font-mono text-xs">{change.alias}</span>}
                        <Badge variant={getConfidenceBadge(change.confidence)} className="ml-auto text-xs">
                          {Math.round(change.confidence * 100)}%
                        </Badge>
                      </div>
                      <p className="text-sm font-medium">{change.data.name || change.data.alias || "Unnamed"}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {Object.entries(change.data).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(" • ")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setFile(null);
                    setParseResult(null);
                    setSelectedChanges(new Set());
                  }}
                >
                  Annulla
                </Button>
                <Button
                  onClick={handleCommitChanges}
                  disabled={selectedChanges.size === 0 || committing}
                >
                  {committing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Applicazione...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Applica {selectedChanges.size} Modifiche
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
