import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DashboardSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading environmental data"
      className="space-y-6 animate-pulse"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-2xl border border-[#DCE4DC] bg-white p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded bg-[#E4ECE4]" />
            <div className="h-7 w-20 rounded bg-[#D8E5D9]" />
            <div className="h-2.5 w-32 rounded bg-[#EDF2ED]" />
          </div>
        ))}
      </div>

      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-64 rounded-2xl border border-[#DCE4DC] bg-white p-6 space-y-4"
        >
          <div className="h-4 w-48 rounded bg-[#E4ECE4]" />
          <div className="h-44 w-full rounded-xl bg-[#F1F6F1]" />
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <Card className={cn("border-dashed border-[#CBD7CD]", className)}>
      <CardContent className="py-12 px-6 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF5EF] text-[#238B57]">
          <Inbox className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="text-base font-semibold text-[#17251D]">{title}</h3>
        <p className="text-sm text-[#53635A] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
        {actionLabel && onAction && (
          <div className="pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ErrorStateProps {
  title?: string;
  description: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "Unable to load environmental data",
  description,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <Card className={cn("border-[#E45B5B]/40 bg-[#FDF0F0]/50", className)}>
      <CardContent className="py-10 px-6 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E45B5B]/15 text-[#9B1C1C]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h3 className="text-base font-semibold text-[#9B1C1C]">{title}</h3>
        <p className="text-sm text-[#53635A] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
        {onRetry && (
          <div className="pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry Request
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
