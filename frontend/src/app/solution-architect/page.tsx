"use client";

import { fetchApi } from "@/lib/rete";
import { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Send, Loader2, Network, Download, Upload, Plus, Trash2, Image as ImageIcon, Copy, ClipboardPaste, MessageSquare, Edit2, X, ChevronRight, ChevronDown, Layers, Box, Brain } from "lucide-react";
import { cn } from "@/lib/utils";
import { ArchitectureDiagram, type InfrastructureComponent, type ApplicationInteraction } from "@/components/architecture/ArchitectureDiagram";
import { Input } from "@/components/ui/input";
import { EditableTableCell } from "./EditableTableCell";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { HistorySidebar } from "@/components/HistorySidebar";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};

type SolutionSession = {
  id: string;
  title: string;
  mode: "infrastructure" | "application";
  components: InfrastructureComponent[];
  interactions: ApplicationInteraction[];
  messages: Message[];
  updatedAt: number;
};

const STORAGE_KEY = "arkimede_solution_sessions_v3";
const MAX_SESSIONS = 50;

const COMPONENT_TYPES = ["Server", "VM", "DB", "Container", "Client", "LB", "Firewall"];
const LAYERS = ["FE", "BE", "DATA"];

const emptyComponent = (): InfrastructureComponent => ({
  ComponentID: "",
  ComponentType: "Server",
  Name: "",
  Description: "",
  Layer: "FE",
  Environment: "",
  IPAddress: "",
  Hostname: "",
  OS: "",
  CPU: "",
  RAM_GB: "",
  Storage_GB: "",
  Location: "",
  Provider: "",
  NetworkZone: "",
  VLAN: "",
  Target: "",
  Port: "",
});

const emptyInteraction = (id: number): ApplicationInteraction => ({
  id,
  source: "Client",
  target: "",
  interaction: "Request",
  direction: "Inbound",
  read_write: "Read",
  description: "",
});

