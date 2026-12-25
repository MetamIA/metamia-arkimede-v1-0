import { fetchApi } from "@/lib/rete";
import { Farm, Machine } from "@/types/enterprise";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Server, HardDrive, Container, Cloud, Loader2, Activity, AlertCircle, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useBrandLogo } from "@/hooks/use-brand-logo";

interface FarmDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  farm: Farm | null;
}

// Global cache for technology name to iconName mapping
let techNameToIconCache: Record<string, string> | null = null;
let cacheFetchPromise: Promise<void> | null = null;

const fetchTechMapping = async () => {
  if (techNameToIconCache) return;
  if (cacheFetchPromise) {
    await cacheFetchPromise;
    return;
  }

  cacheFetchPromise = (async () => {
    try {
      const res = await fetchApi("/api/technologies");
      const technologies = await res.json();
      
      techNameToIconCache = {};
      technologies.forEach((tech: any) => {
        if (tech.name && tech.iconName) {
          techNameToIconCache![tech.name] = tech.iconName;
        }
      });
    } catch (error) {
      console.error("Error fetching technology mapping:", error);
      techNameToIconCache = {};
    }
  })();

  await cacheFetchPromise;
};

export function FarmDetailDrawer({ open, onOpenChange, farm }: FarmDetailDrawerProps) {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(false);
  const [techMap, setTechMap] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchTechMapping().then(() => {
      if (techNameToIconCache) {
        setTechMap(techNameToIconCache);
      }
    });
  }, []);

  useEffect(() => {
    if (open && farm) {
      fetchMachines();
    }
  }, [open, farm]);

  const fetchMachines = async () => {
    if (!farm) return;
    
    setLoading(true);
    try {
      const res = await fetchApi(`/api/machines?farmId=${farm.id}`);
      const data = await res.json();
      setMachines(data);
    } catch (error) {
      console.error("Error fetching machines:", error);
      setMachines([]);
    } finally {
      setLoading(false);
    }
  };

  if (!farm) return null;

  const technologies = farm.technologies?.split(';').filter(Boolean) || [];

  // Cloud provider logo URLs (official SVG logos)
  const CLOUD_LOGOS: Record<string, string> = {
    "aws": "https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg",
    "azure": "https://upload.wikimedia.org/wikipedia/commons/f/fa/Microsoft_Azure.svg",
    "google": "https://www.vectorlogo.zone/logos/google_cloud/google_cloud-icon.svg",
    "gcp": "https://www.vectorlogo.zone/logos/google_cloud/google_cloud-icon.svg",
    "dell": "https://upload.wikimedia.org/wikipedia/commons/1/18/Dell_logo_2016.svg",
    "vmware": "https://upload.wikimedia.org/wikipedia/commons/9/9a/Vmware.svg",
    "hp": "https://upload.wikimedia.org/wikipedia/commons/a/ad/HP_logo_2012.svg",
    "hpe": "https://upload.wikimedia.org/wikipedia/commons/4/46/Hewlett_Packard_Enterprise_logo.svg",
    "nutanix": "https://upload.wikimedia.org/wikipedia/commons/b/b5/Nutanix_Logo.svg",
    "cisco": "https://upload.wikimedia.org/wikipedia/commons/0/08/Cisco_logo_blue_2016.svg",
    "onprem": "https://upload.wikimedia.org/wikipedia/commons/e/e1/Dell_Technologies_logo.svg",
    "hybrid": "https://upload.wikimedia.org/wikipedia/commons/9/9a/Vmware.svg",
  };

  // Get cloud provider from provider, Hosting or location
  const getCloudProvider = (): string => {
    const provider = (farm.provider || "").toLowerCase();
    const Hosting = (farm.Hosting || "").toLowerCase();
    const location = (farm.location || "").toLowerCase();
    const name = (farm.name || "").toLowerCase();
    
    if (provider.includes("aws") || Hosting.includes("aws") || location.includes("aws") || name.includes("aws")) return "aws";
    if (provider.includes("azure") || Hosting.includes("azure") || location.includes("azure") || name.includes("azure")) return "azure";
    if (provider.includes("google") || provider.includes("gcp") || Hosting.includes("google") || Hosting.includes("gcp") || location.includes("google") || location.includes("gcp")) return "google";
    if (provider.includes("dell")) return "dell";
    if (provider.includes("vmware")) return "vmware";
    if (provider.includes("hp")) return "hp";
    if (provider.includes("nutanix")) return "nutanix";
    if (provider.includes("cisco")) return "cisco";
    if (Hosting.includes("hybrid")) return "hybrid";
    return "onprem";
  };

  const cloudProvider = getCloudProvider();
  const cloudLogoUrl = CLOUD_LOGOS[cloudProvider];

  const getTypeIcon = () => {
    const typeStr = (farm.Type || "").toLowerCase();
    if (typeStr.includes("physical")) return Server;
    if (typeStr.includes("virtual") || typeStr.includes("vm")) return HardDrive;
    if (typeStr.includes("container") || typeStr.includes("k8s") || typeStr.includes("kubernetes")) return Container;
    return Cloud;
  };

  const TypeIcon = getTypeIcon();

  const getStatusIcon = (status: string | null) => {
    if (status === "Active") return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    if (status === "Maintenance") return <Activity className="h-4 w-4 text-yellow-600" />;
    return <AlertCircle className="h-4 w-4 text-red-600" />;
  };

  const getStatusColor = (status: string | null) => {
    if (status === "Active") return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200";
    if (status === "Maintenance") return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-200";
    return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200";
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <div className="flex items-center justify-center p-12 bg-white dark:bg-slate-900 rounded-3xl mb-8 border-4 border-slate-200 dark:border-slate-800 shadow-xl relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 opacity-50" />
              {cloudLogoUrl ? (
                <Image
                  src={cloudLogoUrl}
                  alt={cloudProvider}
                  width={256}
                  height={256}
                  className="object-contain relative z-10 transition-transform duration-500 group-hover:scale-110"
                  unoptimized
                />
              ) : (
                <TypeIcon className="h-40 w-40 text-muted-foreground/20 relative z-10" strokeWidth={1} />
              )}
            </div>

            {/* Prominent Technology Display */}
            {technologies.length > 0 && (
              <div className="flex items-center gap-6 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6 rounded-[2.5rem] border-2 border-primary/20 mb-8 shadow-md">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-xl border-2 border-primary/10 transition-transform hover:rotate-3">
                  <TechLogo techName={technologies[0]} techMap={techMap} size={80} />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    <span className="text-[11px] font-black uppercase tracking-[0.3em] text-primary/70">Tecnologia Principale</span>
                  </div>
                  <h3 className="text-3xl font-black text-primary tracking-tighter leading-none">
                    {technologies[0]}
                  </h3>
                  <div className="flex gap-2 mt-2">
                    <Badge className="bg-primary text-primary-foreground font-bold text-[10px] px-3 py-0.5 rounded-full shadow-sm">
                      CORE TECHNOLOGY
                    </Badge>
                    <Badge variant="outline" className="text-[10px] font-bold uppercase border-primary/20 text-primary/70">
                      Infrastruttura
                    </Badge>
                  </div>
                </div>
              </div>
            )}


            <SheetTitle className="flex items-center gap-3 text-2xl font-black">
              {farm.name}
            </SheetTitle>
          <SheetDescription className="text-sm font-medium">
            {farm.description || "Dettagli infrastruttura e parco macchine"}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Farm Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informazioni Farm</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {farm.Type && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Type</p>
                    <Badge variant="outline">{farm.Type}</Badge>
                  </div>
                )}
                {farm.location && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Location</p>
                    <Badge variant="secondary">{farm.location}</Badge>
                  </div>
                )}
                {farm.Hosting && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground mb-1">Hosting</p>
                    <Badge>{farm.Hosting}</Badge>
                  </div>
                )}
              </div>

                  {/* Technologies Information */}
                  {technologies.length > 1 && (
                    <div className="border-t pt-3">
                      <p className="text-xs text-muted-foreground mb-2 font-medium">Altre Tecnologie</p>
                      <div className="flex flex-wrap gap-2">
                        {technologies.slice(1).map((tech, idx) => (
                          <TechLogo key={idx} techName={tech} techMap={techMap} size={40} />
                        ))}
                      </div>
                    </div>
                  )}
            </CardContent>
          </Card>

          {/* Machines List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Macchine ({machines.length})</span>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : machines.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Nessuna macchina in questa farm
                </p>
              ) : (
                <div className="space-y-3">
                  {machines.map((machine) => (
                    <Card key={machine.id} className="border-2">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <h4 className="font-semibold text-sm mb-1">{machine.name}</h4>
                            {machine.hostname && (
                              <p className="text-xs text-muted-foreground font-mono">{machine.hostname}</p>
                            )}
                          </div>
                          {machine.status && (
                            <Badge className={`${getStatusColor(machine.status)} gap-1.5`}>
                              {getStatusIcon(machine.status)}
                              {machine.status}
                            </Badge>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          {machine.os && (
                            <div>
                              <span className="text-muted-foreground">OS:</span>
                              <p className="font-medium mt-0.5">{machine.os}</p>
                            </div>
                          )}
                          {machine.cpu && (
                            <div>
                              <span className="text-muted-foreground">CPU:</span>
                              <p className="font-medium mt-0.5">{machine.cpu}</p>
                            </div>
                          )}
                          {machine.ramGb && (
                            <div>
                              <span className="text-muted-foreground">RAM:</span>
                              <p className="font-medium mt-0.5">{machine.ramGb} GB</p>
                            </div>
                          )}
                          {machine.storageGb && (
                            <div>
                              <span className="text-muted-foreground">Storage:</span>
                              <p className="font-medium mt-0.5">{machine.storageGb} GB</p>
                            </div>
                          )}
                          {machine.ipAddress && (
                            <div className="col-span-2">
                              <span className="text-muted-foreground">IP Address:</span>
                              <p className="font-medium font-mono mt-0.5">{machine.ipAddress}</p>
                            </div>
                          )}
                          {machine.provider && (
                            <div>
                              <span className="text-muted-foreground">Provider:</span>
                              <p className="font-medium mt-0.5">{machine.provider}</p>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Component to render a single technology logo
const TechLogo = ({ techName, techMap, size }: { techName: string; techMap: Record<string, string>; size: number }) => {
  const iconName = techMap[techName] || null;
  const { logoUrl, isLoading, error } = useBrandLogo(iconName);

  if (isLoading) {
    return <div className="animate-pulse bg-muted-foreground/20 rounded" style={{ width: size, height: size }} />;
  }

  if (logoUrl && !error) {
    return (
      <div className="relative bg-white dark:bg-gray-800 rounded p-2 shadow-sm" style={{ width: size, height: size }}>
        <Image
          src={logoUrl}
          alt={techName}
          width={size - 16}
          height={size - 16}
          className="object-contain"
          title={techName}
          unoptimized
        />
      </div>
    );
  }

  return (
    <div 
      className="flex items-center justify-center bg-muted rounded text-[10px] font-bold text-muted-foreground p-1" 
      style={{ width: size, height: size }}
      title={techName}
    >
      {techName.substring(0, 4)}
    </div>
  );
};
