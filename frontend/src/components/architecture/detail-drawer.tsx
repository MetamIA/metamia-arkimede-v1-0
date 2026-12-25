"use client";

import { fetchApi } from "@/lib/rete";
import { Application, Technology, Infrastructure, ViewType } from "@/types/enterprise";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Building2, 
  User, 
  MapPin, 
  Activity, 
  Package, 
  Cloud, 
  Target, 
  FileCode, 
  Layers, 
  Server,
  CircuitBoard,
  Workflow
} from "lucide-react";
import Image from "next/image";
import { useBrandLogo } from "@/hooks/use-brand-logo";
import { useState, useEffect } from "react";

interface DetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Application | Technology | Infrastructure | null;
  viewType: ViewType;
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

// Component to render a single logo
const LogoImage = ({ iconName, name, size = 64 }: { iconName: string | null; name: string; size?: number }) => {
  const { logoUrl, isLoading, error } = useBrandLogo(iconName);

  if (isLoading) {
    return <div className="animate-pulse bg-muted-foreground/20 rounded" style={{ width: size, height: size }} />;
  }

  if (logoUrl && !error) {
    return (
      <div className="relative bg-white dark:bg-gray-800 rounded p-2 shadow-sm" style={{ width: size, height: size }}>
        <Image
          src={logoUrl}
          alt={name}
          width={size - 16}
          height={size - 16}
          className="object-contain"
          title={name}
        />
      </div>
    );
  }

  return null;
};

// Component to get iconName for Application from primaryTechnologies
const ApplicationLogo = ({ application, size = 64 }: { application: Application; size?: number }) => {
  const [iconName, setIconName] = useState<string | null>(null);
  
  useEffect(() => {
    const loadIconName = async () => {
      await fetchTechMapping();
      if (techNameToIconCache && application.primaryTechnologies) {
        const primaryTechs = application.primaryTechnologies.split(';').filter(Boolean);
        if (primaryTechs.length > 0) {
          const firstTech = primaryTechs[0].trim();
          const mappedIconName = techNameToIconCache[firstTech] || null;
          setIconName(mappedIconName);
        }
      }
    };
    loadIconName();
  }, [application.primaryTechnologies]);

  if (iconName) {
    return <LogoImage iconName={iconName} name={application.name} size={size} />;
  }

  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border-2 border-primary/20">
      <Package className="h-8 w-8 text-primary" />
    </div>
  );
};

