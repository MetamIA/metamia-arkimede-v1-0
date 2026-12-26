import { fetchApi } from "@/lib/rete";
import { Application } from "@/types/enterprise";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Package } from "lucide-react";
import Image from "next/image";
import { useBrandLogo } from "@/hooks/use-brand-logo";
import { useState, useEffect } from "react";

interface ApplicationCardProps {
  application: Application;
  onClick: () => void;
  style?: React.CSSProperties;
  filterMode?: "none" | "cloud" | "target";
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

export const ApplicationCard = ({ application, onClick, style, filterMode = "none" }: ApplicationCardProps) => {
  const [techMap, setTechMap] = useState<Record<string, string>>({});
  
  useEffect(() => {
    fetchTechMapping().then(() => {
      if (techNameToIconCache) {
        setTechMap(techNameToIconCache);
      }
    });
  }, []);

  // Parse primary technologies
  const primaryTechs = application.primaryTechnologies?.split(';').filter(Boolean) || [];
  
  const getStatusColor = () => {
    if (application.status === "Production") return "default";
    if (application.status === "Development") return "secondary";
    if (application.status === "Testing") return "outline";
    return "destructive";
  };

  // Get filter-based colors — dark theme only
  const getFilterStyles = () => {
    if (filterMode === "cloud") {
      const cloudValue = application.cloud?.toLowerCase() || "";

      if (cloudValue.includes("saas") || cloudValue.includes("cloud-saas")) {
        return {
          borderColor: "border-blue-400",
          bgColor: "bg-blue-950/30",
          shadow: "shadow-blue-900/50"
        };
      }

      if (cloudValue.includes("iaas") || cloudValue.includes("paas") ||
          cloudValue.includes("cloud-iaas") || cloudValue.includes("cloud-paas")) {
        return {
          borderColor: "border-purple-400",
          bgColor: "bg-purple-950/30",
          shadow: "shadow-purple-900/50"
        };
      }

      if (cloudValue.includes("onprem") || cloudValue.includes("on-prem") ||
          cloudValue.includes("on_prem") || cloudValue.includes("on premise")) {
        return {
          borderColor: "border-green-500",
          bgColor: "bg-green-950/30",
          shadow: "shadow-green-900/50"
        };
      }

      // Default when cloud value doesn't match
      return {
        borderColor: "border-gray-600",
        bgColor: "bg-gray-900/30",
        shadow: "shadow-gray-800/50"
      };
    }

    if (filterMode === "target") {
      const targetValue = application.target?.toLowerCase() || "";

      if (targetValue.includes("target") && !targetValue.includes("no")) {
        return {
          borderColor: "border-orange-400",
          bgColor: "bg-orange-950/30",
          shadow: "shadow-orange-900/50"
        };
      }

      if (targetValue.includes("no") || targetValue.includes("no_target") || targetValue.includes("no-target")) {
        return {
          borderColor: "border-gray-400",
          bgColor: "bg-gray-800/50",
          shadow: "shadow-gray-700/50"
        };
      }

      // Default when target value doesn't match
      return {
        borderColor: "border-gray-600",
        bgColor: "bg-gray-900/30",
        shadow: "shadow-gray-800/50"
      };
    }

    // No filter mode
    return {
      borderColor: "border-border",
      bgColor: "",
      shadow: ""
    };
  };

  const filterStyles = getFilterStyles();
  const cardClasses = `bg-card backdrop-blur-none w-[240px] cursor-pointer transition-all hover:shadow-xl hover:scale-105 border-4 ${filterStyles.borderColor} ${filterStyles.bgColor} ${filterStyles.shadow}`;

    return (
      <Card
        className={cardClasses}
        onClick={onClick}
        style={style}
      >
        <CardContent className="p-4 flex flex-col items-center text-center h-full justify-between">
          {/* Logo Container - Compact 64x64 or Grid */}
          <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-card border border-border/50 mb-2 p-1">
            {primaryTechs.length === 0 ? (
              <Package className="h-12 w-12 text-muted-foreground/50" />
            ) : primaryTechs.length === 1 ? (
              <TechLogo techName={primaryTechs[0]} techMap={techMap} size={56} />
            ) : (
              <div className="grid grid-cols-2 gap-1 w-full h-full">
                {primaryTechs.slice(0, 4).map((tech, idx) => (
                  <div key={idx} className="flex items-center justify-center">
                    <TechLogo techName={tech} techMap={techMap} size={24} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col justify-center w-full">
            {/* Application Name */}
            <h3 className="font-bold text-[13px] leading-tight line-clamp-2 mb-1">
              {application.name}
            </h3>

            {/* Primary Technologies list - compact */}
            <p className="text-[10px] text-primary/80 font-medium line-clamp-1 mb-1">
              {primaryTechs.join(', ')}
            </p>
          </div>

          {/* Status Badge - Fixed at bottom */}
          <div className="mt-auto pt-2">
            {application.status && (
              <Badge variant={getStatusColor()} className="text-[9px] px-2 py-0 h-4 uppercase tracking-tighter">
                {application.status}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    );

};

// Component to render a single technology logo
const TechLogo = ({ techName, techMap, size }: { techName: string; techMap: Record<string, string>; size: number }) => {
  // Convert tech name to iconName (domain) using the map
  const iconName = techMap[techName] || null;
  const { logoUrl, isLoading, error } = useBrandLogo(iconName);

  if (isLoading) {
    return <div className={`animate-pulse bg-muted-foreground/20 rounded`} style={{ width: size, height: size }} />;
  }

  if (logoUrl && !error) {
    return (
      <Image
        src={logoUrl}
        alt={techName}
        width={size}
        height={size}
        className="object-contain"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
          const fallback = (e.target as HTMLImageElement).parentElement?.querySelector('.fallback-icon');
          if (fallback) {
            fallback.classList.remove("hidden");
          }
        }}
      />
    );
  }

  return <Package className={`fallback-icon text-muted-foreground`} style={{ width: size, height: size }} />;
};