export default function SolutionArchitectPage() {
  const [sessions, setSessions] = useState<SolutionSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [mode, setMode] = useState<"infrastructure" | "application">("infrastructure");
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [components, setComponents] = useState<InfrastructureComponent[]>([]);
  const [interactions, setInteractions] = useState<ApplicationInteraction[]>([]);
  const [showTable, setShowTable] = useState(false);
  const [tableCollapsed, setTableCollapsed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [clipboardRow, setClipboardRow] = useState<InfrastructureComponent | ApplicationInteraction | null>(null);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isChatVisible, setIsChatVisible] = useState(false);
  
  // App context data
  const [availableApps, setAvailableApps] = useState<string[]>(["Client"]);
  const [interactionTypes, setInteractionTypes] = useState<string[]>([]);
  const [directions, setDirections] = useState<string[]>([]);
  const [readWriteOptions, setReadWriteOptions] = useState<string[]>([]);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const diagramRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load context data for application mode
  useEffect(() => {
    fetchApi("/api/solution-architect/application")
      .then(res => res.json())
      .then(data => {
        if (data.availableApps) setAvailableApps(data.availableApps);
        if (data.interactionTypes) setInteractionTypes(data.interactionTypes);
        if (data.directions) setDirections(data.directions);
        if (data.readWriteOptions) setReadWriteOptions(data.readWriteOptions);
      })
      .catch(err => console.error("Failed to load application context", err));
  }, []);

  // Load sessions from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as SolutionSession[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sorted = [...parsed].sort((a, b) => b.updatedAt - a.updatedAt);
          setSessions(sorted);
          // Auto-resume last session
          const last = sorted[0];
          setCurrentSessionId(last.id);
          setMode(last.mode || "infrastructure");
          setComponents(last.components || []);
          setInteractions(last.interactions || []);
          setMessages(last.messages || []);
          setShowTable((last.components?.length || 0) > 0 || (last.interactions?.length || 0) > 0);
        }
      } catch (e) {
        console.error("Failed to parse sessions", e);
      }
    }
  }, []);

  // Persist sessions to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, MAX_SESSIONS)));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [sessions]);

  // Sync current state to active session
  useEffect(() => {
    if (currentSessionId) {
      setSessions(prev => {
        const sessionIndex = prev.findIndex(s => s.id === currentSessionId);
        if (sessionIndex === -1) return prev;

        const updatedSessions = [...prev];
        const currentSession = updatedSessions[sessionIndex];
        
        const hasModeChanged = currentSession.mode !== mode;
        const hasComponentsChanged = JSON.stringify(currentSession.components) !== JSON.stringify(components);
        const hasInteractionsChanged = JSON.stringify(currentSession.interactions) !== JSON.stringify(interactions);
        const hasMessagesChanged = JSON.stringify(currentSession.messages) !== JSON.stringify(messages);

        if (hasModeChanged || hasComponentsChanged || hasInteractionsChanged || hasMessagesChanged) {
          updatedSessions[sessionIndex] = {
            ...currentSession,
            mode,
            components,
            interactions,
            messages,
            updatedAt: Date.now()
          };
          return updatedSessions;
        }
        return prev;
      });
    }
  }, [mode, components, interactions, messages, currentSessionId]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (isChatVisible) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isChatVisible]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
  };

  const createNewSession = () => {
    const newId = Date.now().toString();
    const newSession: SolutionSession = {
      id: newId,
      title: mode === "infrastructure" ? "Nuova Infrastruttura" : "Nuova Architettura App",
      mode,
      components: [],
      interactions: [],
      messages: [],
      updatedAt: Date.now(),
    };
    setSessions(prev => [newSession, ...prev].slice(0, MAX_SESSIONS));
    setCurrentSessionId(newId);
    setComponents([]);
    setInteractions([]);
    setMessages([]);
    setShowTable(false);
    setInputValue("");
    inputRef.current?.focus();
  };

  const switchSession = (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (session) {
      setCurrentSessionId(id);
      setMode(session.mode || "infrastructure");
      setComponents(session.components || []);
      setInteractions(session.interactions || []);
      setMessages(session.messages || []);
      setShowTable((session.components?.length || 0) > 0 || (session.interactions?.length || 0) > 0);
      setInputValue("");
      inputRef.current?.focus();
    }
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) {
      setCurrentSessionId(null);
      setComponents([]);
      setInteractions([]);
      setMessages([]);
      setShowTable(false);
    }
    toast.success("Progetto rimosso");
  };

  const handleDownloadExcel = async () => {
    try {
      let response;
      const endpoint = mode === "infrastructure" 
        ? "/api/solution-architect/excel/download" 
        : "/api/solution-architect/application/excel/download";
      
      const body = mode === "infrastructure" ? { components } : { interactions };
      const hasData = mode === "infrastructure" ? components.length > 0 : interactions.length > 0;

      if (hasData) {
        response = await fetchApi(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        response = await fetchApi(endpoint);
      }

      if (!response.ok) throw new Error("Download failed");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = hasData 
        ? `${mode}-export-${new Date().toISOString().split('T')[0]}.xlsx` 
        : `${mode}-template.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      if (hasData) toast.success(`Esportazione ${mode} completata`);
    } catch (err) {
      console.error("Download error:", err);
      toast.error("Errore durante il download");
    }
  };

  const handleUploadExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    setIsLoading(true);
    setError(null);

    try {
      const endpoint = mode === "infrastructure"
        ? "/api/solution-architect/excel/upload"
        : "/api/solution-architect/application/excel/upload";

      const response = await fetchApi(endpoint, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Upload failed");

      const data = await response.json();
      
      if (mode === "infrastructure") {
        setComponents(data.components);
      } else {
        setInteractions(data.interactions);
      }
      setShowTable(true);

      if (!currentSessionId) {
        const newId = Date.now().toString();
        const newSession: SolutionSession = {
          id: newId,
          title: "Architettura Caricata",
          mode,
          components: mode === "infrastructure" ? data.components : [],
          interactions: mode === "application" ? data.interactions : [],
          messages: [],
          updatedAt: Date.now(),
        };
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newId);
      }
    } catch (err) {
      console.error("Upload error:", err);
      setError("Errore durante l'upload del file Excel");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const userPrompt = inputValue.trim();
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userPrompt,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);
    setError(null);

    try {
      const endpoint = mode === "infrastructure" ? "/api/solution-architect" : "/api/solution-architect/application";
      const body = mode === "infrastructure" 
        ? { prompt: userPrompt, currentComponents: components }
        : { prompt: userPrompt, currentInteractions: interactions };

      const response = await fetchApi(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

      const data = await response.json();
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.description || data.explanation || "Architettura aggiornata con successo.",
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, assistantMessage]);

      if (mode === "infrastructure" && data.components) {
        setComponents(data.components);
        setShowTable(true);
      } else if (mode === "application" && data.interactions) {
        setInteractions(data.interactions);
        setShowTable(true);
      }

      if (!currentSessionId) {
        const newId = Date.now().toString();
        const newSession: SolutionSession = {
          id: newId,
          title: userPrompt.slice(0, 40) + (userPrompt.length > 40 ? "..." : ""),
          mode,
          components: mode === "infrastructure" ? data.components : [],
          interactions: mode === "application" ? data.interactions : [],
          messages: [userMessage, assistantMessage],
          updatedAt: Date.now(),
        };
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newId);
      }
    } catch (err) {
      console.error("API error:", err);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  };

  const updateComponent = (index: number, field: keyof InfrastructureComponent, value: string) => {
    const newComponents = [...components];
    newComponents[index] = { ...newComponents[index], [field]: value };
    setComponents(newComponents);
  };

  const updateInteraction = (index: number, field: keyof ApplicationInteraction, value: any) => {
    const newInteractions = [...interactions];
    newInteractions[index] = { ...newInteractions[index], [field]: value };
    setInteractions(newInteractions);
  };

  const addRow = () => {
    if (mode === "infrastructure") {
      setComponents([...components, emptyComponent()]);
    } else {
      setInteractions([...interactions, emptyInteraction(interactions.length + 1)]);
    }
    setShowTable(true);
    if (!currentSessionId) createNewSession();
  };

  const removeRow = (index: number) => {
    if (mode === "infrastructure") {
      setComponents(components.filter((_, i) => i !== index));
    } else {
      setInteractions(interactions.filter((_, i) => i !== index));
    }
  };

  const copyRow = (index: number) => {
    const row = mode === "infrastructure" ? components[index] : interactions[index];
    setClipboardRow({ ...row });
    toast.success("Riga copiata negli appunti interni");
  };

  const pasteRow = (index: number) => {
    if (!clipboardRow) {
      toast.error("Nessuna riga copiata");
      return;
    }
    if (mode === "infrastructure") {
      const newComponents = [...components];
      newComponents[index] = { ...clipboardRow as InfrastructureComponent };
      setComponents(newComponents);
    } else {
      const newInteractions = [...interactions];
      newInteractions[index] = { ...clipboardRow as ApplicationInteraction, id: interactions[index].id };
      setInteractions(newInteractions);
    }
    toast.success("Riga incollata");
  };

  const handleExportImage = async (format: "jpg" | "svg") => {
    if (!diagramRef.current) return;
    setExporting(true);
    try {
      if (format === "svg") {
        const svgElement = diagramRef.current.querySelector("svg");
        if (!svgElement) return;
        const svgString = new XMLSerializer().serializeToString(svgElement);
        const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `architecture-${new Date().toISOString().split('T')[0]}.svg`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const html2canvas = (await import("html2canvas-pro")).default;
        const canvas = await html2canvas(diagramRef.current, { backgroundColor: "#ffffff", scale: 2 });
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `architecture-${new Date().toISOString().split('T')[0]}.jpg`;
            a.click();
            URL.revokeObjectURL(url);
          }
        }, "image/jpeg", 0.95);
      }
      toast.success("Esportazione completata");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Errore durante l'export");
    } finally {
      setExporting(false);
    }
  };

  const hasValidData = mode === "infrastructure" 
    ? components.length > 0 && components.some(c => c.Name && c.ComponentType)
    : interactions.length > 0 && interactions.some(i => i.source && i.target);

  return (
    <div className="flex h-full font-sans">
      <HistorySidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        onNew={createNewSession}
        onSelect={switchSession}
        onDelete={deleteSession}
        emptyLabel="Nessun progetto"
        showMode={true}
      />
      <div className="flex-1 flex flex-col min-w-0 relative h-full">
        {/* Header */}
        <div className="border-b bg-card/50 backdrop-blur-md sticky top-0 z-20">
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-6 w-[1px] bg-border/50 mx-1" />
              
              <Tabs value={mode} onValueChange={(v: any) => { setMode(v); setShowTable(false); setComponents([]); setInteractions([]); setCurrentSessionId(null); setMessages([]); }}>
                <TabsList className="h-9 bg-muted/50 p-1 rounded-xl">
                  <TabsTrigger value="infrastructure" className="text-[10px] font-black uppercase tracking-widest px-3 gap-2">
                    <Layers className="h-3 w-3" />
                    Infrastruttura
                  </TabsTrigger>
                  <TabsTrigger value="application" className="text-[10px] font-black uppercase tracking-widest px-3 gap-2">
                    <Box className="h-3 w-3" />
                    Applicativa
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex items-center gap-2 ml-4">
                <div className="bg-primary/10 p-2 rounded-xl">
                  <Network className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-sm font-black flex items-center gap-2 tracking-tight">
                    SOLUTION ARCHITECT
                    <Badge variant="outline" className="text-[9px] h-4 px-1.5 font-bold bg-primary/5 text-primary border-primary/20">
                      {mode === "infrastructure" ? "INFRA-PRO" : "APP-CONTEXT"}
                    </Badge>
                  </h1>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {hasValidData && (
                <div className="flex items-center gap-1.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 text-[11px] rounded-lg" disabled={exporting}>
                        <ImageIcon className="h-3 w-3 mr-2" /> Immagine
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleExportImage("jpg")}>Esporta JPG</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleExportImage("svg")}>Esporta SVG</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button variant="outline" size="sm" className="h-8 text-[11px] rounded-lg" onClick={handleDownloadExcel}>
                    <Download className="h-3 w-3 mr-2" /> Download
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 text-[11px] rounded-lg" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-3 w-3 mr-2" /> Upload
                  </Button>
                  <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleUploadExcel} className="hidden" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden bg-muted/5 flex flex-col">
            {hasValidData && (
              <div className="w-full bg-muted/30 p-4 border-b relative shrink-0 h-[70vh] flex flex-col" ref={diagramRef}>
                <div className="flex-1 min-h-0 border rounded-2xl bg-card shadow-inner overflow-hidden">
                  <ArchitectureDiagram mode={mode} components={components} interactions={interactions} />
                </div>
              </div>
            )}

            <div className="shrink-0 flex flex-col min-h-0">
                  {!showTable ? (
                    <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-background to-muted/5 min-h-[80vh]">
                  <div className="w-full max-w-4xl text-center">
                    <div className="relative mb-6 inline-block">
                      <div className="absolute inset-0 bg-primary/20 blur-[60px] rounded-full animate-pulse" />
                      <div className="relative bg-card p-6 rounded-[2.5rem] border-4 border-primary/20 shadow-2xl">
                        {mode === "infrastructure" ? <Network className="w-16 h-16 text-primary" /> : <Box className="w-16 h-16 text-primary" />}
                      </div>
                    </div>
                    <h2 className="text-2xl font-black mb-3 tracking-tight">
                      Crea la tua mappa {mode === "infrastructure" ? "infrastrutturale" : "applicativa"}
                    </h2>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto font-medium mb-10">
                      {mode === "infrastructure" 
                        ? "Descrivi i server, i database e le reti per generare un diagramma tecnico."
                        : "Descrivi le interazioni tra applicazioni e il metamodello Context Diagram."}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {mode === "infrastructure" ? (
                        <>
                          <Card className="p-5 hover:bg-primary/5 cursor-pointer transition-all border-2 border-dashed rounded-2xl" onClick={() => setInputValue("Stack web con 2 server FE, 2 BE e 1 DB MySQL")}>
                            <p className="text-xs font-bold">Web Stack: FE, BE & Database</p>
                          </Card>
                          <Card className="p-5 hover:bg-primary/5 cursor-pointer transition-all border-2 border-dashed rounded-2xl" onClick={() => setInputValue("Enterprise con firewall, LB, 3 web server e PostgreSQL cluster")}>
                            <p className="text-xs font-bold">Enterprise: Security & Cluster</p>
                          </Card>
                        </>
                      ) : (
                        <>
                          <Card className="p-5 hover:bg-primary/5 cursor-pointer transition-all border-2 border-dashed rounded-2xl border-[var(--ink-line)]" onClick={() => setInputValue("Il Client accede a ServiceNow per aprire ticket, e ServiceNow legge dati da Active Directory")}>
                            <p className="text-xs font-bold">Interazione Client -&gt; ServiceNow -&gt; AD</p>
                          </Card>
                          <Card className="p-5 hover:bg-primary/5 cursor-pointer transition-all border-2 border-dashed rounded-2xl border-[var(--ink-line)]" onClick={() => setInputValue("Sistema di e-commerce che invia notifiche asincrone a SAP e legge il catalogo da un DB")}>
                            <p className="text-xs font-bold">Flusso E-commerce -&gt; SAP (Async)</p>
                          </Card>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="shrink-0 flex flex-col min-h-0">
                  <div className="flex items-center justify-between px-6 py-4 vetro-forte border-0 border-b">
                    <div className="flex items-center gap-3">
                      <button onClick={() => setTableCollapsed(!tableCollapsed)} className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary hover:text-primary/80 transition-colors">
                        {tableCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                      <div className="w-1.5 h-6 bg-primary rounded-full" />
                      <h3 className="text-xs font-black uppercase tracking-widest text-primary">
                        Metadati {mode === "infrastructure" ? "Infrastruttura" : "Context Diagram"}
                      </h3>
                      <Badge variant="outline" className="text-[10px] h-5 px-2 bg-primary/5 text-primary border-primary/20">
                        {mode === "infrastructure" ? components.length : interactions.length} ELEMENTI
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {!tableCollapsed && (<><Button variant="outline" size="sm" className="h-8 text-[11px] rounded-lg gap-2" onClick={addRow}>
                        <Plus className="h-3.5 w-3.5" /> Aggiungi Riga
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 text-[11px] rounded-lg text-muted-foreground hover:text-destructive" onClick={() => { setShowTable(false); setComponents([]); setInteractions([]); setMessages([]); setCurrentSessionId(null); }}>
                        <X className="h-3.5 w-3.5 mr-1" /> Reset
                      </Button></>)}
                    </div>
                  </div>

                  {!tableCollapsed && (<div className="p-6 bg-muted/5 overflow-x-auto">
                    <div className="vetro-forte rounded-2xl overflow-hidden shadow-sm">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50 border-b-2">
                            {mode === "infrastructure" ? (
                              <>
                                <TableHead className="text-[10px] font-black uppercase">ID*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Tipo*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Nome*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Descrizione</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Layer*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Env</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Target</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Port</TableHead>
                              </>
                            ) : (
                              <>
                                <TableHead className="text-[10px] font-black uppercase">ID</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Source*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Target*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Interazione*</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Direzione</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">R/W</TableHead>
                                <TableHead className="text-[10px] font-black uppercase">Descrizione</TableHead>
                              </>
                            )}
                            <TableHead className="text-[10px] font-black uppercase sticky right-0 bg-card">Azioni</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {mode === "infrastructure" ? (
                            components.map((comp, idx) => (
                              <TableRow key={idx} className="hover:bg-muted/30">
                                <TableCell className="p-2"><EditableTableCell value={comp.ComponentID} onChange={v => updateComponent(idx, "ComponentID", v)} /></TableCell>
                                <TableCell className="p-2">
                                  <Select value={comp.ComponentType} onValueChange={v => updateComponent(idx, "ComponentType", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {COMPONENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2"><EditableTableCell value={comp.Name} onChange={v => updateComponent(idx, "Name", v)} /></TableCell>
                                <TableCell className="p-2"><EditableTableCell value={comp.Description} onChange={v => updateComponent(idx, "Description", v)} /></TableCell>
                                <TableCell className="p-2">
                                  <Select value={comp.Layer} onValueChange={v => updateComponent(idx, "Layer", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {LAYERS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2"><EditableTableCell value={comp.Environment} onChange={v => updateComponent(idx, "Environment", v)} /></TableCell>
                                <TableCell className="p-2"><EditableTableCell value={comp.Target} onChange={v => updateComponent(idx, "Target", v)} /></TableCell>
                                <TableCell className="p-2"><EditableTableCell value={comp.Port} onChange={v => updateComponent(idx, "Port", v)} /></TableCell>
                                <TableCell className="p-2 sticky right-0 bg-card">
                                  <div className="flex gap-1">
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyRow(idx)}><Copy className="h-3.5 w-3.5" /></Button>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeRow(idx)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            interactions.map((inter, idx) => (
                              <TableRow key={idx} className="hover:bg-muted/30">
                                <TableCell className="p-2 text-[10px] font-bold">{inter.id}</TableCell>
                                <TableCell className="p-2">
                                  <Select value={inter.source} onValueChange={v => updateInteraction(idx, "source", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {availableApps.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2">
                                  <Select value={inter.target} onValueChange={v => updateInteraction(idx, "target", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {availableApps.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2">
                                  <Select value={inter.interaction} onValueChange={v => updateInteraction(idx, "interaction", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {interactionTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2">
                                  <Select value={inter.direction} onValueChange={v => updateInteraction(idx, "direction", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {directions.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2">
                                  <Select value={inter.read_write} onValueChange={v => updateInteraction(idx, "read_write", v)}>
                                    <SelectTrigger className="h-8 text-[11px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {readWriteOptions.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-2"><EditableTableCell value={inter.description} onChange={v => updateInteraction(idx, "description", v)} /></TableCell>
                                <TableCell className="p-2 sticky right-0 bg-card">
                                  <div className="flex gap-1">
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyRow(idx)}><Copy className="h-3.5 w-3.5" /></Button>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeRow(idx)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>)}
                </div>
              )}
            </div>

            {/* Chat Area */}
            <div className="py-24 px-8 bg-black/20 border-t mt-12">
              <div className="max-w-5xl mx-auto w-full">
                <div className={cn("vetro rounded-[2rem] shadow-xl overflow-hidden flex flex-col", isChatVisible || messages.length === 0 ? "" : "h-16")}>
                  {messages.length > 0 && (
                    <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
                      <div className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" /><span className="text-[10px] font-black uppercase tracking-widest text-primary">AI Support</span></div>
                      <Button variant="ghost" size="icon" onClick={() => setIsChatVisible(!isChatVisible)} className="h-8 w-8 rounded-full"><ChevronDown className={cn("h-4 w-4 transition-transform", !isChatVisible && "rotate-180")} /></Button>
                    </div>
                  )}
                  {(isChatVisible || messages.length === 0) && (
                    <div className="messages" style={{ padding: "16px 20px", gap: 12 }}>
                      {messages.map((msg) => (
                        <div key={msg.id} className={`msg ${msg.role}`}>
                          <div className={`avatar ${msg.role === "assistant" ? "ai" : "human"}`}>
                            {msg.role === "assistant" ? <Brain size={16} style={{ color: "var(--violet-bright)" }} /> : <span style={{ fontSize: 12, fontWeight: 600, color: "var(--mist)" }}>U</span>}
                          </div>
                          <div className={msg.role === "user" ? "bubble" : "bubble vetro"} style={msg.role === "user" ? { background: "linear-gradient(135deg, var(--violet), var(--violet-bright))", borderTopRightRadius: 4, boxShadow: "0 8px 24px -10px rgba(91,55,227,0.5)" } : {}}>
                            <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55, fontSize: 13.5 }}>{msg.content}</p>
                          </div>
                        </div>
                      ))}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                  <div className="composer" style={{ padding: "12px 20px 16px" }}>
                    <form onSubmit={handleSubmit} style={{ display: "flex", gap: 8, alignItems: "flex-end", width: "100%" }}>
                      <textarea
                        ref={inputRef}
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={mode === "infrastructure" ? "Esempio: 2 server web Ubuntu, 1 DB cluster..." : "Esempio: Il Client legge dati da SAP tramite API..."}
                        disabled={isLoading}
                        rows={1}
                        style={{ flex: 1, background: "var(--ink-panel)", border: "1px solid var(--ink-line)", borderRadius: 10, padding: "10px 14px", color: "var(--white)", fontFamily: "var(--font-plex), sans-serif", fontSize: 13.5, outline: "none", resize: "none", minHeight: 40, maxHeight: 120, lineHeight: 1.4 }}
                        onFocus={(e) => { e.target.style.borderColor = "rgba(91,55,227,0.55)"; e.target.style.boxShadow = "0 0 0 3px rgba(91,55,227,0.12)"; }}
                        onBlur={(e) => { e.target.style.borderColor = "var(--ink-line)"; e.target.style.boxShadow = "none"; }}
                        onInput={(e) => { const el = e.currentTarget; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 120) + 'px'; }}
                      />
                      <button type="submit" disabled={isLoading || !inputValue.trim()} className="send-btn" style={{ width: 40, height: 40, borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, var(--violet), var(--violet-bright))", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 20px -8px rgba(91,55,227,0.6)", transition: "transform 0.15s ease", opacity: isLoading || !inputValue.trim() ? 0.5 : 1 }}
                        onMouseEnter={(e) => { if (!isLoading && inputValue.trim()) e.currentTarget.style.transform = "translateY(-2px)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.transform = "none"; }}>
                        {isLoading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Send size={15} />}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
