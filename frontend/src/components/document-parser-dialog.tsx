"use client";

import { fetchApi } from "@/lib/rete";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, FileText, CheckCircle2, AlertCircle, Loader2, Shield, AlertTriangle, Download } from "lucide-react";
import { toast } from "sonner";
import * as ExcelJS from "exceljs";

interface ParsedChange {
  type: "application" | "technology" | "infrastructure";
  action: "create" | "update";
  id?: number;
  alias?: string;
  data: Record<string, any>;
  confidence: number;
}

interface SizeWarning {
  level: "info" | "warning" | "critical";
  message: string;
  estimatedTokens: number;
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
  sizeWarning?: SizeWarning;
  documentStats?: {
    characters: number;
    estimatedTokens: number;
  };
}

interface DocumentParserDialogProps {
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function DocumentParserDialog({ trigger, onSuccess }: DocumentParserDialogProps) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [selectedChanges, setSelectedChanges] = useState<Set<number>>(new Set());
  const [downloading, setDownloading] = useState(false);

  const handleDownloadMetamodel = async () => {
    setDownloading(true);
    try {
      const [appsRes, techsRes, farmsRes, machinesRes, capsRes, settingsRes] = await Promise.all([
        fetchApi("/api/applications"),
        fetchApi("/api/technologies"),
        fetchApi("/api/farms"),
        fetchApi("/api/machines"),
        fetchApi("/api/capabilities"),
        fetchApi("/api/settings")
      ]);

      const [applications, technologies, farms, machines, capabilities, settingsData] = await Promise.all([
        appsRes.json(),
        techsRes.json(),
        farmsRes.json(),
        machinesRes.json(),
        capsRes.json(),
        settingsRes.json()
      ]);

      const workbook = new ExcelJS.Workbook();
      
      // 0. Settings Sheet
      const settingsSheet = workbook.addWorksheet("0.Settings");
      const settingsByType: Record<string, string[]> = {};
      settingsData.forEach((s: any) => {
        if (!settingsByType[s.category]) settingsByType[s.category] = [];
        settingsByType[s.category].push(s.value);
      });

      settingsSheet.columns = [
        { header: "type", key: "type", width: 20 },
        ...Array.from({ length: 20 }, (_, i) => ({ header: `value${i + 1}`, key: `value${i + 1}`, width: 15 }))
      ];

      Object.entries(settingsByType).forEach(([type, values]) => {
        const row: any = { type };
        values.forEach((v, i) => {
          row[`value${i + 1}`] = v;
        });
        settingsSheet.addRow(row);
      });

      // 1. Capabilities Sheet
      const capsSheet = workbook.addWorksheet("1.Capabilities");
      capsSheet.columns = [
        { header: "l0", key: "l0", width: 20 },
        { header: "l1", key: "l1", width: 25 },
        { header: "l2", key: "l2", width: 30 },
        { header: "l3", key: "l3", width: 35 }
      ];
      capabilities.forEach((c: any) => capsSheet.addRow(c));

      // Unique capabilities for dropdowns
      const uniqueL1 = Array.from(new Set<string>(capabilities.map((c: any) => c.l1)));
      const uniqueL2 = Array.from(new Set<string>(capabilities.map((c: any) => c.l2)));
      const uniqueL3 = Array.from(new Set<string>(capabilities.map((c: any) => c.l3)));

      // Helper for data validation from list
      const createValidation = (list: string[]) => ({
        type: 'list' as const,
        allowBlank: true,
        formulae: [`"${list.join(',')}"`]
      });

      // 2. Applications Sheet
      const appsSheet = workbook.addWorksheet("2.Applications");
      const appCols = [
        { header: "alias", key: "alias", width: 15 },
        { header: "name", key: "name", width: 25 },
        { header: "description", key: "description", width: 40 },
        { header: "applicationOwner", key: "applicationOwner", width: 20 },
        { header: "area", key: "area", width: 20 },
        { header: "licensingModel", key: "licensingModel", width: 20 },
        { header: "cotsCustom", key: "cotsCustom", width: 15 },
        { header: "status", key: "status", width: 15 },
        { header: "target", key: "target", width: 15 },
        { header: "cloud", key: "cloud", width: 15 },
        { header: "processL1", key: "processL1", width: 20 },
        { header: "processL2", key: "processL2", width: 20 },
        { header: "processL3", key: "processL3", width: 20 },
        { header: "technologies", key: "technologies", width: 30 },
        { header: "notes", key: "notes", width: 30 }
      ];
      appsSheet.columns = appCols;
      applications.forEach((a: any) => appsSheet.addRow(a));

      // Apply validations to Applications
      const appRowsCount = applications.length + 100; // Buffer for new rows
      for (let i = 2; i <= appRowsCount; i++) {
        appsSheet.getCell(`E${i}`).dataValidation = createValidation(settingsByType["AREA"] || []);
        appsSheet.getCell(`F${i}`).dataValidation = createValidation(settingsByType["LICENSING_MODEL"] || []);
        appsSheet.getCell(`G${i}`).dataValidation = createValidation(settingsByType["COTS_CUSTOM"] || []);
        appsSheet.getCell(`H${i}`).dataValidation = createValidation(settingsByType["STATUS"] || []);
        appsSheet.getCell(`I${i}`).dataValidation = createValidation(settingsByType["TARGET"] || []);
        appsSheet.getCell(`J${i}`).dataValidation = createValidation(settingsByType["CLOUD"] || []);
        appsSheet.getCell(`K${i}`).dataValidation = createValidation(uniqueL1);
        appsSheet.getCell(`L${i}`).dataValidation = createValidation(uniqueL2);
        appsSheet.getCell(`M${i}`).dataValidation = createValidation(uniqueL3);
      }

      // 3. Technologies Sheet
      const techsSheet = workbook.addWorksheet("3.Technologies");
      techsSheet.columns = [
        { header: "name", key: "name", width: 25 },
        { header: "category", key: "category", width: 20 },
        { header: "vendor", key: "vendor", width: 20 },
        { header: "version", key: "version", width: 15 },
        { header: "processL1", key: "processL1", width: 20 },
        { header: "processL2", key: "processL2", width: 20 },
        { header: "processL3", key: "processL3", width: 20 }
      ];
      technologies.forEach((t: any) => techsSheet.addRow(t));
      for (let i = 2; i <= technologies.length + 100; i++) {
        techsSheet.getCell(`E${i}`).dataValidation = createValidation(uniqueL1);
        techsSheet.getCell(`F${i}`).dataValidation = createValidation(uniqueL2);
        techsSheet.getCell(`G${i}`).dataValidation = createValidation(uniqueL3);
      }

      // 4. Farms Sheet
      const farmsSheet = workbook.addWorksheet("4.Farms");
      farmsSheet.columns = [
        { header: "name", key: "name", width: 25 },
        { header: "Type", key: "Type", width: 20 },
        { header: "location", key: "location", width: 20 },
        { header: "Hosting", key: "Hosting", width: 20 },
        { header: "provider", key: "provider", width: 20 },
        { header: "description", key: "description", width: 30 }
      ];
      farms.forEach((f: any) => farmsSheet.addRow(f));
      for (let i = 2; i <= farms.length + 50; i++) {
        farmsSheet.getCell(`B${i}`).dataValidation = createValidation(settingsByType["FARM_TYPE"] || []);
        farmsSheet.getCell(`C${i}`).dataValidation = createValidation(settingsByType["LOCATION"] || []);
        farmsSheet.getCell(`D${i}`).dataValidation = createValidation(settingsByType["CLOUD_TYPE"] || []);
      }

      // 5. Machines Sheet
      const machinesSheet = workbook.addWorksheet("5.Machines");
      machinesSheet.columns = [
        { header: "name", key: "name", width: 25 },
        { header: "hostname", key: "hostname", width: 25 },
        { header: "Type", key: "Type", width: 20 },
        { header: "os", key: "os", width: 15 },
        { header: "provider", key: "provider", width: 20 },
        { header: "status", key: "status", width: 15 },
        { header: "ipAddress", key: "ipAddress", width: 20 }
      ];
      machines.forEach((m: any) => machinesSheet.addRow(m));
      for (let i = 2; i <= machines.length + 100; i++) {
        machinesSheet.getCell(`C${i}`).dataValidation = createValidation(settingsByType["MACHINE_TYPE"] || []);
        machinesSheet.getCell(`E${i}`).dataValidation = createValidation(settingsByType["PROVIDER"] || []);
        machinesSheet.getCell(`F${i}`).dataValidation = createValidation(settingsByType["STATUS"] || []);
      }

      // Style headers
      workbook.worksheets.forEach(ws => {
        ws.getRow(1).font = { bold: true };
        ws.getRow(1).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE0E0E0' }
        };
      });

      // Generate and download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `enterprise-architecture-export-${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast.success("Export database completato con dropdown attivi");
    } catch (error) {
      console.error("Error downloading database:", error);
      toast.error("Errore durante l'export del database");
    } finally {
      setDownloading(false);
    }
  };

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

      const response = await fetchApi("/api/parse-document", {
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
      const response = await fetchApi("/api/commit-changes", {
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
        
        // Reset and close
        setFile(null);
        setParseResult(null);
        setSelectedChanges(new Set());
        setOpen(false);
        
        // Notify parent to refresh data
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
        return { border: "border-red-500/20", bg: "bg-red-500/5", icon: <AlertTriangle className="h-4 w-4 text-red-600" /> };
      case "warning":
        return { border: "border-yellow-500/20", bg: "bg-yellow-500/5", icon: <AlertCircle className="h-4 w-4 text-yellow-600" /> };
      case "info":
        return { border: "border-blue-500/20", bg: "bg-blue-500/5", icon: <AlertCircle className="h-4 w-4 text-blue-600" /> };
      default:
        return { border: "border-yellow-500/20", bg: "bg-yellow-500/5", icon: <AlertCircle className="h-4 w-4 text-yellow-600" /> };
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Upload className="mr-2 h-4 w-4" />
            Carica Documento
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="vetro-forte max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle>Document Parsing AI</DialogTitle>
              <DialogDescription>
                Carica un documento per estrarre automaticamente informazioni su applicazioni, tecnologie e infrastrutture.
              </DialogDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadMetamodel}
              disabled={downloading}
              className="flex items-center gap-2"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Export...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Export Database
                </>
              )}
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Security Info */}
          <Alert className="border-primary/20 bg-primary/5">
            <Shield className="h-4 w-4" />
            <AlertDescription className="text-xs">
              <strong>Sicurezza:</strong> Validazione documenti, filtro automatico modifiche a bassa confidence, sistema di rollback con snapshot.
            </AlertDescription>
          </Alert>

          {/* Upload Section */}
          {!parseResult && (
            <div className="space-y-4">
              <label
                htmlFor="file-upload-dialog"
                className="flex items-center justify-center border-2 border-dashed rounded-lg p-8 cursor-pointer hover:bg-muted/50 transition-colors"
              >
                <div className="text-center">
                  <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-sm font-medium mb-1">
                    {file ? file.name : "Clicca per caricare o trascina qui"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    TXT, CSV, JSON, MD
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
          )}

          {/* Size Warning */}
          {parseResult?.sizeWarning && (
            <Alert className={`${getWarningStyle(parseResult.sizeWarning.level).border} ${getWarningStyle(parseResult.sizeWarning.level).bg}`}>
              {getWarningStyle(parseResult.sizeWarning.level).icon}
              <AlertDescription className="text-xs">
                <strong>Avviso:</strong> {parseResult.sizeWarning.message}
              </AlertDescription>
            </Alert>
          )}

          {/* Filtered Warning */}
          {parseResult?.filtered && parseResult.filtered.lowConfidence > 0 && (
            <Alert className="border-yellow-500/20 bg-yellow-500/5">
              <AlertCircle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-xs">
                <strong>Filtro:</strong> {parseResult.filtered.lowConfidence} modifiche con confidence &lt; 40% escluse.
              </AlertDescription>
            </Alert>
          )}

          {/* Results */}
          {parseResult && (
            <>
              {/* Summary */}
              <div className="grid grid-cols-5 gap-3">
                <div className="text-center p-3 bg-muted rounded-lg">
                  <div className="text-xl font-bold">{parseResult.summary.applications}</div>
                  <div className="text-xs text-muted-foreground">Applicazioni</div>
                </div>
                <div className="text-center p-3 bg-muted rounded-lg">
                  <div className="text-xl font-bold">{parseResult.summary.technologies}</div>
                  <div className="text-xs text-muted-foreground">Tecnologie</div>
                </div>
                <div className="text-center p-3 bg-muted rounded-lg">
                  <div className="text-xl font-bold">{parseResult.summary.infrastructure}</div>
                  <div className="text-xs text-muted-foreground">Infrastrutture</div>
                </div>
                <div className="text-center p-3 bg-green-100 dark:bg-green-900/20 rounded-lg">
                  <div className="text-xl font-bold">{parseResult.summary.creates}</div>
                  <div className="text-xs text-muted-foreground">Creazioni</div>
                </div>
                <div className="text-center p-3 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                  <div className="text-xl font-bold">{parseResult.summary.updates}</div>
                  <div className="text-xs text-muted-foreground">Aggiornamenti</div>
                </div>
              </div>

              {/* Changes List */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                <p className="text-sm font-semibold">Modifiche Proposte ({selectedChanges.size} selezionate)</p>
                {parseResult.changes.map((change, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors text-xs ${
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
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Badge variant={change.action === "create" ? "default" : "secondary"} className="text-[10px]">
                          {change.action === "create" ? "CREATE" : "UPDATE"}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">{change.type}</Badge>
                        {change.alias && <span className="font-mono text-[10px]">{change.alias}</span>}
                        <Badge variant={getConfidenceBadge(change.confidence)} className="ml-auto text-[10px]">
                          {Math.round(change.confidence * 100)}%
                        </Badge>
                      </div>
                      <div className="text-[11px]">
                        <div className="font-medium">{change.data.name || change.data.alias || "Unnamed"}</div>
                        <div className="text-muted-foreground truncate">
                          {Object.entries(change.data).slice(0, 2).map(([key, value]) => `${key}: ${value}`).join(" • ")}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t">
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
                      Applica {selectedChanges.size}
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