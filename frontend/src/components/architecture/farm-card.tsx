import { Farm } from "@/types/enterprise";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Server, HardDrive, Container, Cloud } from "lucide-react";
import Image from "next/image";

interface FarmCardProps {
  farm: Farm;
  onClick: () => void;
  style?: React.CSSProperties;
  machineCount?: number;
}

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

  export const FarmCard = ({ farm, onClick, style, machineCount }: FarmCardProps) => {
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

  // Get icon based on farm Type
  const getTypeIcon = () => {
    const typeStr = (farm.Type || "").toLowerCase();
    if (typeStr.includes("physical")) return Server;
    if (typeStr.includes("virtual") || typeStr.includes("vm")) return HardDrive;
    if (typeStr.includes("container") || typeStr.includes("k8s") || typeStr.includes("kubernetes") || typeStr.includes("aks") || typeStr.includes("eks") || typeStr.includes("gke")) return Container;
    return Cloud;
  };

  const TypeIcon = getTypeIcon();

    // Get colors based on location and Hosting
    const getLocationColors = () => {
      const location = farm.location?.toLowerCase() || "";
      const Hosting = farm.Hosting?.toLowerCase() || "";
      const provider = farm.provider?.toLowerCase() || "";
      const Type = farm.Type?.toLowerCase() || "";
      
      const isOnPrem = location.includes("onprem") || location.includes("on-prem") || location.includes("local") || provider.includes("dell") || provider.includes("hp") || provider.includes("cisco") || provider.includes("hpe") || provider.includes("nutanix");
      const isPhysicalVirtual = Type.includes("physical") || Type.includes("virtual") || Type.includes("vm") || Type.includes("bare metal") || Type.includes("+");
      
      // OnPrem or Physical/Virtual — dark slate
      if (isOnPrem || isPhysicalVirtual) {
        return {
          bg: "bg-slate-900 shadow-sm",
          border: "border-slate-700",
          iconBg: "bg-slate-800",
          iconColor: "text-slate-400",
          label: "On-Premise",
          labelColor: "bg-slate-500 text-white"
        };
      }

          // Cloud colors — dark sky
          const cloudColors = {
            bg: "bg-sky-900/50",
            border: "border-sky-700",
            iconBg: "bg-sky-950",
            iconColor: "text-sky-400",
          };

    // AWS
    if (location.includes("aws")) {
      return {
        ...cloudColors,
        label: Hosting.includes("private") ? "AWS Private" : "AWS Public",
        labelColor: "bg-sky-500 text-white"
      };
    }

    // Azure
    if (location.includes("azure")) {
      return {
        ...cloudColors,
        label: Hosting.includes("private") ? "Azure Private" : "Azure Public",
        labelColor: "bg-sky-500 text-white"
      };
    }

    // Google Cloud
    if (location.includes("google") || location.includes("gcp")) {
      return {
        ...cloudColors,
        label: Hosting.includes("private") ? "GCP Private" : "GCP Public",
        labelColor: "bg-sky-500 text-white"
      };
    }

    // Hybrid
    if (Hosting.includes("hybrid")) {
      return {
        ...cloudColors,
        label: "Hybrid Cloud",
        labelColor: "bg-sky-500 text-white"
      };
    }

    // Default Cloud
    return {
      ...cloudColors,
      label: "Cloud",
      labelColor: "bg-sky-500 text-white"
    };
  };

  const colors = getLocationColors();

  return (
    <Card
      className={`bg-card backdrop-blur-none w-[280px] cursor-pointer transition-all hover:shadow-2xl hover:scale-105 border-4 ${colors.border} ${colors.bg}`}
      onClick={onClick}
      style={style}
    >
      <CardContent className="p-6">
        {/* Cloud Provider Logo */}
        <div className="flex items-center justify-center mb-4">
          <div className={`${colors.iconBg} rounded-2xl p-4 shadow-lg relative`}>
            {cloudLogoUrl && !cloudLogoUrl.startsWith("/") ? (
              <Image
                src={cloudLogoUrl}
                alt={cloudProvider}
                width={64}
                height={64}
                className="object-contain"
                unoptimized
              />
            ) : (
              <TypeIcon className={`h-16 w-16 ${colors.iconColor}`} strokeWidth={2} />
            )}
          </div>
        </div>

        {/* Farm Name */}
        <h3 className="font-bold text-base text-center mb-2 line-clamp-2 min-h-[3rem]" style={{ color: "var(--white)" }}>
          {farm.name}
        </h3>

        {/* Main Technology */}
        {farm.technologies && (
          <p className="text-xs text-center mb-3 line-clamp-1 font-medium" style={{ color: "var(--mist)" }}>
            {farm.technologies.split(';')[0] || farm.technologies}
          </p>
        )}

        {/* Location Badge */}
        <div className="flex justify-center mb-3">
          <Badge className={`${colors.labelColor} font-semibold px-3 py-1`}>
            {colors.label}
          </Badge>
        </div>

        {/* Type and Machine Count inline */}
        <div className="flex justify-center gap-2 flex-wrap">
          {farm.Type && (
            <Badge variant="outline" className="text-xs">
              <TypeIcon className="h-3 w-3 mr-1" />
              {farm.Type}
            </Badge>
          )}
          {machineCount !== undefined && machineCount > 0 && (
            <Badge variant="secondary" className="text-xs gap-1">
              <Server className="h-3 w-3" />
              {machineCount}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
