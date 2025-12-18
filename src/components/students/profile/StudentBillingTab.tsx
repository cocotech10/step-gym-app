import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Invoice } from "@/types/database";
import { cn } from "@/lib/utils";

interface StudentBillingTabProps {
  studentId: string;
  studentName: string;
}

const statusStyles = {
  paid: "bg-status-paid text-white",
  due: "bg-status-due text-white",
  overdue: "bg-status-overdue text-white",
};

export function StudentBillingTab({ studentId, studentName }: StudentBillingTabProps) {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInvoices = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("invoices")
      .select("*")
      .eq("student_id", studentId)
      .order("created_date", { ascending: false });
    
    if (data) setInvoices(data as Invoice[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchInvoices();
  }, [studentId]);

  const latestInvoice = invoices[0];

  return (
    <div className="space-y-6">
      {/* Latest Invoice Summary */}
      {latestInvoice && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Latest Invoice
            </CardTitle>
            <Button 
              variant="outline"
              onClick={() => navigate(`/invoices/${latestInvoice.id}`)}
            >
              View Details
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Invoice ID</p>
                <p className="font-medium">{latestInvoice.invoice_number}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Amount</p>
                <p className="font-medium">
                  Rp {latestInvoice.total_amount.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge className={cn("capitalize", statusStyles[latestInvoice.status])}>
                  {latestInvoice.status}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Credits Left</p>
                <p className="font-medium">
                  {latestInvoice.attendance_credits_total - latestInvoice.attendance_credits_used}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2">
        <Button onClick={() => navigate(`/invoices/create?studentId=${studentId}`)}>
          <Plus className="h-4 w-4 mr-2" />
          Create New Invoice
        </Button>
      </div>

      {/* Invoice History */}
      <Card>
        <CardHeader>
          <CardTitle>Invoice History</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center py-4 text-muted-foreground">Loading...</p>
          ) : invoices.length === 0 ? (
            <p className="text-center py-4 text-muted-foreground">No invoices found</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Credits Left</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow 
                    key={invoice.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/invoices/${invoice.id}`)}
                  >
                    <TableCell className="font-medium">
                      {invoice.invoice_number}
                    </TableCell>
                    <TableCell>
                      {format(new Date(invoice.created_date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      {format(new Date(invoice.due_date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      Rp {invoice.total_amount.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge className={cn("capitalize", statusStyles[invoice.status])}>
                        {invoice.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {invoice.attendance_credits_total - invoice.attendance_credits_used}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
