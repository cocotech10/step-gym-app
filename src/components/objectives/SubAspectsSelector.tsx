import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { SUB_ASPECT_CATEGORIES, getCategoryForSubAspect } from "@/data/subAspects";

interface SubAspectsSelectorProps {
  selectedSubAspects: string[];
  onSelectionChange: (subAspects: string[]) => void;
}

export const SubAspectsSelector = ({
  selectedSubAspects,
  onSelectionChange,
}: SubAspectsSelectorProps) => {
  const handleToggle = (subAspectKey: string) => {
    if (selectedSubAspects.includes(subAspectKey)) {
      onSelectionChange(selectedSubAspects.filter((key) => key !== subAspectKey));
    } else {
      onSelectionChange([...selectedSubAspects, subAspectKey]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-base font-medium">Sub-Aspects</Label>
        {selectedSubAspects.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {selectedSubAspects.length} selected
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SUB_ASPECT_CATEGORIES.map((category) => (
          <div key={category.key} className="space-y-2">
            <h4 className="text-sm font-semibold text-muted-foreground">
              {category.label}
            </h4>
            <div className="space-y-2 pl-1">
              {category.subAspects.map((subAspect) => (
                <div key={subAspect.key} className="flex items-center space-x-2">
                  <Checkbox
                    id={subAspect.key}
                    checked={selectedSubAspects.includes(subAspect.key)}
                    onCheckedChange={() => handleToggle(subAspect.key)}
                  />
                  <Label
                    htmlFor={subAspect.key}
                    className="text-sm font-normal cursor-pointer"
                  >
                    {subAspect.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
