import { cn } from "@/lib/utils";

interface StatusCardProps {
  count: number;
  label: string;
  status: 'active' | 'inactive' | 'on_hold';
  isSelected?: boolean;
  onClick?: () => void;
}

const statusStyles = {
  active: "border-l-4 border-l-status-active",
  inactive: "border-l-4 border-l-status-inactive",
  on_hold: "border-l-4 border-l-status-on-hold",
};

export function StatusCard({ count, label, status, isSelected, onClick }: StatusCardProps) {
  return (
    <div 
      className={cn(
        "bg-card rounded-lg p-2 md:p-4 shadow-sm cursor-pointer transition-all hover:shadow-md",
        statusStyles[status],
        isSelected && "ring-2 ring-primary"
      )}
      onClick={onClick}
    >
      <div className="flex flex-col md:flex-row md:items-baseline md:gap-2">
        <span className="text-xl md:text-3xl font-bold">{count}</span>
        <span className="text-xs md:text-base text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}
