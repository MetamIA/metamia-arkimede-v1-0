import { Technology } from "@/types/enterprise";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Package } from "lucide-react";
import Image from "next/image";
import { useBrandLogo } from "@/hooks/use-brand-logo";

interface TechnologyCardProps {
  technology: Technology;
  onClick: () => void;
  style?: React.CSSProperties;
}

export const TechnologyCard = ({ technology, onClick, style }: TechnologyCardProps) => {
  const { logoUrl, isLoading, error } = useBrandLogo(technology.iconName);

  return (
    <Card
      className="bg-card backdrop-blur-none w-[240px] cursor-pointer transition-all hover:shadow-xl hover:scale-105 border-[var(--ink-line)]"
      onClick={onClick}
      style={style}
    >
      <CardContent className="p-6 flex flex-col items-center text-center">
        {/* Extra Large Logo - 128x128 */}
        <div className="flex h-32 w-32 items-center justify-center rounded-lg bg-[var(--ink-panel)] border border-[var(--ink-line)] mb-4">
          {isLoading ? (
            <div className="h-24 w-24 animate-pulse bg-[var(--ink-line)] rounded" />
          ) : logoUrl && !error ? (
            <Image
              src={logoUrl}
              alt={technology.name}
              width={96}
              height={96}
              className="object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
                const fallback = (e.target as HTMLImageElement).parentElement?.querySelector('.fallback-icon');
                if (fallback) {
                  fallback.classList.remove("hidden");
                }
              }}
            />
          ) : null}
          <Package className={`fallback-icon h-24 w-24 text-[var(--mist-dim)] ${logoUrl && !error && !isLoading ? "hidden" : ""}`} />
        </div>

        {/* Technology Name */}
        <h3 className="font-bold text-sm line-clamp-2 mb-2 min-h-[2.5rem]" style={{ color: "var(--white)" }}>
          {technology.name}
        </h3>

        {/* Vendor */}
        {technology.vendor && (
          <p className="text-xs mb-2 truncate w-full" style={{ color: "var(--mist)" }}>
            {technology.vendor}
          </p>
        )}

        {/* Version and Category Badges */}
        <div className="flex flex-wrap gap-1 justify-center">
          {technology.category && (
            <Badge variant="secondary" className="text-xs">
              {technology.category}
            </Badge>
          )}
          {technology.version && (
            <Badge variant="outline" className="text-xs">
              v{technology.version}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
};