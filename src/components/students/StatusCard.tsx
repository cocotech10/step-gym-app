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
        "bg-card rounded-lg p-4 shadow-sm cursor-pointer transition-all hover:shadow-md",
        statusStyles[status],
        isSelected && "ring-2 ring-primary"
      )}
      onClick={onClick}
    >
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold">{count}</span>
        <span className="text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}
