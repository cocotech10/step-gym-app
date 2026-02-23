import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useFMSData } from "@/hooks/useFMSData";

interface SubAspectsSelectorProps {
  selectedSubAspects: string[];
  onSelectionChange: (subAspects: string[]) => void;
}

export const SubAspectsSelector = ({
  selectedSubAspects,
  onSelectionChange,
}: SubAspectsSelectorProps) => {
  const { categories, loading } = useFMSData();

  const handleToggle = (subAspectKey: string) => {
    if (selectedSubAspects.includes(subAspectKey)) {
      onSelectionChange(selectedSubAspects.filter((key) => key !== subAspectKey));
    } else {
      onSelectionChange([...selectedSubAspects, subAspectKey]);
    }
  };

  const getSelectedCountForCategory = (categoryKey: string) => {
    const category = categories.find((c) => c.key === categoryKey);
    if (!category) return 0;
    return category.subAspects.filter((sa) =>
      selectedSubAspects.includes(sa.key)
    ).length;
  };

  const getSubAspectLabel = (key: string): string => {
    for (const cat of categories) {
      const sub = cat.subAspects.find((s) => s.key === key);
      if (sub) return sub.label;
    }
    return key;
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground py-4">Loading sub-aspects...</div>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-base font-medium">Sub-Aspects</Label>
        {selectedSubAspects.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {selectedSubAspects.slice(0, 3).map((key) => (
              <Badge key={key} variant="secondary" className="text-xs">
                {getSubAspectLabel(key)}
              </Badge>
            ))}
            {selectedSubAspects.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{selectedSubAspects.length - 3} more
              </Badge>
            )}
          </div>
        )}
      </div>

      <Accordion type="multiple" className="w-full">
        {categories.map((category) => {
          const selectedCount = getSelectedCountForCategory(category.key);
          return (
            <AccordionItem key={category.key} value={category.key}>
              <AccordionTrigger className="hover:no-underline py-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{category.label}</span>
                  {selectedCount > 0 && (
                    <Badge variant="default" className="text-xs px-2 py-0">
                      {selectedCount}
                    </Badge>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-2 pl-1 pb-2">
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
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
};
