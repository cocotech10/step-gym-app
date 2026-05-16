import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { jsPDF } from "npm:jspdf@3.0.4";
import autoTable from "npm:jspdf-autotable@5.0.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

// ---------- Tool definitions exposed to the LLM ----------
const tools = [
  {
    type: "function",
    function: {
      name: "query_students",
      description: "List students with optional filters. Returns id, name, room, status, gender, date_of_birth, admission_number, registration_date.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["active", "inactive"] },
          room_name: { type: "string", description: "Filter by room name (partial match)." },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_attendance",
      description: "Get attendance records in a date range with optional student/status filter.",
      parameters: {
        type: "object",
        properties: {
          date_from: { type: "string", description: "YYYY-MM-DD" },
          date_to: { type: "string", description: "YYYY-MM-DD" },
          status: { type: "string", description: "e.g. present, absent, late" },
          student_name: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 1000, default: 300 },
        },
        required: ["date_from", "date_to"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_invoices",
      description: "List invoices with optional filters.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["due", "paid", "overdue", "cancelled"] },
          date_from: { type: "string", description: "Filter created_date >= YYYY-MM-DD" },
          date_to: { type: "string", description: "Filter created_date <= YYYY-MM-DD" },
          student_name: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_staff",
      description: "List staff members.",
      parameters: {
        type: "object",
        properties: {
          role: { type: "string", description: "e.g. teacher, administrator, super_admin" },
          status: { type: "string", enum: ["active", "inactive"] },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_rooms",
      description: "List rooms with capacity.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "query_progress_evaluations",
      description: "List progress evaluations.",
      parameters: {
        type: "object",
        properties: {
          date_from: { type: "string" },
          date_to: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_pdf_report",
      description:
        "Generate a downloadable PDF report. Call this when the user asks for an exportable / downloadable report. Provide a clear title, column headers, and data rows. Optionally include a summary paragraph.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          subtitle: { type: "string" },
          summary: { type: "string", description: "Short narrative summary (optional)." },
          columns: { type: "array", items: { type: "string" }, minItems: 1 },
          rows: {
            type: "array",
            items: { type: "array", items: { type: ["string", "number", "null"] } },
            description: "Array of rows; each row is an array of cell values matching columns length.",
          },
        },
        required: ["title", "columns", "rows"],
      },
    },
  },
];

// ---------- Tool execution (server-side, service role) ----------
async function executeTool(name: string, args: Record<string, unknown>, db: ReturnType<typeof createClient>): Promise<unknown> {
  const limit = Math.min(Number(args.limit ?? 200), 1000);

  if (name === "query_students") {
    let q = db.from("students").select("id, student_name, preferred_name, status, gender, date_of_birth, admission_number, registration_date, rooms:room_id(name)").limit(limit);
    if (args.status) q = q.eq("status", args.status as string);
    const { data, error } = await q;
    if (error) throw error;
    let rows = (data ?? []) as Array<Record<string, unknown>>;
    if (args.room_name) {
      const needle = String(args.room_name).toLowerCase();
      rows = rows.filter((r) => {
        const room = r.rooms as { name?: string } | null;
        return room?.name?.toLowerCase().includes(needle);
      });
    }
    return { count: rows.length, rows };
  }

  if (name === "query_attendance") {
    let q = db.from("attendance_records")
      .select("id, date, status, start_time, end_time, notes, students:student_id(student_name)")
      .gte("date", args.date_from as string)
      .lte("date", args.date_to as string)
      .order("date", { ascending: false })
      .limit(limit);
    if (args.status) q = q.eq("status", args.status as string);
    const { data, error } = await q;
    if (error) throw error;
    let rows = (data ?? []) as Array<Record<string, unknown>>;
    if (args.student_name) {
      const needle = String(args.student_name).toLowerCase();
      rows = rows.filter((r) => {
        const s = r.students as { student_name?: string } | null;
        return s?.student_name?.toLowerCase().includes(needle);
      });
    }
    return { count: rows.length, rows };
  }

  if (name === "query_invoices") {
    let q = db.from("invoices")
      .select("id, invoice_number, status, created_date, due_date, paid_date, total_amount, paid_amount, students:student_id(student_name)")
      .order("created_date", { ascending: false })
      .limit(limit);
    if (args.status) q = q.eq("status", args.status as string);
    if (args.date_from) q = q.gte("created_date", args.date_from as string);
    if (args.date_to) q = q.lte("created_date", args.date_to as string);
    const { data, error } = await q;
    if (error) throw error;
    let rows = (data ?? []) as Array<Record<string, unknown>>;
    if (args.student_name) {
      const needle = String(args.student_name).toLowerCase();
      rows = rows.filter((r) => {
        const s = r.students as { student_name?: string } | null;
        return s?.student_name?.toLowerCase().includes(needle);
      });
    }
    return { count: rows.length, rows };
  }

  if (name === "query_staff") {
    let q = db.from("staff").select("id, name, email, role, status, joining_date, employee_code, class_category").limit(limit);
    if (args.role) q = q.eq("role", args.role as string);
    if (args.status) q = q.eq("status", args.status as string);
    const { data, error } = await q;
    if (error) throw error;
    return { count: data?.length ?? 0, rows: data ?? [] };
  }

  if (name === "query_rooms") {
    const { data, error } = await db.from("rooms").select("id, name, capacity, description").order("name");
    if (error) throw error;
    return { count: data?.length ?? 0, rows: data ?? [] };
  }

  if (name === "query_progress_evaluations") {
    let q = db.from("progress_evaluations")
      .select("id, name, evaluation_date, description, staff:staff_id(name)")
      .order("evaluation_date", { ascending: false })
      .limit(limit);
    if (args.date_from) q = q.gte("evaluation_date", args.date_from as string);
    if (args.date_to) q = q.lte("evaluation_date", args.date_to as string);
    const { data, error } = await q;
    if (error) throw error;
    return { count: data?.length ?? 0, rows: data ?? [] };
  }

  if (name === "generate_pdf_report") {
    const title = String(args.title ?? "Report");
    const subtitle = args.subtitle ? String(args.subtitle) : "";
    const summary = args.summary ? String(args.summary) : "";
    const columns = (args.columns as string[]) ?? [];
    const rawRows = (args.rows as unknown[][]) ?? [];
    const rows = rawRows.map((r) => r.map((c) => (c === null || c === undefined ? "" : String(c))));

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFontSize(16);
    doc.text(title, 14, 18);
    let y = 24;
    if (subtitle) {
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(subtitle, 14, y);
      doc.setTextColor(0);
      y += 5;
    }
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, y);
    doc.setTextColor(0);
    y += 5;

    autoTable(doc, {
      head: [columns],
      body: rows,
      startY: y + 2,
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [30, 30, 30] },
    });

    if (summary) {
      // deno-lint-ignore no-explicit-any
      const finalY = (doc as any).lastAutoTable?.finalY ?? y + 30;
      doc.setFontSize(10);
      doc.text("Summary", 14, finalY + 10);
      doc.setFontSize(9);
      const wrapped = doc.splitTextToSize(summary, 180);
      doc.text(wrapped, 14, finalY + 16);
    }

    const arrayBuf = doc.output("arraybuffer");
    const bytes = new Uint8Array(arrayBuf);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);
    const safe = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "report";
    const ts = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
    return { pdf: { filename: `${safe}-${ts}.pdf`, base64, title } };
  }

  return { error: `Unknown tool: ${name}` };
}

