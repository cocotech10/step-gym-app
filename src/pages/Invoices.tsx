import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Invoice, Student } from "@/types/database";
import { cn } from "@/lib/utils";

const statusStyles = {
  paid: "bg-status-paid text-white",
  due: "bg-status-due text-white",
  overdue: "bg-status-overdue text-white",
};

export default function Invoices() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<(Invoice & { student: Student })[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchInvoices = async () => {
    setLoading(true);
    let query = supabase
      .from("invoices")
      .select(`*, student:students(*)`)
      .order("created_date", { ascending: false });

    const { data } = await query;
    
    if (data) {
      let filtered = data as (Invoice & { student: Student })[];
      if (searchQuery) {
        filtered = filtered.filter(inv => 
          inv.student?.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          inv.invoice_number.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }
      setInvoices(filtered);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInvoices();
  }, [searchQuery]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Invoices</h1>
          <Button onClick={() => navigate("/invoices/create")}>
            <Plus className="h-4 w-4 mr-2" />
            Create Invoice
          </Button>
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by student name or invoice ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        <Card>
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Loading...</div>
          ) : invoices.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No invoices found
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Invoice ID</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Pending</TableHead>
                  <TableHead>Credits Left</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => {
                  const pendingAmount = invoice.total_amount - invoice.paid_amount;
                  const creditsLeft = invoice.attendance_credits_total - invoice.attendance_credits_used;

                  return (
                    <TableRow 
                      key={invoice.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/invoices/${invoice.id}`)}
                    >
                      <TableCell className="font-medium">
                        {invoice.student?.student_name}
                      </TableCell>
                      <TableCell>{invoice.invoice_number}</TableCell>
                      <TableCell>
                        {format(new Date(invoice.due_date), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell>Rp {invoice.total_amount.toLocaleString()}</TableCell>
                      <TableCell>Rp {invoice.paid_amount.toLocaleString()}</TableCell>
                      <TableCell>Rp {pendingAmount.toLocaleString()}</TableCell>
                      <TableCell>{creditsLeft}</TableCell>
                      <TableCell>
                        <Badge className={cn("capitalize", statusStyles[invoice.status])}>
                          {invoice.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
