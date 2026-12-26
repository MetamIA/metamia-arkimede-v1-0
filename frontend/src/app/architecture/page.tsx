"use client";

import { fetchApi } from "@/lib/rete";
import { useEffect, useState, useRef } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { Application, Technology, Infrastructure, ViewType, Farm, Machine } from "@/types/enterprise";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ZoomIn, ZoomOut, Maximize2, Menu, Filter, Upload, Image as ImageIcon, FileSpreadsheet, Download, FileText, Zap, LayoutList, Eye, EyeOff, FileSearch, Sparkles } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";
import { ApplicationCard } from "@/components/architecture/application-card";
import { TechnologyCard } from "@/components/architecture/technology-card";
import { InfrastructureCard } from "@/components/architecture/infrastructure-card";
import { FarmCard } from "@/components/architecture/farm-card";
import { DetailDrawer } from "@/components/architecture/detail-drawer";
import { FarmDetailDrawer } from "@/components/architecture/farm-detail-drawer";
import { DocumentParserDialog } from "@/components/document-parser-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

interface Capability {
  id: number;
  l0: string;
  l1: string;
  l2: string;
  l3: string;
}

const L0_CATEGORIES = ["Core Business", "Cross Purpose", "Infra & Operations", "IT Security"];

// Colori per i livelli L0 — dark theme palette
const L0_COLORS: Record<string, { bg: string; border: string; text: string; accent: string }> = {
  "Core Business": { bg: "bg-amber-900/20", border: "border-amber-500/40", text: "text-amber-300", accent: "bg-amber-500/40" },
  "Cross Purpose": { bg: "bg-blue-900/20", border: "border-blue-500/40", text: "text-blue-300", accent: "bg-blue-500/40" },
  "Infra & Operations": { bg: "bg-emerald-900/20", border: "border-emerald-500/40", text: "text-emerald-300", accent: "bg-emerald-500/40" },
  "IT Security": { bg: "bg-slate-800/30", border: "border-slate-500/30", text: "text-slate-300", accent: "bg-slate-500/30" },
};

interface L3Node {
  name: string;
  applications: Application[];
  technologies: Technology[];
}

interface L2Node {
  name: string;
  l3Items: L3Node[];
  applications: Application[];
  technologies: Technology[];
}

interface L1Node {
  name: string;
  l2Items: L2Node[];
  applications: Application[];
  technologies: Technology[];
}

interface ProcessHierarchy {
  l0: string;
  l1Items: L1Node[];
}

type FilterMode = "none" | "cloud" | "target";

