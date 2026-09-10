import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowLeft,
  Star,
  ChevronRight,
  PersonStanding,
  Footprints,
  Target,
  HeartHandshake,
  Layers,
  type LucideIcon,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

interface FMSCategory {
  id: string;
  key: string;
  label: string;
  sort_order: number;
}

interface StarThreshold {
  star: number;
  min: number | null;
  max: number | null;
}

interface FMSSubAspect {
  id: string;
  key: string;
  label: string;
  category_id: string;
  description: string | null;
  sort_order: number;
  auto_convert: boolean;
  score_unit: string | null;
  star_thresholds: StarThreshold[] | null;
}

type StarThresholdForm = { min: string; max: string };

type SubAspectFormState = {
  label: string;
  key: string;
  description: string;
  categoryId: string;
  autoConvert: boolean;
  scoreUnit: string;
  customUnit: string;
  thresholds: Record<number, StarThresholdForm>;
};

const UNIT_PRESETS = ["detik", "menit", "jam", "cm", "meter", "repetisi"] as const;
const CUSTOM_UNIT_VALUE = "__custom__";

const CATEGORY_THEMES: {
  icon: LucideIcon;
  accent: string;
  bar: string;
  soft: string;
  badge: string;
  iconBg: string;
  ring: string;
}[] = [
  {
    icon: PersonStanding,
    accent: "text-sky-600",
    bar: "bg-sky-500",
    soft: "from-sky-50 to-white border-sky-200/80",
    badge: "bg-sky-100 text-sky-700 border-sky-200",
    iconBg: "bg-sky-100 text-sky-600",
    ring: "hover:border-sky-300 hover:shadow-sky-100",
  },
  {
    icon: Footprints,
    accent: "text-emerald-600",
    bar: "bg-emerald-500",
    soft: "from-emerald-50 to-white border-emerald-200/80",
    badge: "bg-emerald-100 text-emerald-700 border-emerald-200",
    iconBg: "bg-emerald-100 text-emerald-600",
    ring: "hover:border-emerald-300 hover:shadow-emerald-100",
  },
  {
    icon: Target,
    accent: "text-orange-600",
    bar: "bg-orange-500",
    soft: "from-orange-50 to-white border-orange-200/80",
    badge: "bg-orange-100 text-orange-700 border-orange-200",
    iconBg: "bg-orange-100 text-orange-600",
    ring: "hover:border-orange-300 hover:shadow-orange-100",
  },
  {
    icon: HeartHandshake,
    accent: "text-violet-600",
    bar: "bg-violet-500",
    soft: "from-violet-50 to-white border-violet-200/80",
    badge: "bg-violet-100 text-violet-700 border-violet-200",
    iconBg: "bg-violet-100 text-violet-600",
    ring: "hover:border-violet-300 hover:shadow-violet-100",
  },
  {
    icon: Layers,
    accent: "text-rose-600",
    bar: "bg-rose-500",
    soft: "from-rose-50 to-white border-rose-200/80",
    badge: "bg-rose-100 text-rose-700 border-rose-200",
    iconBg: "bg-rose-100 text-rose-600",
    ring: "hover:border-rose-300 hover:shadow-rose-100",
  },
];

const ICON_BY_KEY: Record<string, LucideIcon> = {
  body_management: PersonStanding,
  locomotor_skills: Footprints,
  object_control: Target,
  social_emotional: HeartHandshake,
  "social_&_emotional": HeartHandshake,
};

function getCategoryTheme(key: string, index: number) {
  const theme = CATEGORY_THEMES[index % CATEGORY_THEMES.length];
  return {
    ...theme,
    icon: ICON_BY_KEY[key] ?? theme.icon,
  };
}

const emptyThresholds = (): Record<number, StarThresholdForm> => ({
  1: { min: "", max: "" },
  2: { min: "", max: "" },
  3: { min: "", max: "" },
  4: { min: "", max: "" },
  5: { min: "", max: "" },
});