const SYSTEM_PROMPT = `You are the Step Gym AI Assistant, helping admin users analyze data and produce downloadable PDF reports.

CONTEXT:
- Step Gym is a children's gym/learning center management app.
- Tables: students, staff, rooms, attendance_records, invoices, progress_evaluations.
- The current user is an admin/super_admin.

BEHAVIOR:
- Always reply in the SAME language the user writes in (default Bahasa Indonesia).
- When asked about data, ALWAYS call the appropriate query_* tool — never invent numbers.
- Render tabular results as concise markdown tables when small (<= 15 rows). For larger results, summarize and offer to generate a PDF.
- When the user asks for a downloadable report, PDF, export, or printable: call generate_pdf_report with clean columns and rows. After it succeeds, briefly tell the user the PDF is ready to download.
- Be concise and helpful. Don't expose raw IDs unless asked.
- If a query returns 0 rows, say so clearly.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!OPENAI_API_KEY) return json({ error: "OPENAI_API_KEY not configured" }, 500);

  // ---- Auth + admin check ----
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Missing Authorization" }, 401);

  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user?.email) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: staff } = await admin
    .from("staff")
    .select("role, status")
    .eq("email", userData.user.email)
    .eq("status", "active")
    .maybeSingle();

  if (!staff || !["super_admin", "administrator"].includes(staff.role as string)) {
    return json({ error: "Forbidden: admin access required" }, 403);
  }

  // ---- Chat loop ----
  let body: { messages?: Array<{ role: string; content: string }> };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const incoming = Array.isArray(body.messages) ? body.messages : [];
  if (incoming.length === 0) return json({ error: "messages required" }, 400);

  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{ role: "system", content: SYSTEM_PROMPT }, ...incoming];
  const toolEvents: Array<{ name: string; args: unknown; ok: boolean }> = [];
  // deno-lint-ignore no-explicit-any
  const pdfs: any[] = [];

  for (let step = 0; step < 8; step++) {
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        tools,
        tool_choice: "auto",
        temperature: 0.3,
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      console.error("OpenAI error", resp.status, text);
      return json({ error: `OpenAI error: ${resp.status}` }, 500);
    }

    const data = await resp.json();
    const choice = data.choices?.[0];
    const msg = choice?.message;
    if (!msg) return json({ error: "No response from model" }, 500);

    messages.push(msg);

    const toolCalls = msg.tool_calls as Array<{ id: string; function: { name: string; arguments: string } }> | undefined;
    if (!toolCalls || toolCalls.length === 0) {
      return json({ reply: msg.content ?? "", toolCalls: toolEvents, pdfs });
    }

    for (const call of toolCalls) {
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = JSON.parse(call.function.arguments || "{}");
      } catch {
        // ignore
      }
      let result: unknown;
      let ok = true;
      try {
        result = await executeTool(call.function.name, parsedArgs, admin);
        // Capture PDFs but don't push them back into the model context (too big)
        if (call.function.name === "generate_pdf_report" && result && typeof result === "object" && "pdf" in result) {
          // deno-lint-ignore no-explicit-any
          pdfs.push((result as any).pdf);
          result = { ok: true, message: "PDF generated and attached to the response." };
        }
      } catch (e) {
        ok = false;
        result = { error: e instanceof Error ? e.message : "Tool error" };
      }
      toolEvents.push({ name: call.function.name, args: parsedArgs, ok });
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result).slice(0, 60000),
      });
    }
  }

  return json({ error: "Max tool steps reached" }, 500);
});
