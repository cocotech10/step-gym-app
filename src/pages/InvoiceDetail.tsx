import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ArrowLeft, Calendar, Clock, Edit, History, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Invoice, Student, InvoiceLineItem, InvoiceItem, StudentSchedule } from "@/types/database";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const statusStyles = {
  paid: "bg-status-paid text-white",
  due: "bg-status-due text-white",
  overdue: "bg-status-overdue text-white",
};

const weekDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [invoice, setInvoice] = useState<Invoice & { student: Student } | null>(null);
  const [lineItems, setLineItems] = useState<(InvoiceLineItem & { invoice_item: InvoiceItem })[]>([]);
  const [schedules, setSchedules] = useState<StudentSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [newSchedule, setNewSchedule] = useState({ day_of_week: 1, start_time: "09:00", end_time: "10:00" });
  const [paymentMethod, setPaymentMethod] = useState("");
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);

  const fetchData = async () => {
    if (!id) return;
    setLoading(true);

    const [invoiceRes, lineItemsRes, schedulesRes] = await Promise.all([
      supabase.from("invoices").select(`*, student:students(*)`).eq("id", id).maybeSingle(),
      supabase.from("invoice_line_items").select(`*, invoice_item:invoice_items(*)`).eq("invoice_id", id),
      supabase.from("student_schedules").select("*").eq("invoice_id", id).eq("is_active", true),
    ]);

    if (invoiceRes.data) {
      setInvoice(invoiceRes.data as Invoice & { student: Student });
      
      // Fetch all invoices for this student
      const { data: allInv } = await supabase
        .from("invoices")
        .select("*")
        .eq("student_id", invoiceRes.data.student_id)
        .order("created_date", { ascending: false });
      if (allInv) setAllInvoices(allInv as Invoice[]);
    }
    if (lineItemsRes.data) setLineItems(lineItemsRes.data as (InvoiceLineItem & { invoice_item: InvoiceItem })[]);
    if (schedulesRes.data) setSchedules(schedulesRes.data as StudentSchedule[]);
    
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const updateStatus = async (newStatus: string) => {
    if (!invoice) return;
    try {
      await supabase
        .from("invoices")
        .update({ status: newStatus })
        .eq("id", invoice.id);
      toast({ title: "Status updated" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const addSchedule = async () => {
    if (!invoice) return;
    try {
      await supabase.from("student_schedules").insert({
        student_id: invoice.student_id,
        invoice_id: invoice.id,
        day_of_week: newSchedule.day_of_week,
        start_time: newSchedule.start_time,
        end_time: newSchedule.end_time,
        is_active: true,
      });
      toast({ title: "Schedule added" });
      setScheduleDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const deleteSchedule = async (scheduleId: string) => {
    try {
      await supabase.from("student_schedules").update({ is_active: false }).eq("id", scheduleId);
      toast({ title: "Schedule removed" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const recordPayment = async () => {
    if (!invoice || !paymentMethod) return;
    try {
      await supabase
        .from("invoices")
        .update({ 
          status: "paid",
          paid_amount: invoice.total_amount,
          payment_method: paymentMethod,
          paid_date: format(new Date(), "yyyy-MM-dd"),
        })
        .eq("id", invoice.id);
      toast({ title: "Payment recorded" });
      setPaymentDialogOpen(false);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Loading...</div>
      </DashboardLayout>
    );
  }

  if (!invoice) {
    return (
      <DashboardLayout>
        <div className="text-center py-8">Invoice not found</div>
      </DashboardLayout>
    );
  }

  const creditsLeft = invoice.attendance_credits_total - invoice.attendance_credits_used;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/invoices")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{invoice.invoice_number}</h1>
            <p className="text-muted-foreground">{invoice.student?.student_name}</p>
          </div>
          <Button variant="outline" onClick={() => setHistoryDialogOpen(true)}>
            <History className="h-4 w-4 mr-2" />
            History
          </Button>
        </div>

        {/* Invoice Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Status</p>
              <Select value={invoice.status} onValueChange={updateStatus}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="due">Due</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Total Amount</p>
              <p className="text-2xl font-bold">Rp {invoice.total_amount.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Due Date</p>
              <p className="text-2xl font-bold">{format(new Date(invoice.due_date), "MMM d, yyyy")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">Credits Left</p>
              <p className="text-2xl font-bold">{creditsLeft}</p>
            </CardContent>
          </Card>
        </div>

        {/* Payment Button */}
        {invoice.status !== "paid" && (
          <Button onClick={() => setPaymentDialogOpen(true)}>
            Record Payment
          </Button>
        )}

        {/* Invoice Details */}
        <Card>
          <CardHeader>
            <CardTitle>Invoice Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div>
                <p className="text-sm text-muted-foreground">Created Date</p>
                <p>{format(new Date(invoice.created_date), "MMM d, yyyy")}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Billing Period</p>
                <p>
                  {invoice.billing_period_start && invoice.billing_period_end
                    ? `${format(new Date(invoice.billing_period_start), "MMM d")} - ${format(new Date(invoice.billing_period_end), "MMM d, yyyy")}`
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Payment Method</p>
                <p className="capitalize">{invoice.payment_method || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Paid Date</p>
                <p>{invoice.paid_date ? format(new Date(invoice.paid_date), "MMM d, yyyy") : "-"}</p>
              </div>
            </div>

            <h4 className="font-medium mb-2">Line Items</h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Credits</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.invoice_item?.name}</TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>Rp {item.unit_price.toLocaleString()}</TableCell>
                    <TableCell>{item.discount_percent}%</TableCell>
                    <TableCell>Rp {item.total_price.toLocaleString()}</TableCell>
                    <TableCell>{item.attendance_credits}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Weekly Schedule */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Weekly Schedule
            </CardTitle>
            <Button size="sm" onClick={() => setScheduleDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Schedule
            </Button>
          </CardHeader>
          <CardContent>
            {schedules.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No schedules set</p>
            ) : (
              <div className="space-y-2">
                {schedules.map((schedule) => (
                  <div 
                    key={schedule.id}
                    className="flex items-center justify-between p-3 bg-muted rounded-lg"
                  >
                    <div className="flex items-center gap-4">
                      <Badge variant="secondary">{weekDays[schedule.day_of_week]}</Badge>
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="h-4 w-4" />
                        {schedule.start_time} - {schedule.end_time}
                      </div>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => deleteSchedule(schedule.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Add Schedule Dialog */}
        <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Schedule</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Day of Week</Label>
                <Select 
                  value={String(newSchedule.day_of_week)} 
                  onValueChange={(v) => setNewSchedule({ ...newSchedule, day_of_week: parseInt(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {weekDays.map((day, i) => (
                      <SelectItem key={i} value={String(i)}>{day}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Start Time</Label>
                  <Input 
                    type="time" 
                    value={newSchedule.start_time}
                    onChange={(e) => setNewSchedule({ ...newSchedule, start_time: e.target.value })}
                  />
                </div>
                <div>
                  <Label>End Time</Label>
                  <Input 
                    type="time" 
                    value={newSchedule.end_time}
                    onChange={(e) => setNewSchedule({ ...newSchedule, end_time: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setScheduleDialogOpen(false)}>Cancel</Button>
                <Button onClick={addSchedule}>Add Schedule</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Payment Dialog */}
        <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record Payment</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="transfer">Transfer</SelectItem>
                    <SelectItem value="qris">QRIS</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
                <Button onClick={recordPayment} disabled={!paymentMethod}>Record Payment</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* History Dialog */}
        <Dialog open={historyDialogOpen} onOpenChange={setHistoryDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Invoice History - {invoice.student?.student_name}</DialogTitle>
            </DialogHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allInvoices.map((inv) => (
                  <TableRow 
                    key={inv.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => {
                      setHistoryDialogOpen(false);
                      navigate(`/invoices/${inv.id}`);
                    }}
                  >
                    <TableCell>{inv.invoice_number}</TableCell>
                    <TableCell>{format(new Date(inv.created_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>Rp {inv.total_amount.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge className={cn("capitalize", statusStyles[inv.status])}>
                        {inv.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="capitalize">{inv.payment_method || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