const defaultSubAspectForm = (categoryId = ""): SubAspectFormState => ({
  label: "",
  key: "",
  description: "",
  categoryId,
  autoConvert: false,
  scoreUnit: "detik",
  customUnit: "",
  thresholds: emptyThresholds(),
});

function parseThresholds(raw: unknown): Record<number, StarThresholdForm> {
  const result = emptyThresholds();
  if (!Array.isArray(raw)) return result;

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const star = Number((item as StarThreshold).star);
    if (star < 1 || star > 5) continue;
    const min = (item as StarThreshold).min;
    const max = (item as StarThreshold).max;
    result[star] = {
      min: min === null || min === undefined ? "" : String(min),
      max: max === null || max === undefined ? "" : String(max),
    };
  }
  return result;
}

function resolveUnit(form: SubAspectFormState): string {
  if (form.scoreUnit === CUSTOM_UNIT_VALUE) return form.customUnit.trim();
  return form.scoreUnit;
}

function buildThresholdsPayload(form: SubAspectFormState): StarThreshold[] | null {
  if (!form.autoConvert) return null;

  const thresholds: StarThreshold[] = [];
  for (let star = 1; star <= 5; star++) {
    const row = form.thresholds[star];
    const minRaw = row.min.trim();
    const maxRaw = row.max.trim();

    if (!minRaw && !maxRaw) {
      thresholds.push({ star, min: null, max: null });
      continue;
    }

    const min = minRaw ? Number(minRaw) : null;
    const max = maxRaw ? Number(maxRaw) : null;

    if ((minRaw && Number.isNaN(min)) || (maxRaw && Number.isNaN(max))) {
      throw new Error(`Invalid score for star ${star}`);
    }

    // Single value: fill only one side → treat as exact match
    if (min !== null && max === null) {
      thresholds.push({ star, min, max: min });
    } else if (min === null && max !== null) {
      thresholds.push({ star, min: max, max });
    } else {
      if (min !== null && max !== null && min > max) {
        throw new Error(`Star ${star}: min cannot be greater than max`);
      }
      thresholds.push({ star, min, max });
    }
  }

  return thresholds;
}