export const DetailDrawer = ({ open, onOpenChange, item, viewType }: DetailDrawerProps) => {
  if (!item) return null;

  const renderApplicationDetails = (app: Application) => (
    <>
      <SheetHeader className="space-y-4 pb-6">
        <div className="flex items-start gap-4">
          {/* Logo or Icon */}
          <ApplicationLogo application={app} size={64} />
          <div className="flex-1">
            <SheetTitle className="text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text mb-2">
              {app.name}
            </SheetTitle>
            {app.alias && (
              <Badge variant="secondary" className="text-sm font-mono">
                {app.alias}
              </Badge>
            )}
          </div>
        </div>
        {app.description && (
          <SheetDescription className="text-base leading-relaxed">
            {app.description}
          </SheetDescription>
        )}
      </SheetHeader>

      <div className="space-y-6 py-6">
        {/* Informazioni Generali */}
        <Card className="border-2 shadow-md bg-gradient-to-br from-card to-muted/20">
          <CardContent className="pt-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
              <Building2 className="h-5 w-5 text-primary" />
              Informazioni Generali
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <User className="h-3 w-3" />
                  <span>Owner</span>
                </div>
                <p className="text-sm font-semibold">{app.applicationOwner || "N/A"}</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  <span>Area</span>
                </div>
                <p className="text-sm font-semibold">{app.area || "N/A"}</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Activity className="h-3 w-3" />
                  <span>Status</span>
                </div>
                <Badge variant={app.status === "Production" ? "default" : "secondary"} className="text-xs">
                  {app.status || "N/A"}
                </Badge>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Target className="h-3 w-3" />
                  <span>Target</span>
                </div>
                <Badge variant={app.target === "Target" ? "default" : "outline"} className="text-xs">
                  {app.target || "N/A"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Separator className="my-6" />

        {/* Architettura Applicativa */}
        <Card className="border-2 shadow-md bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/30 dark:to-blue-900/20">
          <CardContent className="pt-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
              <FileCode className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Architettura Applicativa
            </h3>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2 font-semibold uppercase tracking-wide">Tecnologie</p>
                <div className="flex flex-wrap gap-2">
                  {app.technologies?.split(";").filter(Boolean).map((tech, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs font-medium bg-background/60 backdrop-blur-sm">
                      {tech.trim()}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Tipo</p>
                  <Badge className="bg-blue-600 text-white dark:bg-blue-500">{app.cotsCustom || "N/A"}</Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Licenza</p>
                  <p className="text-sm font-semibold">{app.licensingModel || "N/A"}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Separator className="my-6" />

        {/* Architettura Infrastrutturale */}
        <Card className="border-2 shadow-md bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/30 dark:to-green-900/20">
          <CardContent className="pt-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
              <Cloud className="h-5 w-5 text-green-600 dark:text-green-400" />
              Architettura Infrastrutturale
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2">Cloud/Deployment</p>
                <Badge variant="secondary" className="bg-green-600 text-white dark:bg-green-500">
                  {app.cloud || "N/A"}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2">Target Infra</p>
                <Badge variant="outline" className="border-green-600 dark:border-green-400">
                  {app.target || "N/A"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Separator className="my-6" />

        {/* Processi Aziendali */}
        <Card className="border-2 shadow-md bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/30 dark:to-purple-900/20">
          <CardContent className="pt-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
              <Workflow className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              Processi Aziendali
            </h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-background/60 backdrop-blur-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600 text-white text-xs font-bold">
                  L1
                </div>
                <p className="text-sm font-semibold">{app.processL1 || "N/A"}</p>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-background/60 backdrop-blur-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500 text-white text-xs font-bold">
                  L2
                </div>
                <p className="text-sm font-semibold">{app.processL2 || "N/A"}</p>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-background/60 backdrop-blur-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-400 text-white text-xs font-bold">
                  L3
                </div>
                <p className="text-sm font-semibold">{app.processL3 || "N/A"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {app.notes && (
          <>
            <Separator className="my-6" />
            <Card className="border-2 shadow-md bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/30 dark:to-amber-900/20">
              <CardContent className="pt-6">
                <h3 className="text-lg font-bold mb-3">📝 Note</h3>
                <p className="text-sm leading-relaxed">{app.notes}</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </>
  );

  const renderTechnologyDetails = (tech: Technology) => (
    <>
      <SheetHeader className="space-y-4 pb-6">
        <div className="flex items-start gap-4">
          {/* Logo or Icon */}
          {tech.iconName ? (
            <LogoImage iconName={tech.iconName} name={tech.name} size={64} />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border-2 border-blue-500/20">
              <CircuitBoard className="h-8 w-8 text-blue-600 dark:text-blue-400" />
            </div>
          )}
          <div className="flex-1">
            <SheetTitle className="text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              {tech.name}
            </SheetTitle>
          </div>
        </div>
      </SheetHeader>

      <div className="space-y-6 py-6">
        <Card className="border-2 shadow-md bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/30 dark:to-blue-900/20">
          <CardContent className="pt-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
              <Layers className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Dettagli Tecnologia
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-semibold">Categoria</p>
                <Badge variant="secondary" className="bg-blue-600 text-white dark:bg-blue-500">
                  {tech.category || "N/A"}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-semibold">Vendor</p>
                <p className="text-sm font-semibold">{tech.vendor || "N/A"}</p>
              </div>
              {tech.version && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-semibold">Versione</p>
                  <Badge variant="outline" className="text-sm font-mono">v{tech.version}</Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );

  const renderInfrastructureDetails = (infra: Infrastructure) => (
    <>
      <SheetHeader className="space-y-4 pb-6">
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-green-500/20 to-green-500/5 border-2 border-green-500/20">
            <Server className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
          <div className="flex-1">
            <SheetTitle className="text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
              {infra.name}
            </SheetTitle>
          </div>
        </div>
      </SheetHeader>

      <div className="space-y-6 py-6">
        <Card className="border-2 shadow-md bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/30 dark:to-green-900/20">
          <CardContent className="pt-6 space-y-4">
            <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
              <Server className="h-5 w-5 text-green-600 dark:text-green-400" />
              Informazioni Infrastruttura
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-semibold">Tipo</p>
                <Badge variant="outline" className="border-green-600 dark:border-green-400">
                  {infra.Type || "N/A"}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-semibold">Location</p>
                <Badge className="bg-green-600 text-white dark:bg-green-500">
                  {infra.location || "N/A"}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2 uppercase tracking-wide font-semibold">Status</p>
                <Badge variant={infra.status === "Active" ? "default" : "secondary"}>
                  {infra.status || "N/A"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {infra.specifications && (
          <>
            <Separator />
            <Card className="border-2 shadow-md bg-gradient-to-br from-card to-muted/20">
              <CardContent className="pt-6">
                <h3 className="text-lg font-bold mb-3">📊 Specifiche</h3>
                <p className="text-sm leading-relaxed">{infra.specifications}</p>
              </CardContent>
            </Card>
          </>
        )}

        {infra.applications && (
          <>
            <Separator />
            <Card className="border-2 shadow-md bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/30 dark:to-purple-900/20">
              <CardContent className="pt-6">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Package className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                  Applicazioni Ospitate
                </h3>
                <div className="flex flex-wrap gap-2">
                  {infra.applications.split(";").filter(Boolean).map((app, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs font-medium bg-background/60 backdrop-blur-sm">
                      {app.trim()}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {infra.notes && (
          <>
            <Separator />
            <Card className="border-2 shadow-md bg-gradient-to-br from-amber-50 to-amber-100/50 dark:from-amber-950/30 dark:to-amber-900/20">
              <CardContent className="pt-6">
                <h3 className="text-lg font-bold mb-3">📝 Note</h3>
                <p className="text-sm leading-relaxed">{infra.notes}</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[600px] overflow-y-auto bg-gradient-to-br from-background via-background to-muted/20">
        {viewType === "applications" && renderApplicationDetails(item as Application)}
        {viewType === "technologies" && renderTechnologyDetails(item as Technology)}
        {viewType === "infrastructure" && renderInfrastructureDetails(item as Infrastructure)}
      </SheetContent>
    </Sheet>
  );
};