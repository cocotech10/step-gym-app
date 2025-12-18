import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format, addMonths } from "date-fns";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Student, InvoiceItem } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

interface LineItem {
  invoice_item_id: string;
  quantity: number;
  discount_percent: number;
}

interface Schedule {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

const weekDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function CreateInvoice() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [students, setStudents] = useState<Student[]>([]);
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedStudentId, setSelectedStudentId] = useState(searchParams.get("studentId") || "");
  const [dueDate, setDueDate] = useState(format(addMonths(new Date(), 1), "yyyy-MM-dd"));
  const [billingPeriodStart, setBillingPeriodStart] = useState(format(new Date(), "yyyy-MM-dd"));
  const [billingPeriodEnd, setBillingPeriodEnd] = useState(format(addMonths(new Date(), 1), "yyyy-MM-dd"));
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      const [studentsRes, itemsRes] = await Promise.all([
        supabase.from("students").select("*").eq("status", "active").order("student_name"),
        supabase.from("invoice_items").select("*").eq("is_active", true).order("name"),
      ]);
      if (studentsRes.data) setStudents(studentsRes.data as Student[]);
      if (itemsRes.data) setInvoiceItems(itemsRes.data as InvoiceItem[]);
    };
    fetchData();
  }, []);

  const addLineItem = () => {
    if (invoiceItems.length === 0) return;
    setLineItems([...lineItems, { invoice_item_id: "", quantity: 1, discount_percent: 0 }]);
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: any) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    setLineItems(updated);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const addSchedule = () => {
    setSchedules([...schedules, { day_of_week: 1, start_time: "09:00", end_time: "10:00" }]);
  };

  const updateSchedule = (index: number, field: keyof Schedule, value: any) => {
    const updated = [...schedules];
    updated[index] = { ...updated[index], [field]: value };
    setSchedules(updated);
  };

  const removeSchedule = (index: number) => {
    setSchedules(schedules.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let totalCredits = 0;

    lineItems.forEach((item) => {
      const invoiceItem = invoiceItems.find((i) => i.id === item.invoice_item_id);
      if (invoiceItem) {
        const itemTotal = invoiceItem.amount * item.quantity;
        const discountedTotal = itemTotal * (1 - item.discount_percent / 100);
        subtotal += discountedTotal;
        totalCredits += invoiceItem.attendance_credits * item.quantity;
      }
    });

    return { subtotal, totalCredits };
  };

  const handleSubmit = async () => {
    if (!selectedStudentId) {
      toast({ title: "Please select a student", variant: "destructive" });
      return;
    }
    if (lineItems.length === 0 || lineItems.some((l) => !l.invoice_item_id)) {
      toast({ title: "Please add at least one invoice item", variant: "destructive" });
      return;
    }

    setLoading(true);
    const { subtotal, totalCredits } = calculateTotals();

    try {
      // Create invoice
      const { data: invoice, error: invoiceError } = await supabase
        .from("invoices")
        .insert([{
          student_id: selectedStudentId,
          due_date: dueDate,
          billing_period_start: billingPeriodStart,
          billing_period_end: billingPeriodEnd,
          subtotal,
          total_amount: subtotal,
          attendance_credits_total: totalCredits,
        }] as any)
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      // Create line items
      const lineItemsToInsert = lineItems.map((item) => {
        const invoiceItem = invoiceItems.find((i) => i.id === item.invoice_item_id)!;
        const itemTotal = invoiceItem.amount * item.quantity;
        const discountedTotal = itemTotal * (1 - item.discount_percent / 100);

        return {
          invoice_id: invoice.id,
          invoice_item_id: item.invoice_item_id,
          quantity: item.quantity,
          unit_price: invoiceItem.amount,
          discount_percent: item.discount_percent,
          total_price: discountedTotal,
          attendance_credits: invoiceItem.attendance_credits * item.quantity,
        };
      });

      await supabase.from("invoice_line_items").insert(lineItemsToInsert);

      // Create schedules
      if (schedules.length > 0) {
        const schedulesToInsert = schedules.map((schedule) => ({
          student_id: selectedStudentId,
          invoice_id: invoice.id,
          day_of_week: schedule.day_of_week,
          start_time: schedule.start_time,
          end_time: schedule.end_time,
          is_active: true,
        }));

        await supabase.from("student_schedules").insert(schedulesToInsert);
      }

      toast({ title: "Invoice created successfully" });
      navigate(`/invoices/${invoice.id}`);
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const { subtotal, totalCredits } = calculateTotals();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/invoices")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold">Create New Invoice</h1>
        </div>

        {/* Invoice Details */}
        <Card>
          <CardHeader>
            <CardTitle>Invoice Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Student *</Label>
                <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((student) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.student_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Due Date *</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div>
                <Label>Billing Period Start</Label>
                <Input
                  type="date"
                  value={billingPeriodStart}
                  onChange={(e) => setBillingPeriodStart(e.target.value)}
                />
              </div>
              <div>
                <Label>Billing Period End</Label>
                <Input
                  type="date"
                  value={billingPeriodEnd}
                  onChange={(e) => setBillingPeriodEnd(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Invoice Items */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Invoice Items</CardTitle>
            <Button size="sm" onClick={addLineItem}>
              <Plus className="h-4 w-4 mr-2" />
              Add Item
            </Button>
          </CardHeader>
          <CardContent>
            {lineItems.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No items added yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Discount %</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Credits</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lineItems.map((item, index) => {
                    const invoiceItem = invoiceItems.find((i) => i.id === item.invoice_item_id);
                    const itemTotal = invoiceItem ? invoiceItem.amount * item.quantity * (1 - item.discount_percent / 100) : 0;
                    const itemCredits = invoiceItem ? invoiceItem.attendance_credits * item.quantity : 0;

                    return (
                      <TableRow key={index}>
                        <TableCell>
                          <Select
                            value={item.invoice_item_id}
                            onValueChange={(v) => updateLineItem(index, "invoice_item_id", v)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select item" />
                            </SelectTrigger>
                            <SelectContent>
                              {invoiceItems.map((ii) => (
                                <SelectItem key={ii.id} value={ii.id}>
                                  {ii.name} - Rp {ii.amount.toLocaleString()}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateLineItem(index, "quantity", parseInt(e.target.value) || 1)}
                            className="w-20"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            value={item.discount_percent}
                            onChange={(e) => updateLineItem(index, "discount_percent", parseFloat(e.target.value) || 0)}
                            className="w-20"
                          />
                        </TableCell>
                        <TableCell>Rp {itemTotal.toLocaleString()}</TableCell>
                        <TableCell>{itemCredits}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => removeLineItem(index)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}

            <div className="mt-4 flex justify-end">
              <div className="text-right space-y-1">
                <p className="text-lg font-bold">Subtotal: Rp {subtotal.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Total Credits: {totalCredits}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weekly Schedule */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Weekly Schedule</CardTitle>
            <Button size="sm" onClick={addSchedule}>
              <Plus className="h-4 w-4 mr-2" />
              Add Schedule
            </Button>
          </CardHeader>
          <CardContent>
            {schedules.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No schedules added yet</p>
            ) : (
              <div className="space-y-3">
                {schedules.map((schedule, index) => (
                  <div key={index} className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                    <Select
                      value={String(schedule.day_of_week)}
                      onValueChange={(v) => updateSchedule(index, "day_of_week", parseInt(v))}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {weekDays.map((day, i) => (
                          <SelectItem key={i} value={String(i)}>{day}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="time"
                      value={schedule.start_time}
                      onChange={(e) => updateSchedule(index, "start_time", e.target.value)}
                      className="w-32"
                    />
                    <span>-</span>
                    <Input
                      type="time"
                      value={schedule.end_time}
                      onChange={(e) => updateSchedule(index, "end_time", e.target.value)}
                      className="w-32"
                    />
                    <Button variant="ghost" size="icon" onClick={() => removeSchedule(index)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Submit Button */}
        <div className="flex justify-end gap-4">
          <Button variant="outline" onClick={() => navigate("/invoices")}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? "Creating..." : "Create Invoice"}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