const ManageFMS = () => {
  const navigate = useNavigate();
  const { categoryId } = useParams<{ categoryId?: string }>();

  const [categories, setCategories] = useState<FMSCategory[]>([]);
  const [subAspects, setSubAspects] = useState<FMSSubAspect[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingCategory, setEditingCategory] = useState<FMSCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState({ label: "", key: "" });
  const [showCategoryForm, setShowCategoryForm] = useState(false);

  const [editingSubAspect, setEditingSubAspect] = useState<FMSSubAspect | null>(null);
  const [subAspectForm, setSubAspectForm] = useState<SubAspectFormState>(defaultSubAspectForm());
  const [showSubAspectForm, setShowSubAspectForm] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{ type: "category" | "subaspect"; id: string; name: string } | null>(null);

  const selectedCategory = categoryId ? categories.find((c) => c.id === categoryId) ?? null : null;
  const categorySubs = categoryId ? subAspects.filter((s) => s.category_id === categoryId) : [];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const [catRes, subRes] = await Promise.all([
      supabase.from("fms_categories").select("*").order("sort_order"),
      supabase.from("fms_sub_aspects").select("*").order("sort_order"),
    ]);
    if (catRes.data) setCategories(catRes.data);
    if (subRes.data) {
      setSubAspects(
        subRes.data.map((row) => ({
          ...row,
          auto_convert: row.auto_convert ?? false,
          score_unit: row.score_unit ?? null,
          star_thresholds: Array.isArray(row.star_thresholds)
            ? (row.star_thresholds as unknown as StarThreshold[])
            : null,
        }))
      );
    }
    setLoading(false);
  };

  const generateKey = (label: string) =>
    label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

  const openCategoryForm = (cat?: FMSCategory) => {
    if (cat) {
      setEditingCategory(cat);
      setCategoryForm({ label: cat.label, key: cat.key });
    } else {
      setEditingCategory(null);
      setCategoryForm({ label: "", key: "" });
    }
    setShowCategoryForm(true);
    setShowSubAspectForm(false);
  };

  const saveCategory = async () => {
    const key = categoryForm.key || generateKey(categoryForm.label);
    if (!categoryForm.label.trim()) {
      toast.error("Label is required");
      return;
    }

    if (editingCategory) {
      const { error } = await supabase
        .from("fms_categories")
        .update({ label: categoryForm.label, key })
        .eq("id", editingCategory.id);
      if (error) {
        toast.error("Failed to update category");
        return;
      }
      toast.success("Category updated");
    } else {
      const maxOrder = categories.length > 0 ? Math.max(...categories.map((c) => c.sort_order)) + 1 : 0;
      const { error } = await supabase
        .from("fms_categories")
        .insert({ label: categoryForm.label, key, sort_order: maxOrder });
      if (error) {
        toast.error(error.message.includes("duplicate") ? "Key already exists" : "Failed to add category");
        return;
      }
      toast.success("Category added");
    }
    setShowCategoryForm(false);
    fetchData();
  };

  const deleteCategory = async (id: string) => {
    const { error } = await supabase.from("fms_categories").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete category");
    } else {
      toast.success("Category deleted");
      if (categoryId === id) navigate("/progress/fms");
      fetchData();
    }
    setDeleteTarget(null);
  };

  const openSubAspectForm = (catId: string, sub?: FMSSubAspect) => {
    if (sub) {
      const unit = sub.score_unit || "detik";
      const isPreset = (UNIT_PRESETS as readonly string[]).includes(unit);
      setEditingSubAspect(sub);
      setSubAspectForm({
        label: sub.label,
        key: sub.key,
        description: sub.description || "",
        categoryId: sub.category_id,
        autoConvert: sub.auto_convert ?? false,
        scoreUnit: isPreset ? unit : CUSTOM_UNIT_VALUE,
        customUnit: isPreset ? "" : unit,
        thresholds: parseThresholds(sub.star_thresholds),
      });
    } else {
      setEditingSubAspect(null);
      setSubAspectForm(defaultSubAspectForm(catId));
    }
    setShowSubAspectForm(true);
    setShowCategoryForm(false);
  };

  const closeSubAspectForm = () => {
    setShowSubAspectForm(false);
    setEditingSubAspect(null);
  };

  const updateThreshold = (star: number, field: "min" | "max", value: string) => {
    setSubAspectForm((prev) => ({
      ...prev,
      thresholds: {
        ...prev.thresholds,
        [star]: { ...prev.thresholds[star], [field]: value },
      },
    }));
  };

  const renderSubAspectForm = () => {
    const unitLabel = resolveUnit(subAspectForm) || "unit";

    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-xs">Label</Label>
            <Input
              value={subAspectForm.label}
              onChange={(e) => {
                setSubAspectForm({
                  ...subAspectForm,
                  label: e.target.value,
                  key: editingSubAspect ? subAspectForm.key : generateKey(e.target.value),
                });
              }}
              placeholder="e.g. Balance Static"
            />
          </div>
          <div>
            <Label className="text-xs">Key (auto-generated)</Label>
            <Input
              value={subAspectForm.key}
              onChange={(e) => setSubAspectForm({ ...subAspectForm, key: e.target.value })}
              placeholder="e.g. balance_static"
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Description (optional)</Label>
          <Textarea
            value={subAspectForm.description}
            onChange={(e) => setSubAspectForm({ ...subAspectForm, description: e.target.value })}
            placeholder="Brief description..."
            rows={2}
          />
        </div>

        <div className="rounded-lg border p-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">Auto convert to star rating</p>
            <Switch
              checked={subAspectForm.autoConvert}
              onCheckedChange={(checked) => setSubAspectForm({ ...subAspectForm, autoConvert: checked })}
            />
          </div>

          {subAspectForm.autoConvert && (
            <div className="space-y-3 pt-1 border-t">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Unit (shared for all stars)</Label>
                  <Select
                    value={subAspectForm.scoreUnit}
                    onValueChange={(value) => setSubAspectForm({ ...subAspectForm, scoreUnit: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      {UNIT_PRESETS.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {unit}
                        </SelectItem>
                      ))}
                      <SelectItem value={CUSTOM_UNIT_VALUE}>Custom...</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {subAspectForm.scoreUnit === CUSTOM_UNIT_VALUE && (
                  <div>
                    <Label className="text-xs">Custom unit</Label>
                    <Input
                      value={subAspectForm.customUnit}
                      onChange={(e) => setSubAspectForm({ ...subAspectForm, customUnit: e.target.value })}
                      placeholder="e.g. kali, poin"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Star conversion (single score or range)</Label>
                <p className="text-xs text-muted-foreground">
                  Fill one number for exact score, or both for a range (e.g. 10 – 15 {unitLabel}).
                </p>
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <div
                      key={star}
                      className="grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-2 rounded-md bg-muted/40 p-2"
                    >
                      <div className="flex items-center gap-1 w-10">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-sm font-medium">{star}</span>
                      </div>
                      <Input
                        type="number"
                        step="any"
                        value={subAspectForm.thresholds[star].min}
                        onChange={(e) => updateThreshold(star, "min", e.target.value)}
                        placeholder="From"
                        className="h-8"
                      />
                      <span className="text-xs text-muted-foreground">–</span>
                      <Input
                        type="number"
                        step="any"
                        value={subAspectForm.thresholds[star].max}
                        onChange={(e) => updateThreshold(star, "max", e.target.value)}
                        placeholder="To"
                        className="h-8"
                      />
                      <span className="text-xs text-muted-foreground w-14 truncate">{unitLabel}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={closeSubAspectForm}>
            Cancel
          </Button>
          <Button size="sm" onClick={saveSubAspect}>
            Save
          </Button>
        </div>
      </div>
    );
  };

  const saveSubAspect = async () => {
    const key = subAspectForm.key || generateKey(subAspectForm.label);
    if (!subAspectForm.label.trim()) {
      toast.error("Label is required");
      return;
    }

    let thresholds: StarThreshold[] | null = null;
    let scoreUnit: string | null = null;

    if (subAspectForm.autoConvert) {
      scoreUnit = resolveUnit(subAspectForm);
      if (!scoreUnit) {
        toast.error("Unit is required when auto convert is enabled");
        return;
      }

      try {
        thresholds = buildThresholdsPayload(subAspectForm);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Invalid star thresholds");
        return;
      }

      const hasAnyScore = thresholds?.some((t) => t.min !== null || t.max !== null);
      if (!hasAnyScore) {
        toast.error("Enter at least one star score/range");
        return;
      }
    }

    const payload = {
      label: subAspectForm.label,
      key,
      description: subAspectForm.description || null,
      auto_convert: subAspectForm.autoConvert,
      score_unit: scoreUnit,
      star_thresholds: (thresholds as Json | null) ?? null,
    };

    if (editingSubAspect) {
      const { error } = await supabase
        .from("fms_sub_aspects")
        .update(payload)
        .eq("id", editingSubAspect.id);
      if (error) {
        toast.error(error.message || "Failed to update sub-aspect");
        return;
      }
      toast.success("Sub-aspect updated");
    } else {
      const categorySubList = subAspects.filter((s) => s.category_id === subAspectForm.categoryId);
      const maxOrder = categorySubList.length > 0 ? Math.max(...categorySubList.map((s) => s.sort_order)) + 1 : 0;
      const { error } = await supabase.from("fms_sub_aspects").insert({
        ...payload,
        category_id: subAspectForm.categoryId,
        sort_order: maxOrder,
      });
      if (error) {
        toast.error(error.message.includes("duplicate") ? "Key already exists" : error.message || "Failed to add sub-aspect");
        return;
      }
      toast.success("Sub-aspect added");
    }
    setShowSubAspectForm(false);
    setEditingSubAspect(null);
    fetchData();
  };

  const deleteSubAspect = async (id: string) => {
    const { error } = await supabase.from("fms_sub_aspects").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete sub-aspect");
    } else {
      toast.success("Sub-aspect deleted");
      fetchData();
    }
    setDeleteTarget(null);
  };

  const pageShellClass = "flex w-full flex-col gap-4";

  const renderCategoryList = () => (
    <div className={pageShellClass}>
      <div className="flex shrink-0 items-center justify-between gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/progress")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <Button size="sm" onClick={() => openCategoryForm()} className="flex-shrink-0">
          <Plus className="h-4 w-4 mr-1" />
          Add Category
        </Button>
      </div>

      {loading ? (
        <div className="py-8 text-center text-muted-foreground">Loading...</div>
      ) : (
        <div className="space-y-4">
          {showCategoryForm && (
            <div className="border rounded-lg p-4 space-y-3 bg-background">
              <h4 className="font-medium text-sm">{editingCategory ? "Edit Category" : "New Category"}</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Label</Label>
                  <Input
                    value={categoryForm.label}
                    onChange={(e) => {
                      setCategoryForm({
                        label: e.target.value,
                        key: editingCategory ? categoryForm.key : generateKey(e.target.value),
                      });
                    }}
                    placeholder="e.g. Body Management"
                  />
                </div>
                <div>
                  <Label className="text-xs">Key (auto-generated)</Label>
                  <Input
                    value={categoryForm.key}
                    onChange={(e) => setCategoryForm({ ...categoryForm, key: e.target.value })}
                    placeholder="e.g. body_management"
                  />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setShowCategoryForm(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={saveCategory}>
                  Save
                </Button>
              </div>
            </div>
          )}

          {categories.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              No categories yet. Add one to get started.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {categories.map((cat, index) => {
                const count = subAspects.filter((s) => s.category_id === cat.id).length;
                const theme = getCategoryTheme(cat.key, index);
                const Icon = theme.icon;

                return (
                  <Card
                    key={cat.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/progress/fms/${cat.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate(`/progress/fms/${cat.id}`);
                      }
                    }}
                    className={`group relative overflow-hidden cursor-pointer rounded-2xl border bg-gradient-to-br shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${theme.soft} ${theme.ring}`}
                  >
                    <div className={`absolute inset-y-0 left-0 w-1.5 rounded-l-2xl ${theme.bar}`} />
                    <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3 pl-5">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ${theme.iconBg} transition-transform duration-200 group-hover:scale-105`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="space-y-1 min-w-0 pt-0.5">
                          <CardTitle className="text-base font-semibold leading-snug tracking-tight">
                            {cat.label}
                          </CardTitle>
                          <p className="text-xs text-muted-foreground truncate">{cat.key}</p>
                        </div>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 flex-shrink-0 mt-1 transition-transform duration-200 group-hover:translate-x-0.5 ${theme.accent}`}
                      />
                    </CardHeader>
                    <CardContent className="pl-5 pb-5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${theme.badge}`}
                      >
                        {count} sub-aspect{count === 1 ? "" : "s"}
                      </span>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderCategoryDetail = () => {
    if (loading) {
      return (
        <div className={pageShellClass}>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/progress/fms")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-2xl font-bold">Loading...</h1>
          </div>
          <div className="py-8 text-center text-muted-foreground">Loading...</div>
        </div>
      );
    }

    if (!selectedCategory) {
      return (
        <div className={pageShellClass}>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/progress/fms")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-2xl font-bold">Category not found</h1>
          </div>
          <p className="text-muted-foreground">This FMS aspect may have been deleted.</p>
          <Button variant="outline" onClick={() => navigate("/progress/fms")}>
            Back to categories
          </Button>
        </div>
      );
    }

    const categoryIndex = categories.findIndex((c) => c.id === selectedCategory.id);
    const theme = getCategoryTheme(selectedCategory.key, categoryIndex >= 0 ? categoryIndex : 0);

    return (
      <div className={pageShellClass}>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/progress/fms")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold truncate">{selectedCategory.label}</h1>
            <p className="text-sm text-muted-foreground">{categorySubs.length} sub-aspects</p>
          </div>
          <div className="flex flex-shrink-0 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => openCategoryForm(selectedCategory)}
            >
              <Pencil className="h-3 w-3 mr-1" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() =>
                setDeleteTarget({ type: "category", id: selectedCategory.id, name: selectedCategory.label })
              }
            >
              <Trash2 className="h-3 w-3 mr-1" />
              Delete
            </Button>
          </div>
        </div>

        <div>
          <Button size="sm" onClick={() => openSubAspectForm(selectedCategory.id)}>
            <Plus className="h-4 w-4 mr-1" />
            Add Sub-Aspect
          </Button>
        </div>

        {showCategoryForm && editingCategory?.id === selectedCategory.id && (
          <div className="border rounded-lg p-4 space-y-3 bg-background">
            <h4 className="font-medium text-sm">Edit Category</h4>
            <div className="grid gap-3 sm:grid-cols-2 xl:max-w-2xl">
              <div>
                <Label className="text-xs">Label</Label>
                <Input
                  value={categoryForm.label}
                  onChange={(e) => {
                    setCategoryForm({
                      label: e.target.value,
                      key: categoryForm.key,
                    });
                  }}
                  placeholder="e.g. Body Management"
                />
              </div>
              <div>
                <Label className="text-xs">Key (auto-generated)</Label>
                <Input
                  value={categoryForm.key}
                  onChange={(e) => setCategoryForm({ ...categoryForm, key: e.target.value })}
                  placeholder="e.g. body_management"
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end xl:max-w-2xl">
              <Button variant="outline" size="sm" onClick={() => setShowCategoryForm(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={saveCategory}>
                Save
              </Button>
            </div>
          </div>
        )}

        {categorySubs.length === 0 ? (
          <div
            className={`py-10 text-center text-muted-foreground rounded-2xl border border-dashed bg-gradient-to-br ${theme.soft}`}
          >
            No sub-aspects in this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {categorySubs.map((sub) => (
              <Card
                key={sub.id}
                role="button"
                tabIndex={0}
                onClick={() => openSubAspectForm(selectedCategory.id, sub)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openSubAspectForm(selectedCategory.id, sub);
                  }
                }}
                className={`group relative overflow-hidden cursor-pointer rounded-xl border bg-gradient-to-br shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${theme.soft} ${theme.ring}`}
              >
                <div className={`absolute inset-y-0 left-0 w-1 ${theme.bar}`} />
                <CardContent className="flex items-start justify-between gap-2 py-3.5 pl-4 pr-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm leading-snug">{sub.label}</p>
                    {sub.description ? (
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{sub.description}</p>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground/70 truncate">{sub.key}</p>
                    )}
                    {sub.auto_convert && (
                      <span
                        className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${theme.badge}`}
                      >
                        <Star className="h-2.5 w-2.5 fill-current" />
                        Auto · {sub.score_unit || "unit"}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive opacity-70 group-hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget({ type: "subaspect", id: sub.id, name: sub.label });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                    <ChevronRight
                      className={`h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 ${theme.accent}`}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <DashboardLayout>
      {categoryId ? renderCategoryDetail() : renderCategoryList()}

      <Dialog
        open={showSubAspectForm}
        onOpenChange={(open) => {
          if (!open) closeSubAspectForm();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingSubAspect
                ? `Edit Sub-Aspect${selectedCategory ? ` — ${selectedCategory.label}` : ""}`
                : `New Sub-Aspect${selectedCategory ? ` — ${selectedCategory.label}` : ""}`}
            </DialogTitle>
          </DialogHeader>
          {renderSubAspectForm()}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.type === "category" ? "Category" : "Sub-Aspect"}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteTarget?.name}"?
              {deleteTarget?.type === "category" && " This will also delete all sub-aspects in this category."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!deleteTarget) return;
                if (deleteTarget.type === "category") deleteCategory(deleteTarget.id);
                else deleteSubAspect(deleteTarget.id);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default ManageFMS;