export default function ArchitecturePage() {
  const [viewType, setViewType] = useState<ViewType>("applications");
  const [applications, setApplications] = useState<Application[]>([]);
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [infrastructure, setInfrastructure] = useState<Infrastructure[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [machinesByFarm, setMachinesByFarm] = useState<Record<number, Machine[]>>({});
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Application | Technology | Infrastructure | null>(null);
  const [selectedFarm, setSelectedFarm] = useState<Farm | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [farmDrawerOpen, setFarmDrawerOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<FilterMode>("none");
  const [showEmptyProcesses, setShowEmptyProcesses] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [capabilities, setCapabilities] = useState<Capability[]>([]);
  const [l1ToL0Map, setL1ToL0Map] = useState<Record<string, string>>({});
  const [contentWidth, setContentWidth] = useState(2000);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollbarRef = useRef<HTMLDivElement>(null);
  const isSyncingRef = useRef(false);

  // Ref per memorizzare le funzioni del TransformWrapper
  const transformFunctionsRef = useRef<{
    resetTransform: () => void;
    centerView: (scale?: number, animationTime?: number) => void;
    setTransform: (x: number, y: number, scale: number, animationTime?: number) => void;
    instance: any;
  } | null>(null);

  useEffect(() => {
    if (contentRef.current) {
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContentWidth(entry.target.scrollWidth);
        }
      });
      resizeObserver.observe(contentRef.current);
      return () => resizeObserver.disconnect();
    }
  }, [loading, viewType]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isSyncingRef.current || !transformFunctionsRef.current) return;
    isSyncingRef.current = true;
    const scrollLeft = e.currentTarget.scrollLeft;
    const state = transformFunctionsRef.current.instance?.state || transformFunctionsRef.current.instance?.instance?.transformState;
    if (state && typeof state.scale === 'number') {
      const { scale, positionY } = state;
      transformFunctionsRef.current.setTransform(-scrollLeft * scale, positionY, scale, 0);
    }
    setTimeout(() => { isSyncingRef.current = false; }, 10);
  };

  const handleTransformed = (ref: any) => {
    if (isSyncingRef.current || !scrollbarRef.current) return;
    isSyncingRef.current = true;
    const { positionX, scale } = ref.state;
    scrollbarRef.current.scrollLeft = -positionX / scale;
    setTimeout(() => { isSyncingRef.current = false; }, 10);
  };
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchCapabilities();
  }, []);

  useEffect(() => {
    fetchData();
  }, [viewType]);

  // Auto-position to left side when component mounts or viewType changes
  useEffect(() => {
    if (!loading && transformFunctionsRef.current) {
      // Use a single requestAnimationFrame for smoother transition
      const timer = setTimeout(() => {
        if (transformFunctionsRef.current) {
          // Force reset and set to 0.5 zoom consistently
          transformFunctionsRef.current.setTransform(50, 0, 0.5, 0);
          
          // Force scrollbar sync
          if (scrollbarRef.current) {
            scrollbarRef.current.scrollLeft = -50 / 0.5;
          }
        }
      }, 200);
      
      return () => clearTimeout(timer);
    }
  }, [loading, viewType]);

  const fetchCapabilities = async () => {
    try {
      const res = await fetchApi("/api/capabilities");
      const data: Capability[] = await res.json();
      setCapabilities(data);
      const map: Record<string, string> = {};
      data.forEach((cap) => {
        if (!map[cap.l1]) {
          map[cap.l1] = cap.l0;
        }
      });
      // Add fallback mappings for common variations
      if (map["IT"] && !map["IT Operations"]) map["IT Operations"] = map["IT"];
      if (map["Security & Identity"] && !map["Security"]) map["Security"] = map["Security & Identity"];
      if (map["Security Operations"] && !map["Security"]) map["Security"] = map["Security Operations"];
      setL1ToL0Map(map);
    } catch (error) {
      console.error("Error fetching capabilities:", error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      if (viewType === "applications") {
        const res = await fetchApi("/api/applications");
        const data = await res.json();
        setApplications(data);
      } else if (viewType === "technologies") {
        const res = await fetchApi("/api/technologies");
        const data = await res.json();
        setTechnologies(data);
      } else {
        const farmsRes = await fetchApi("/api/farms");
        const farmsData = await farmsRes.json();
        setFarms(farmsData);
        
        const machinesRes = await fetchApi("/api/machines");
        const machinesData = await machinesRes.json();
        
        const grouped: Record<number, Machine[]> = {};
        machinesData.forEach((machine: Machine) => {
          if (!grouped[machine.farmId]) {
            grouped[machine.farmId] = [];
          }
          grouped[machine.farmId].push(machine);
        });
        setMachinesByFarm(grouped);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };


  const handleCardClick = (item: Application | Technology | Infrastructure) => {
    setSelectedItem(item);
    setDrawerOpen(true);
  };

  const handleFarmClick = (farm: Farm) => {
    setSelectedFarm(farm);
    setFarmDrawerOpen(true);
  };

  const handleExportImage = async (format: "jpg" | "pdf") => {
    if (!contentRef.current) {
      toast.error("Contenuto non trovato");
      return;
    }

    setExporting(true);
    toast.info(`Preparazione export ${format.toUpperCase()}...`);
    
      try {
        const element = contentRef.current;
        const filename = `ARKimede-Architecture-${viewType}-${new Date().toISOString().split('T')[0]}`;
        
        const canvas = await html2canvas(element, {
          backgroundColor: "#ffffff",
          scale: 2,
          useCORS: true,
          allowTaint: true,
          logging: false,
          ignoreElements: (el) => el.classList?.contains("zoom-controls"),
          onclone: (clonedDoc) => {
            // Fix for Tailwind 4 oklab/oklch color functions which crash html2canvas
            const style = clonedDoc.createElement('style');
            style.innerHTML = `
              :root {
                --background: #ffffff !important;
                --foreground: #242424 !important;
                --card: #ffffff !important;
                --card-foreground: #242424 !important;
                --popover: #ffffff !important;
                --popover-foreground: #242424 !important;
                --primary: #343434 !important;
                --primary-foreground: #fcfcfc !important;
                --secondary: #f7f7f7 !important;
                --secondary-foreground: #242424 !important;
                --muted: #f7f7f7 !important;
                --muted-foreground: #8e8e8e !important;
                --accent: #343434 !important;
                --accent-foreground: #fcfcfc !important;
                --destructive: #dc2626 !important;
                --border: #ebebeb !important;
                --input: #ebebeb !important;
                --ring: #343434 !important;
              }
              /* Force replace any oklab/oklch occurrences in styles with hex fallbacks */
              * {
                border-color: #ebebeb !important;
              }
            `;
            clonedDoc.head.appendChild(style);
          }
        });

      if (format === "jpg") {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
        const link = document.createElement('a');
        link.download = `${filename}.jpg`;
        link.href = dataUrl;
        link.click();
        toast.success("Architettura esportata in JPG");
      } else if (format === "pdf") {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        
        const orientation = imgWidth > imgHeight ? "landscape" : "portrait";
        const pdf = new jsPDF({
          orientation: orientation as "landscape" | "portrait",
          unit: "px",
          format: [imgWidth + 40, imgHeight + 40]
        });
        pdf.addImage(dataUrl, "JPEG", 20, 20, imgWidth, imgHeight);
        pdf.save(`${filename}.pdf`);
        toast.success("Architettura esportata in PDF");
      }
    } catch (error) {
      console.error("Export error:", error);
      toast.error(`Errore durante l'export: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setExporting(false);
    }
  };

  const buildHierarchy = (): ProcessHierarchy[] => {
    const items = viewType === "applications" ? applications : technologies;
    const hierarchy: ProcessHierarchy[] = [];

    const l0s = capabilities.length > 0 
      ? [...new Set(capabilities.map(c => c.l0))].sort()
      : L0_CATEGORIES;

    l0s.forEach((l0) => {
      const l1sFromCapabilities = [...new Set(capabilities.filter(c => c.l0 === l0).map(c => c.l1))].sort();
      
      const l1Items = l1sFromCapabilities.map((l1Name) => {
        const l2sFromCapabilities = [...new Set(capabilities.filter(c => c.l0 === l0 && c.l1 === l1Name && c.l2).map(c => c.l2))].sort();
        
        const l1FilteredItems = items.filter((item) => {
          if (item.processL1 === l1Name) return true;
          if (l1Name === "IT" && item.processL1 === "IT Operations") return true;
          if (l1Name === "Security & Identity" && item.processL1 === "Security") return true;
          if (l1Name === "Security Operations" && item.processL1 === "Security") return true;
          return false;
        });

        const l2Items = l2sFromCapabilities.map((l2Name) => {
          const l3sFromCapabilities = [...new Set(capabilities.filter(c => c.l0 === l0 && c.l1 === l1Name && c.l2 === l2Name && c.l3).map(c => c.l3))].sort();
          
          const l2FilteredItems = l1FilteredItems.filter((item) => {
            if (item.processL2 === l2Name) return true;
            return false;
          });

          const l3Items = l3sFromCapabilities.map((l3Name) => {
            const l3FilteredItems = l2FilteredItems.filter((item) => item.processL3 === l3Name);
            return {
              name: l3Name,
              applications: viewType === "applications" ? l3FilteredItems as Application[] : [],
              technologies: viewType === "technologies" ? l3FilteredItems as Technology[] : [],
            };
          });

          const itemsWithoutL3 = l2FilteredItems.filter((item) => !item.processL3 || !l3sFromCapabilities.includes(item.processL3));

          return {
            name: l2Name,
            l3Items: showEmptyProcesses ? l3Items : l3Items.filter(l3 => l3.applications.length > 0 || l3.technologies.length > 0),
            applications: viewType === "applications" ? itemsWithoutL3 as Application[] : [],
            technologies: viewType === "technologies" ? itemsWithoutL3 as Technology[] : [],
          };
        });

        const itemsWithoutL2 = l1FilteredItems.filter((item) => !item.processL2 || !l2sFromCapabilities.includes(item.processL2));

        return {
          name: l1Name,
          l2Items: showEmptyProcesses ? l2Items : l2Items.filter(l2 => l2.l3Items.length > 0 || l2.applications.length > 0 || l2.technologies.length > 0),
          applications: viewType === "applications" ? itemsWithoutL2 as Application[] : [],
          technologies: viewType === "technologies" ? itemsWithoutL2 as Technology[] : [],
        };
      });

      const filteredL1Items = showEmptyProcesses ? l1Items : l1Items.filter(l1 => l1.l2Items.length > 0 || l1.applications.length > 0 || l1.technologies.length > 0);

      if (showEmptyProcesses || filteredL1Items.length > 0) {
        hierarchy.push({
          l0,
          l1Items: filteredL1Items,
        });
      }
    });

    return hierarchy;
  };

  const normalizeCloudType = (cloudType: string | null, location: string | null): string => {
    const ct = (cloudType || "").toLowerCase();
    const loc = (location || "").toLowerCase();
    
    if (ct.includes("onprem") || ct.includes("on-prem") || ct.includes("on_prem") || 
        loc.includes("onprem") || loc.includes("on-prem") || loc.includes("on_prem")) return "OnPrem";
    if (ct.includes("aws") || loc.includes("aws")) return "AWS";
    if (ct.includes("azure") || loc.includes("azure")) return "Azure";
    if (ct.includes("google") || ct.includes("gcp") || loc.includes("google") || loc.includes("gcp")) return "Google";
    if (ct.includes("hybrid")) return "Hybrid";
    return "Unknown";
  };

  const renderInfrastructureView = () => {
    const infrastructureGroups: Record<string, Farm[]> = {
      "On-Premise": [],
      "Cloud": []
    };

    farms.forEach(farm => {
      const type = normalizeCloudType(farm.Hosting, farm.location);
      if (type === "OnPrem") {
        infrastructureGroups["On-Premise"].push(farm);
      } else {
        infrastructureGroups["Cloud"].push(farm);
      }
    });

    const groupColors: Record<string, { bg: string; border: string; text: string; gradient: string; accent: string }> = {
      "On-Premise": { 
        bg: "bg-slate-100 dark:bg-slate-900", 
        border: "border-slate-300 dark:border-slate-700", 
        text: "text-slate-900 dark:text-slate-100",
        gradient: "from-slate-200 via-slate-100 to-slate-200 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800",
        accent: "bg-slate-500"
      },
      "Cloud": { 
        bg: "bg-sky-50 dark:bg-sky-900/50", 
        border: "border-sky-300 dark:border-sky-700", 
        text: "text-sky-900 dark:text-sky-100",
        gradient: "from-sky-200 via-sky-100 to-sky-200 dark:from-sky-800 dark:via-sky-900 dark:to-sky-800",
        accent: "bg-sky-500"
      },
    };

    const CLOUD_ICONS = [
      { name: "AWS", url: "https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg" },
      { name: "Azure", url: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Microsoft_Azure.svg" },
      { name: "Google", url: "https://www.vectorlogo.zone/logos/google_cloud/google_cloud-icon.svg" }
    ];

    return (
      <div className="p-12 flex flex-col gap-20 min-w-[1200px]">
        {Object.entries(infrastructureGroups).map(([groupName, groupFarms]) => {
          if (groupFarms.length === 0) return null;
          const colors = groupColors[groupName];

          return (
            <div key={groupName} className="flex flex-col gap-10">
              <div className={`relative overflow-hidden rounded-[2.5rem] border-4 ${colors.border} bg-gradient-to-r ${colors.gradient} p-1 shadow-2xl`}>
                <div className="relative z-10 flex items-center justify-between gap-10 px-12 py-10">
                  <div className="flex items-center gap-10">
                    {groupName === "On-Premise" ? (
                      <div className="flex items-center gap-4">
                        <div className="bg-white/90 p-5 rounded-3xl shadow-xl border-2 border-slate-200 transform -rotate-3 hover:rotate-0 transition-transform">
                          <img src="https://upload.wikimedia.org/wikipedia/commons/1/18/Dell_logo_2016.svg" alt="Dell" className="w-14 h-14 object-contain" />
                        </div>
                        <div className="bg-white/90 p-5 rounded-3xl shadow-xl border-2 border-slate-200 transform rotate-3 hover:rotate-0 transition-transform">
                          <img src="https://upload.wikimedia.org/wikipedia/commons/9/9a/Vmware.svg" alt="VMware" className="w-14 h-14 object-contain" />
                        </div>
                        <div className="bg-white/90 p-5 rounded-3xl shadow-xl border-2 border-slate-200 transform -rotate-2 hover:rotate-0 transition-transform">
                          <img src="https://upload.wikimedia.org/wikipedia/commons/a/ad/HP_logo_2012.svg" alt="HP" className="w-14 h-14 object-contain" />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-4">
                        {CLOUD_ICONS.map((icon, i) => (
                          <div key={i} className={`bg-white/90 p-5 rounded-3xl shadow-xl border-2 border-sky-100 transform ${i % 2 === 0 ? '-rotate-3' : 'rotate-3'} hover:rotate-0 transition-transform`}>
                            <img src={icon.url} alt={icon.name} className="w-14 h-14 object-contain" title={icon.name} />
                          </div>
                        ))}
                      </div>
                    )}
                    
                    <div className="flex flex-col">
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-10 ${colors.accent} rounded-full`} />
                        <h2 className={`text-6xl font-black ${colors.text} tracking-tighter uppercase`}>
                          {groupName}
                        </h2>
                      </div>
                      <p className={`text-2xl font-bold ${colors.text} opacity-60 ml-6`}>
                        {groupFarms.length} {groupFarms.length === 1 ? 'Architecture Hub' : 'Architecture Hubs'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="hidden xl:flex flex-col items-end opacity-20">
                    <span className="text-[120px] font-black leading-none select-none tracking-tighter">
                      {groupName === "On-Premise" ? "LOCAL" : "PUBLIC"}
                    </span>
                    <span className="text-4xl font-bold tracking-[0.5em] -mt-4 pr-2">INFRASTRUCTURE</span>
                  </div>
                </div>
                
                <div className={`absolute -right-20 -top-20 w-80 h-80 ${colors.accent} opacity-[0.05] rounded-full blur-[100px]`} />
                <div className={`absolute -left-20 -bottom-20 w-80 h-80 ${colors.accent} opacity-[0.05] rounded-full blur-[100px]`} />
              </div>

              <div className="flex gap-6 min-w-max px-4">
                {groupFarms.map(farm => (
                  <FarmCard
                    key={farm.id}
                    farm={farm}
                    onClick={() => handleFarmClick(farm)}
                    machineCount={machinesByFarm[farm.id]?.length || 0}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderHorizontalHierarchy = () => {
    if (viewType === "infrastructure") {
      return renderInfrastructureView();
    }

    const hierarchy = buildHierarchy();
    const items = viewType === "applications" ? applications : technologies;
    const itemsWithoutProcess = items.filter((item) => {
      if (!item.processL1) return true;
      const isMapped = capabilities.some(c => 
        c.l1 === item.processL1 || 
        (c.l1 === "IT" && item.processL1 === "IT Operations") ||
        (c.l1 === "Security & Identity" && item.processL1 === "Security") ||
        (c.l1 === "Security Operations" && item.processL1 === "Security")
      );
      return !isMapped;
    });

    return (
      <div className="p-8 flex flex-col gap-8 min-w-max architecture-scroll">
        {hierarchy.map((l0Node) => {
          const colors = L0_COLORS[l0Node.l0] || L0_COLORS["Core Business"];
          
          return (
            <div key={l0Node.l0} className="flex flex-col gap-4">
              <div className={`${colors.bg} ${colors.border} border-4 rounded-lg p-4`}>
                <h2 className={`text-xl font-bold ${colors.text} uppercase tracking-wide`}>
                  {l0Node.l0}
                </h2>
              </div>

              {l0Node.l1Items.length > 0 && (
                <div className="flex gap-6 ml-8">
                  {l0Node.l1Items.map((l1Node) => (
                    <div key={`${l0Node.l0}-${l1Node.name}`} className="flex flex-col gap-3 min-w-max">
                      <div className="bg-secondary border-2 border-border rounded-lg px-4 py-2 min-w-[220px]">
                        <h3 className="text-base font-semibold whitespace-nowrap">
                          {l1Node.name}
                        </h3>
                      </div>

                      {(l1Node.l2Items.length > 0 || l1Node.applications.length > 0 || l1Node.technologies.length > 0) && (
                        <div className="flex gap-4 ml-4">
                          {l1Node.l2Items.map((l2Node) => (
                            <div key={`${l0Node.l0}-${l1Node.name}-${l2Node.name}`} className="flex flex-col gap-2 min-w-max">
                              <div className="bg-muted border border-border rounded px-3 py-1 min-w-[200px]">
                                <h4 className="text-sm font-medium whitespace-nowrap">
                                  {l2Node.name}
                                </h4>
                              </div>

                              {(l2Node.l3Items.length > 0 || l2Node.applications.length > 0 || l2Node.technologies.length > 0) && (
                                <div className="flex gap-3 ml-2">
                                  {l2Node.l3Items.map((l3Node) => (
                                    <div key={`${l0Node.l0}-${l1Node.name}-${l2Node.name}-${l3Node.name}`} className="flex flex-col gap-2 min-w-max">
                                      <div className="bg-card border border-border rounded px-2 py-1 min-w-[180px]">
                                        <h5 className="text-xs font-medium whitespace-nowrap">
                                          {l3Node.name}
                                        </h5>
                                      </div>

                                      <div className="flex gap-3">
                                        {viewType === "applications" && l3Node.applications.map((app) => (
                                          <ApplicationCard key={`app-${app.id}`} application={app} onClick={() => handleCardClick(app)} filterMode={filterMode} />
                                        ))}
                                        {viewType === "technologies" && l3Node.technologies.map((tech) => (
                                          <TechnologyCard key={`tech-${tech.id}`} technology={tech} onClick={() => handleCardClick(tech)} />
                                        ))}
                                      </div>
                                    </div>
                                  ))}

                                  {(l2Node.applications.length > 0 || l2Node.technologies.length > 0) && (
                                    <div className="flex gap-3">
                                      {viewType === "applications" && l2Node.applications.map((app) => (
                                        <ApplicationCard key={`app-l2-${app.id}`} application={app} onClick={() => handleCardClick(app)} filterMode={filterMode} />
                                      ))}
                                      {viewType === "technologies" && l2Node.technologies.map((tech) => (
                                        <TechnologyCard key={`tech-l2-${tech.id}`} technology={tech} onClick={() => handleCardClick(tech)} />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}

                          {(l1Node.applications.length > 0 || l1Node.technologies.length > 0) && (
                            <div className="flex gap-3">
                              {viewType === "applications" && l1Node.applications.map((app) => (
                                <ApplicationCard key={`app-l1-${app.id}`} application={app} onClick={() => handleCardClick(app)} filterMode={filterMode} />
                              ))}
                              {viewType === "technologies" && l1Node.technologies.map((tech) => (
                                <TechnologyCard key={`tech-l1-${tech.id}`} technology={tech} onClick={() => handleCardClick(tech)} />
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        
        {itemsWithoutProcess.length > 0 && (
          <div className="flex flex-col gap-4">
            <div className="bg-muted/50 border-4 border-dashed border-muted-foreground/30 rounded-lg p-4">
              <h2 className="text-xl font-bold text-muted-foreground uppercase tracking-wide">
                {viewType === "applications" ? "Applicazioni" : "Tecnologie"} senza processo
              </h2>
            </div>
            
            <div className="flex gap-3 ml-8">
              {viewType === "applications" && itemsWithoutProcess.map((app) => (
                <ApplicationCard key={`app-no-process-${app.id}`} application={app as Application} onClick={() => handleCardClick(app)} filterMode={filterMode} />
              ))}
              {viewType === "technologies" && itemsWithoutProcess.map((tech) => (
                <TechnologyCard key={`tech-no-process-${tech.id}`} technology={tech as Technology} onClick={() => handleCardClick(tech)} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const getViewLabel = () => {
    if (viewType === "applications") return "Applicazioni";
    if (viewType === "technologies") return "Tecnologie";
    return "Infrastrutture";
  };

  const getFilterLabel = () => {
    if (filterMode === "cloud") return "Cloud Type";
    if (filterMode === "target") return "Target";
    return "Nessun Filtro";
  };

  return (
    <div className="flex flex-col min-h-0">
      <div className="vetro-forte border-0 border-b shadow-sm z-10 sticky top-0">
        <div className="mx-auto max-w-7xl px-4 py-1.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2 h-8 text-xs">
                    <Menu className="h-3 w-3" />
                    <span className="font-semibold">{getViewLabel()}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuItem onClick={() => setViewType("applications")}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--violet-bright)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <rect x="2" y="3" width="20" height="14" rx="2" />
                      <line x1="8" y1="21" x2="16" y2="21" />
                      <line x1="12" y1="17" x2="12" y2="21" />
                    </svg>
                    Applicazioni
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setViewType("technologies")}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--cyan)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <rect x="2" y="2" width="8" height="8" rx="1.5" />
                      <rect x="14" y="2" width="8" height="8" rx="1.5" />
                      <rect x="2" y="14" width="8" height="8" rx="1.5" />
                      <rect x="14" y="14" width="8" height="8" rx="1.5" />
                    </svg>
                    Tecnologie
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setViewType("infrastructure")}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="url(#iconGrad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                      <rect x="4" y="4" width="16" height="6" rx="2" />
                      <rect x="4" y="14" width="16" height="6" rx="2" />
                      <line x1="4" y1="10" x2="4" y2="14" />
                      <line x1="20" y1="10" x2="20" y2="14" />
                    </svg>
                    Infrastrutture
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {(viewType === "applications" || viewType === "technologies") && (
                <Button 
                  variant={showEmptyProcesses ? "outline" : "default"} 
                  size="sm" 
                  onClick={() => setShowEmptyProcesses(!showEmptyProcesses)}
                  className="gap-2 h-8 text-xs"
                >
                  {showEmptyProcesses ? <><LayoutList className="h-3 w-3" /> <span className="hidden md:inline">Vista Estesa</span></> : <><Sparkles className="h-3 w-3" /> <span className="hidden md:inline">Vista Sintetica</span></>}
                </Button>
              )}

              {viewType === "applications" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant={filterMode !== "none" ? "default" : "outline"} size="sm" className="gap-2 h-8 text-xs">
                      <Filter className="h-3 w-3" />
                      <span className="hidden md:inline">{getFilterLabel()}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    <DropdownMenuLabel>Filtra per Colore</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setFilterMode("none")}>Nessun Filtro</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setFilterMode("cloud")}>Cloud Type</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setFilterMode("target")}>Target</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              
              <DocumentParserDialog 
                onSuccess={() => fetchData()}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2 h-8 text-xs">
                    <Upload className="h-3 w-3" />
                    <span className="hidden md:inline">Document Parser</span>
                  </Button>
                }
              />



              {!loading && (applications.length > 0 || technologies.length > 0 || farms.length > 0) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" disabled={exporting} className="gap-2 h-8 text-xs">
                      {exporting ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImageIcon className="h-3 w-3" />}
                      <span className="hidden md:inline">Esporta</span>
                    </Button>
                  </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleExportImage("jpg")}>Esporta come JPG</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleExportImage("pdf")}>Esporta come PDF</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <TransformWrapper
            initialScale={0.5}
            minScale={0.1}
            maxScale={3}
            centerOnInit={false}
            centerZoomedOut={false}
            limitToBounds={false}
            onTransform={(_ref, state) => handleTransformed({ state })}
          >
            {(ref) => {
              const { zoomIn, zoomOut, resetTransform, centerView, setTransform } = ref;
              transformFunctionsRef.current = { resetTransform, centerView, setTransform, instance: ref };
              return (
                <>
                  <div className="absolute right-4 top-4 z-10 flex flex-col gap-2 bg-background/90 backdrop-blur-sm p-2 rounded-lg border shadow-lg">
                    <Button size="icon" variant="secondary" onClick={() => zoomIn()} className="h-8 w-8"><ZoomIn className="h-3 w-3" /></Button>
                    <Button size="icon" variant="secondary" onClick={() => zoomOut()} className="h-8 w-8"><ZoomOut className="h-3 w-3" /></Button>
                    <Button size="icon" variant="secondary" onClick={() => { resetTransform(); setTimeout(() => setTransform(50, 0, 0.5, 100), 100); }} className="h-8 w-8"><Maximize2 className="h-3 w-3" /></Button>
                  </div>
                  <TransformComponent
                    wrapperClass="w-full h-full"
                    contentClass="min-w-max min-h-max"
                    wrapperStyle={{ width: '100%', height: '100%' }}
                    contentStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}
                  >
                    <div className="bg-gradient-to-br from-background via-muted/5 to-background" ref={contentRef}>
                      {renderHorizontalHierarchy()}
                    </div>
                  </TransformComponent>
                </>
              );
            }}
          </TransformWrapper>
        )}
      </div>

      <div className="h-6 w-full bg-muted/30 border-t overflow-x-auto scrollbar-thin z-20" ref={scrollbarRef} onScroll={handleScroll}>
        <div style={{ width: (contentWidth * 1.5) + 'px' }} className="h-px" />
      </div>

      <DetailDrawer open={drawerOpen} onOpenChange={setDrawerOpen} item={selectedItem} viewType={viewType} />
      <FarmDetailDrawer open={farmDrawerOpen} onOpenChange={setFarmDrawerOpen} farm={selectedFarm} />
    </div>
  );
}
