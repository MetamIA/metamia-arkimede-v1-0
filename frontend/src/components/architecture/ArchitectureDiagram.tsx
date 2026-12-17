"use client";

import React from "react";
import { 
  Database, 
  Server, 
  Container,
  Smartphone,
  Zap,
  Shield,
  MonitorDot,
  Cpu,
  HardDrive,
  ArrowRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Mappa ComponentType a icone (solo infrastrutturali)
const COMPONENT_ICONS: Record<string, any> = {
  "Server": Server,
  "VM": Server,
  "DB": Database,
  "Container": Container,
  "Client": Smartphone,
  "LB": Zap,
  "Firewall": Shield,
};

// Colori per ogni tipo di componente
const COMPONENT_COLORS: Record<string, { bg: string; icon: string; border: string }> = {
  "Server": { bg: "#dbeafe", icon: "#2563eb", border: "#93c5fd" },
  "VM": { bg: "#e0e7ff", icon: "#4f46e5", border: "#a5b4fc" },
  "DB": { bg: "#dcfce7", icon: "#16a34a", border: "#86efac" },
  "Container": { bg: "#fce7f3", icon: "#e11d48", border: "#fda4af" },
  "Client": { bg: "#ffedd5", icon: "#ea580c", border: "#fdba74" },
  "LB": { bg: "#fef3c7", icon: "#d97706", border: "#fcd34d" },
  "Firewall": { bg: "#ede9fe", icon: "#7c3aed", border: "#c4b5fd" },
};

export type InfrastructureComponent = {
  ComponentID: string;
  ComponentType: string;
  Name: string;
  Description: string;
  Layer: string; // FE, BE, DATA
  Environment: string;
  IPAddress: string;
  Hostname: string;
  OS: string;
  CPU: string;
  RAM_GB: string;
  Storage_GB: string;
  Location: string;
  Provider: string;
  NetworkZone: string;
  VLAN: string;
  Target: string; // Separati da ";"
  Port: string;
};

export type ApplicationInteraction = {
  id: number;
  source: string;
  target: string;
  interaction: string;
  direction: string;
  read_write: string;
  description: string;
};

type ArchitectureDiagramProps = {
  mode?: "infrastructure" | "application";
  components?: InfrastructureComponent[];
  interactions?: ApplicationInteraction[];
};

// Identifica componenti secondari (LB e Firewall)
function isSecondaryComponent(componentType: string): boolean {
  return componentType === "LB" || componentType === "Firewall";
}

// Layout VERTICALE a 3 layer: FE, BE, DATA (dall'alto verso il basso)
function calculateLayerPositions(components: InfrastructureComponent[]) {
  const layers = { FE: [] as InfrastructureComponent[], BE: [] as InfrastructureComponent[], DATA: [] as InfrastructureComponent[] };
  
  components.forEach(comp => {
    const layer = comp.Layer?.toUpperCase();
    if (layer === "FE") layers.FE.push(comp);
    else if (layer === "BE") layers.BE.push(comp);
    else if (layer === "DATA") layers.DATA.push(comp);
    else layers.BE.push(comp); // Default a BE se non specificato
  });
  
  return layers;
}

export function ArchitectureDiagram({ mode = "infrastructure", components = [], interactions = [] }: ArchitectureDiagramProps) {
  // --- INFRASTRUCTURE RENDER LOGIC ---
  if (mode === "infrastructure") {
    const layers = calculateLayerPositions(components);
    const environment = components[0]?.Environment || "Unknown";
    
    const primaryNodeWidth = 180;
    const primaryNodeHeight = 160;
    const secondaryNodeWidth = 120;
    const secondaryNodeHeight = 100;
    
    const layerSpacing = 280;
    const nodeSpacing = 40;
    const padding = 80;
    
    const maxNodesInLayer = Math.max(layers.FE.length, layers.BE.length, layers.DATA.length, 1);
    const totalWidth = Math.max(1200, padding * 2 + (maxNodesInLayer * primaryNodeWidth) + ((maxNodesInLayer - 1) * nodeSpacing));
    const totalHeight = padding * 2 + layerSpacing * 2 + primaryNodeHeight * 3;
    
    const connections: { from: string; to: string[]; port: string }[] = [];
    components.forEach(comp => {
      if (comp.Target && comp.Target !== "-" && comp.Target.trim() !== "") {
        const targets = comp.Target.split(";").map(t => t.trim()).filter(t => t);
        if (targets.length > 0) {
          connections.push({
            from: comp.ComponentID,
            to: targets,
            port: comp.Port || ""
          });
        }
      }
    });
    
    const nodePositions = new Map<string, { x: number; y: number; layer: string; width: number; height: number }>();
    
    ["FE", "BE", "DATA"].forEach((layerName, layerIndex) => {
      const layerComponents = layers[layerName as keyof typeof layers];
      const layerY = padding + layerIndex * layerSpacing;
      
      let totalLayerWidth = 0;
      layerComponents.forEach(comp => {
        const isSecondary = isSecondaryComponent(comp.ComponentType);
        totalLayerWidth += isSecondary ? secondaryNodeWidth : primaryNodeWidth;
      });
      totalLayerWidth += (layerComponents.length - 1) * nodeSpacing;
      
      const offsetX = (totalWidth - totalLayerWidth) / 2;
      let currentX = offsetX;
      
      layerComponents.forEach((comp) => {
        const isSecondary = isSecondaryComponent(comp.ComponentType);
        const nodeWidth = isSecondary ? secondaryNodeWidth : primaryNodeWidth;
        const nodeHeight = isSecondary ? secondaryNodeHeight : primaryNodeHeight;
        
        nodePositions.set(comp.ComponentID, {
          x: currentX,
          y: layerY,
          layer: layerName,
          width: nodeWidth,
          height: nodeHeight
        });
        
        currentX += nodeWidth + nodeSpacing;
      });
    });

    return (
      <div className="w-full h-full bg-background rounded-xl border-2 shadow-lg overflow-auto">
        <div className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b px-6 py-3 flex items-center justify-between">
          <h3 className="font-bold text-lg">Mappa Infrastrutturale</h3>
          <Badge variant="default" className="text-sm px-4 py-1.5">
            Environment: {environment}
          </Badge>
        </div>

        <div className="p-6">
          <svg width={totalWidth} height={totalHeight} className="mx-auto">
            <defs>
              <marker id="arrowhead" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
                <path d="M0,0 L0,10 L10,5 z" fill="#6366f1" />
              </marker>
              <filter id="shadow">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.3"/>
              </filter>
              <filter id="shadow-light">
                <feDropShadow dx="0" dy="1" stdDeviation="2" floodOpacity="0.2"/>
              </filter>
            </defs>
            
            {["FE", "BE", "DATA"].map((layerName, layerIndex) => {
              const layerY = padding + layerIndex * layerSpacing - 50;
              const layerComponents = layers[layerName as keyof typeof layers];
              if (layerComponents.length === 0) return null;
              
              const colors = {
                FE: { bg: "#dbeafe", border: "#3b82f6", text: "#1e40af" },
                BE: { bg: "#e9d5ff", border: "#a855f7", text: "#7e22ce" },
                DATA: { bg: "#d1fae5", border: "#10b981", text: "#047857" }
              }[layerName as "FE" | "BE" | "DATA"];
              
              const icon = { FE: "🖥️", BE: "⚙️", DATA: "💾" }[layerName as "FE" | "BE" | "DATA"];
              
              return (
                <g key={layerName}>
                  <rect x={padding - 40} y={layerY} width={totalWidth - padding * 2 + 80} height={primaryNodeHeight + 100} rx="16" fill={colors.bg} fillOpacity="0.2" stroke={colors.border} strokeWidth="3" strokeDasharray="8 4" />
                  <rect x={padding - 20} y={layerY + 15} width="110" height="36" rx="8" fill="white" stroke={colors.border} strokeWidth="2" filter="url(#shadow)" />
                  <text x={padding - 8} y={layerY + 38} className="text-xl">{icon}</text>
                  <text x={padding + 18} y={layerY + 38} className="text-base font-bold" fill={colors.text}>{layerName}</text>
                </g>
              );
            })}
            
            {connections.map((conn, idx) => {
              const fromPos = nodePositions.get(conn.from);
              if (!fromPos) return null;
              return conn.to.map((targetId, targetIdx) => {
                const toPos = nodePositions.get(targetId);
                if (!toPos) return null;
                const x1 = fromPos.x + fromPos.width / 2;
                const y1 = fromPos.y + fromPos.height;
                const x2 = toPos.x + toPos.width / 2;
                const y2 = toPos.y;
                const midY = (y1 + y2) / 2;
                return (
                  <g key={`${idx}-${targetIdx}`}>
                    <path d={`M ${x1} ${y1} Q ${x1} ${midY} ${(x1 + x2) / 2} ${midY} T ${x2} ${y2}`} fill="none" stroke="#6366f1" strokeWidth="2" markerEnd="url(#arrowhead)" opacity="0.6" />
                    {conn.port && conn.port !== "-" && (
                      <g>
                        <rect x={(x1 + x2) / 2 - 25} y={midY - 10} width="50" height="20" rx="10" fill="white" stroke="#6366f1" strokeWidth="1.5" />
                        <text x={(x1 + x2) / 2} y={midY + 4} textAnchor="middle" className="text-[10px] font-semibold fill-primary">:{conn.port}</text>
                      </g>
                    )}
                  </g>
                );
              });
            })}
            
            {components.map((component) => {
              const pos = nodePositions.get(component.ComponentID);
              if (!pos) return null;
              const isSecondary = isSecondaryComponent(component.ComponentType);
              const IconComponent = COMPONENT_ICONS[component.ComponentType] || Server;
              const colors = COMPONENT_COLORS[component.ComponentType] || COMPONENT_COLORS["Server"];
              
              if (isSecondary) {
                return (
                  <g key={component.ComponentID} filter="url(#shadow-light)" opacity="0.85">
                    <rect x={pos.x} y={pos.y} width={pos.width} height={pos.height} rx="6" fill="white" stroke={colors.border} strokeWidth="2" strokeDasharray="4 2" className="dark:fill-card" />
                    <rect x={pos.x} y={pos.y} width={pos.width} height={35} rx="6" fill={colors.bg} />
                    <circle cx={pos.x + 20} cy={pos.y + 17.5} r="12" fill="white" stroke={colors.icon} strokeWidth="1.5" />
                    <foreignObject x={pos.x + 11} y={pos.y + 9} width={18} height={18}>
                      <IconComponent className="w-[18px] h-[18px]" style={{ color: colors.icon }} strokeWidth={2.5} />
                    </foreignObject>
                    <text x={pos.x + 36} y={pos.y + 15} className="text-[8px] font-bold" fill={colors.icon}>{component.ComponentType}</text>
                    <text x={pos.x + 36} y={pos.y + 26} className="text-[10px] font-semibold fill-foreground">
                      {component.Name.length > 10 ? component.Name.substring(0, 10) + "..." : component.Name}
                    </text>
                    <foreignObject x={pos.x + 6} y={pos.y + 40} width={pos.width - 12} height={pos.height - 46}>
                      <div className="text-[7px] space-y-1 text-muted-foreground">
                        {component.Description && <div className="text-foreground/70 font-medium leading-tight">{component.Description.length > 35 ? component.Description.substring(0, 35) + "..." : component.Description}</div>}
                        {component.Target && component.Target !== "-" && <div className="flex items-start gap-1 mt-1"><span className="font-semibold text-[6px]">→</span><span className="text-foreground/80 text-[6px] leading-tight">{component.Target.length > 30 ? component.Target.substring(0, 30) + "..." : component.Target}</span></div>}
                      </div>
                    </foreignObject>
                    <rect x={pos.x + pos.width - 48} y={pos.y + 4} width="44" height="12" rx="6" fill="#94a3b8" opacity="0.3" />
                    <text x={pos.x + pos.width - 26} y={pos.y + 12} textAnchor="middle" className="text-[6px] font-bold fill-slate-700 dark:fill-slate-300">SEC</text>
                  </g>
                );
              }
              
              return (
                <g key={component.ComponentID} filter="url(#shadow)">
                  <rect x={pos.x} y={pos.y} width={pos.width} height={pos.height} rx="8" fill="white" stroke={colors.border} strokeWidth="2" className="dark:fill-card" />
                  <rect x={pos.x} y={pos.y} width={pos.width} height={50} rx="8" fill={colors.bg} />
                  <circle cx={pos.x + 30} cy={pos.y + 25} r="18" fill="white" stroke={colors.icon} strokeWidth="2" />
                  <foreignObject x={pos.x + 16} y={pos.y + 11} width={28} height={28}>
                    <IconComponent className="w-7 h-7" style={{ color: colors.icon }} strokeWidth={2.5} />
                  </foreignObject>
                  <text x={pos.x + 52} y={pos.y + 20} className="text-[9px] font-bold" fill={colors.icon}>{component.ComponentType}</text>
                  <text x={pos.x + 52} y={pos.y + 33} className="text-xs font-semibold fill-foreground">
                    {component.Name.length > 12 ? component.Name.substring(0, 12) + "..." : component.Name}
                  </text>
                  <foreignObject x={pos.x + 8} y={pos.y + 56} width={pos.width - 16} height={pos.height - 62}>
                    <div className="text-[8px] space-y-0.5 text-muted-foreground">
                      <div className="flex items-center gap-1"><span className="font-medium min-w-[32px]">IP:</span><span className="font-mono text-foreground/80 text-[7px]">{component.IPAddress || "-"}</span></div>
                      <div className="flex items-center gap-1"><span className="font-medium min-w-[32px]">Host:</span><span className="font-mono text-foreground/80 text-[7px] truncate">{component.Hostname || "-"}</span></div>
                      <div className="flex items-center gap-1"><span className="font-medium min-w-[32px]">OS:</span><span className="text-foreground/80 text-[7px] truncate">{component.OS || "-"}</span></div>
                      <div className="flex items-center gap-1"><span className="font-medium min-w-[32px]">CPU:</span><span className="text-foreground/80 text-[7px]">{component.CPU || "-"}</span></div>
                      <div className="flex items-center gap-1"><span className="font-medium min-w-[32px]">RAM:</span><span className="text-foreground/80 text-[7px]">{component.RAM_GB ? `${component.RAM_GB} GB` : "-"}</span></div>
                      <div className="flex items-center gap-1"><span className="font-medium min-w-[32px]">Disk:</span><span className="text-foreground/80 text-[7px]">{component.Storage_GB ? `${component.Storage_GB} GB` : "-"}</span></div>
                    </div>
                  </foreignObject>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  // --- APPLICATION RENDER LOGIC (Context Diagram) ---
  const uniqueApps = Array.from(new Set([
    ...interactions.map(i => i.source),
    ...interactions.map(i => i.target)
  ])).filter(app => app);

  const nodeSize = 120;
  const padding = 100;
  const horizontalSpacing = 300;
  const verticalSpacing = 200;

  // Simple layout for context diagram: Central node in middle, others around
  // For now, let's put "Client" on the left, and other apps in columns
  const appPositions = new Map<string, { x: number; y: number }>();
  
  // Identify core app (one with most interactions) or Client
  const clientApps = uniqueApps.filter(a => a.toLowerCase() === "client");
  const otherApps = uniqueApps.filter(a => a.toLowerCase() !== "client");

  // Grid layout
  const cols = 3;
  uniqueApps.forEach((app, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    appPositions.set(app, {
      x: padding + col * horizontalSpacing,
      y: padding + row * verticalSpacing
    });
  });

  const totalWidth = padding * 2 + (Math.min(uniqueApps.length, cols) - 1) * horizontalSpacing + nodeSize;
  const totalHeight = padding * 2 + Math.ceil(uniqueApps.length / cols) * verticalSpacing;

  return (
    <div className="w-full h-full bg-background rounded-xl border-2 shadow-lg overflow-auto">
      <div className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b px-6 py-3 flex items-center justify-between">
        <h3 className="font-bold text-lg">Mappa Applicativa (Context Diagram)</h3>
        <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
          {uniqueApps.length} APPLICAZIONI
        </Badge>
      </div>

      <div className="p-10">
        <svg width={totalWidth} height={totalHeight} className="mx-auto">
          <defs>
            <marker id="arrowhead-app" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
              <path d="M0,0 L0,10 L10,5 z" fill="#3b82f6" />
            </marker>
          </defs>

          {/* Connections */}
          {interactions.map((inter, idx) => {
            const from = appPositions.get(inter.source);
            const to = appPositions.get(inter.target);
            if (!from || !to) return null;

            const x1 = from.x + nodeSize / 2;
            const y1 = from.y + nodeSize / 2;
            const x2 = to.x + nodeSize / 2;
            const y2 = to.y + nodeSize / 2;

            // Offset if same source/target but multiple interactions
            const samePairs = interactions.filter(i => 
              (i.source === inter.source && i.target === inter.target) || 
              (i.source === inter.target && i.target === inter.source)
            );
            const pairIdx = samePairs.findIndex(i => i.id === inter.id);
            const offset = (pairIdx - (samePairs.length - 1) / 2) * 20;

            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.sqrt(dx * dx + dy * dy);
            const ux = dx / len;
            const uy = dy / len;
            
            // Perpendicular vector for offset
            const px = -uy;
            const py = ux;

            const startX = x1 + ux * (nodeSize / 2 + 5) + px * offset;
            const startY = y1 + uy * (nodeSize / 2 + 5) + py * offset;
            const endX = x2 - ux * (nodeSize / 2 + 10) + px * offset;
            const endY = y2 - uy * (nodeSize / 2 + 10) + py * offset;

            return (
              <g key={inter.id}>
                <path
                  d={`M ${startX} ${startY} L ${endX} ${endY}`}
                  stroke="#3b82f6"
                  strokeWidth="2"
                  fill="none"
                  markerEnd="url(#arrowhead-app)"
                  strokeDasharray={inter.interaction === "Asynchronous Event" ? "5 3" : "0"}
                />
                <g transform={`translate(${(startX + endX) / 2 + px * (offset + 15)}, ${(startY + endY) / 2 + py * (offset + 15)})`}>
                  <rect
                    x="-40"
                    y="-10"
                    width="80"
                    height="20"
                    rx="4"
                    fill="white"
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                  <text
                    textAnchor="middle"
                    y="3"
                    className="text-[8px] font-bold fill-blue-600"
                  >
                    {inter.interaction} ({inter.read_write})
                  </text>
                </g>
              </g>
            );
          })}

          {/* Nodes */}
          {uniqueApps.map((app) => {
            const pos = appPositions.get(app)!;
            const isClient = app.toLowerCase() === "client";
            
            return (
              <g key={app}>
                <rect
                  x={pos.x}
                  y={pos.y}
                  width={nodeSize}
                  height={nodeSize}
                  rx="20"
                  fill="white"
                  stroke={isClient ? "#94a3b8" : "#3b82f6"}
                  strokeWidth="2"
                  filter="drop-shadow(0 4px 6px rgba(0,0,0,0.1))"
                />
                
                {/* Logo Area */}
                <rect
                  x={pos.x + 20}
                  y={pos.y + 15}
                  width={80}
                  height={60}
                  rx="10"
                  fill="#f8fafc"
                />
                
                {isClient ? (
                  <foreignObject x={pos.x + 40} y={pos.y + 25} width={40} height={40}>
                    <Smartphone className="w-10 h-10 text-slate-400" />
                  </foreignObject>
                ) : (
                  <image
                    href={`/api/logo/${encodeURIComponent(app)}`}
                    x={pos.x + 25}
                    y={pos.y + 20}
                    width="70"
                    height="50"
                    preserveAspectRatio="xMidYMid meet"
                    onError={(e: any) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
                
                <text
                  x={pos.x + nodeSize / 2}
                  y={pos.y + nodeSize - 20}
                  textAnchor="middle"
                  className="text-[10px] font-black uppercase tracking-tight fill-slate-700"
                >
                  {app.length > 15 ? app.substring(0, 15) + "..." : app}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
