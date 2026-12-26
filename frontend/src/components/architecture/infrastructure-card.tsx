import { Infrastructure } from "@/types/enterprise";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Server, HardDrive, Network, Box, Container } from "lucide-react";

interface InfrastructureCardProps {
  infrastructure: Infrastructure;
  onClick: () => void;
  style?: React.CSSProperties;
}

export const InfrastructureCard = ({ infrastructure, onClick, style }: InfrastructureCardProps) => {
  const getTypeIcon = () => {
    if (infrastructure.Type === "Server") return <Server className="h-4 w-4" />;
    if (infrastructure.Type === "Storage") return <HardDrive className="h-4 w-4" />;
    if (infrastructure.Type === "Network") return <Network className="h-4 w-4" />;
    if (infrastructure.Type === "Container") return <Container className="h-4 w-4" />;
    return <Box className="h-4 w-4" />;
  };

  const getStatusColor = () => {
    if (infrastructure.status === "Active") return "default";
    if (infrastructure.status === "Maintenance") return "secondary";
    return "destructive";
  };

  const getLocationColor = () => {
    if (infrastructure.location?.includes("OnPrem")) return "default";
    if (infrastructure.location?.includes("AWS")) return "secondary";
    if (infrastructure.location?.includes("Azure")) return "outline";
    if (infrastructure.location?.includes("GCP")) return "outline";
    return "secondary";
  };

  return (
    <Card
      className="bg-card backdrop-blur-none w-[300px] cursor-pointer transition-all hover:shadow-lg hover:scale-105 border-[var(--ink-line)]"
      onClick={onClick}
      style={style}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-sm font-semibold line-clamp-1" style={{ color: "var(--white)" }}>
            {infrastructure.name}
          </CardTitle>
          <span style={{ color: "var(--violet-bright)" }}>{getTypeIcon()}</span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {infrastructure.Type && (
              <Badge variant="outline" className="text-xs">
                {infrastructure.Type}
              </Badge>
            )}
            {infrastructure.location && (
              <Badge variant={getLocationColor()} className="text-xs">
                {infrastructure.location}
              </Badge>
            )}
            {infrastructure.status && (
              <Badge variant={getStatusColor()} className="text-xs">
                {infrastructure.status}
              </Badge>
            )}
          </div>
          {infrastructure.specifications && (
            <p className="text-xs line-clamp-2" style={{ color: "var(--mist)" }}>
              {infrastructure.specifications}
            </p>
          )}
          {infrastructure.applications && (
            <p className="text-xs" style={{ color: "var(--mist)" }}>
              Apps: {infrastructure.applications.split(";").length}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};