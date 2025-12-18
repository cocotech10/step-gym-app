import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Edit, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { InvoiceItem } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

export default function InvoiceItems() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InvoiceItem | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    attendance_credits: 0,
    amount: 0,
    description: "",
  });

  const fetchItems = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("invoice_items")
      .select("*")
      .order("name");
    if (data) setItems(data as InvoiceItem[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const openDialog = (item?: InvoiceItem) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name,
        attendance_credits: item.attendance_credits,
        amount: item.amount,
        description: item.description || "",
      });
    } else {
      setEditingItem(null);
      setFormData({ name: "", attendance_credits: 0, amount: 0, description: "" });
    }
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingItem) {
        const { error } = await supabase
          .from("invoice_items")
          .update({
            name: formData.name,
            attendance_credits: formData.attendance_credits,
            amount: formData.amount,
            description: formData.description || null,
          })
          .eq("id", editingItem.id);
        if (error) throw error;
        toast({ title: "Invoice item updated" });
      } else {
        const { error } = await supabase.from("invoice_items").insert({
          name: formData.name,
          attendance_credits: formData.attendance_credits,
          amount: formData.amount,
          description: formData.description || null,
        });
        if (error) throw error;
        toast({ title: "Invoice item created" });
      }
      setDialogOpen(false);
      fetchItems();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Invoice Items</h1>
          <Button onClick={() => openDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>

        <Card>
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Loading...</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No invoice items found. Create your first item!
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Attendance Credits</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-muted-foreground" />
                        {item.name}
                      </div>
                    </TableCell>
                    <TableCell>{item.attendance_credits} credits</TableCell>
                    <TableCell>Rp {item.amount.toLocaleString()}</TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {item.description || "-"}
                    </TableCell>
                    <TableCell>
                      {item.is_active ? (
                        <span className="text-status-active font-medium">Active</span>
                      ) : (
                        <span className="text-muted-foreground">Inactive</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => openDialog(item)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingItem ? "Edit Invoice Item" : "Add Invoice Item"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Item Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="credits">Attendance Credits *</Label>
                <Input
                  id="credits"
                  type="number"
                  min="0"
                  value={formData.attendance_credits}
                  onChange={(e) => setFormData({ ...formData, attendance_credits: parseInt(e.target.value) || 0 })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="amount">Amount (Rp) *</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingItem ? "Save Changes" : "Create Item"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
