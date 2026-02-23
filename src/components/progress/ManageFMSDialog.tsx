import { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, GripVertical, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface FMSCategory {
  id: string;
  key: string;
  label: string;
  sort_order: number;
}

interface FMSSubAspect {
  id: string;
  key: string;
  label: string;
  category_id: string;
  description: string | null;
  sort_order: number;
}

export function ManageFMSDialog() {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<FMSCategory[]>([]);
  const [subAspects, setSubAspects] = useState<FMSSubAspect[]>([]);
  const [loading, setLoading] = useState(false);

  // Add/Edit category state
  const [editingCategory, setEditingCategory] = useState<FMSCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState({ label: "", key: "" });
  const [showCategoryForm, setShowCategoryForm] = useState(false);

  // Add/Edit sub-aspect state
  const [editingSubAspect, setEditingSubAspect] = useState<FMSSubAspect | null>(null);
  const [subAspectForm, setSubAspectForm] = useState({ label: "", key: "", description: "", categoryId: "" });
  const [showSubAspectForm, setShowSubAspectForm] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{ type: "category" | "subaspect"; id: string; name: string } | null>(null);

  useEffect(() => {
    if (open) fetchData();
  }, [open]);

  const fetchData = async () => {
    setLoading(true);
    const [catRes, subRes] = await Promise.all([
      supabase.from("fms_categories").select("*").order("sort_order"),
      supabase.from("fms_sub_aspects").select("*").order("sort_order"),
    ]);
    if (catRes.data) setCategories(catRes.data);
    if (subRes.data) setSubAspects(subRes.data);
    setLoading(false);
  };

  const generateKey = (label: string) =>
    label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

  // Category CRUD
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
      fetchData();
    }
    setDeleteTarget(null);
  };

  // Sub-aspect CRUD
  const openSubAspectForm = (categoryId: string, sub?: FMSSubAspect) => {
    if (sub) {
      setEditingSubAspect(sub);
      setSubAspectForm({ label: sub.label, key: sub.key, description: sub.description || "", categoryId: sub.category_id });
    } else {
      setEditingSubAspect(null);
      setSubAspectForm({ label: "", key: "", description: "", categoryId });
    }
    setShowSubAspectForm(true);
    setShowCategoryForm(false);
  };

  const saveSubAspect = async () => {
    const key = subAspectForm.key || generateKey(subAspectForm.label);
    if (!subAspectForm.label.trim()) {
      toast.error("Label is required");
      return;
    }

    if (editingSubAspect) {
      const { error } = await supabase
        .from("fms_sub_aspects")
        .update({ label: subAspectForm.label, key, description: subAspectForm.description || null })
        .eq("id", editingSubAspect.id);
      if (error) {
        toast.error("Failed to update sub-aspect");
        return;
      }
      toast.success("Sub-aspect updated");
    } else {
      const categorySubs = subAspects.filter((s) => s.category_id === subAspectForm.categoryId);
      const maxOrder = categorySubs.length > 0 ? Math.max(...categorySubs.map((s) => s.sort_order)) + 1 : 0;
      const { error } = await supabase
        .from("fms_sub_aspects")
        .insert({ label: subAspectForm.label, key, description: subAspectForm.description || null, category_id: subAspectForm.categoryId, sort_order: maxOrder });
      if (error) {
        toast.error(error.message.includes("duplicate") ? "Key already exists" : "Failed to add sub-aspect");
        return;
      }
      toast.success("Sub-aspect added");
    }
    setShowSubAspectForm(false);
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

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Settings2 className="h-4 w-4 mr-2" />
            Manage FMS Aspects
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="sr-only">Manage FMS Aspects</DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="py-8 text-center text-muted-foreground">Loading...</div>
          ) : (
            <div className="space-y-4">
              {/* Add Category Button */}
              <div className="flex justify-start">
                <Button size="sm" onClick={() => openCategoryForm()}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Category
                </Button>
              </div>

              {/* Category Form */}
              {showCategoryForm && (
                <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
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
                    <Button variant="outline" size="sm" onClick={() => setShowCategoryForm(false)}>Cancel</Button>
                    <Button size="sm" onClick={saveCategory}>Save</Button>
                  </div>
                </div>
              )}

              {/* Sub-Aspect Form */}
              {showSubAspectForm && (
                <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                  <h4 className="font-medium text-sm">
                    {editingSubAspect ? "Edit Sub-Aspect" : "New Sub-Aspect"} — {categories.find((c) => c.id === subAspectForm.categoryId)?.label}
                  </h4>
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
                  <div className="flex gap-2 justify-end">
                    <Button variant="outline" size="sm" onClick={() => setShowSubAspectForm(false)}>Cancel</Button>
                    <Button size="sm" onClick={saveSubAspect}>Save</Button>
                  </div>
                </div>
              )}

              {/* Categories Accordion */}
              {categories.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">No categories yet. Add one to get started.</div>
              ) : (
                <Accordion type="multiple" className="w-full">
                  {categories.map((cat) => {
                    const catSubs = subAspects.filter((s) => s.category_id === cat.id);
                    return (
                      <AccordionItem key={cat.id} value={cat.id}>
                        <AccordionTrigger className="hover:no-underline py-3">
                          <div className="flex items-center gap-2 flex-1">
                            <span className="font-medium">{cat.label}</span>
                            <Badge variant="secondary" className="text-xs">{catSubs.length}</Badge>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="space-y-2 pl-1">
                            {/* Category actions */}
                            <div className="flex gap-2 mb-3">
                              <Button variant="outline" size="sm" onClick={() => openCategoryForm(cat)}>
                                <Pencil className="h-3 w-3 mr-1" />
                                Edit Category
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => setDeleteTarget({ type: "category", id: cat.id, name: cat.label })}
                              >
                                <Trash2 className="h-3 w-3 mr-1" />
                                Delete Category
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => openSubAspectForm(cat.id)}>
                                <Plus className="h-3 w-3 mr-1" />
                                Add Sub-Aspect
                              </Button>
                            </div>

                            {/* Sub-aspects list */}
                            {catSubs.length === 0 ? (
                              <p className="text-xs text-muted-foreground py-2">No sub-aspects in this category.</p>
                            ) : (
                              catSubs.map((sub) => (
                                <div
                                  key={sub.id}
                                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-muted/50"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="font-medium text-sm">{sub.label}</p>
                                    {sub.description && (
                                      <p className="text-xs text-muted-foreground line-clamp-1">{sub.description}</p>
                                    )}
                                  </div>
                                  <div className="flex gap-1 flex-shrink-0">
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openSubAspectForm(cat.id, sub)}>
                                      <Pencil className="h-3 w-3" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-destructive hover:text-destructive"
                                      onClick={() => setDeleteTarget({ type: "subaspect", id: sub.id, name: sub.label })}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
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
    </>
  );
}
