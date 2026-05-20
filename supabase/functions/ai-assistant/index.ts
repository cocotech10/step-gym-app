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

// ---------- Tool definitions (read-only + PDF) ----------
const tools = [
  {
    type: "function",
    function: {
      name: "query_students",
      description: "List students with optional filters.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["active", "inactive"] },
          room_name: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_attendance",
      description: "Get attendance records in a date range.",
      parameters: {
        type: "object",
        properties: {
          date_from: { type: "string" },
          date_to: { type: "string" },
          status: { type: "string" },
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
          date_from: { type: "string" },
          date_to: { type: "string" },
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
          role: { type: "string" },
          status: { type: "string", enum: ["active", "inactive"] },
          name: { type: "string", description: "Partial name match" },
          class_category: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_rooms",
      description: "List rooms.",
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
      name: "query_staff_schedule",
      description:
        "Query the staff teaching schedule. Returns per-staff aggregates (sessions count, total hours, days worked, classes taught) AND optionally raw rows. Each row represents one teaching slot (staff_name × day_of_week × start_time-end_time × class_category × week_number). Use this to answer 'how many times did teacher X teach in month/week Y', 'who taught the most', 'which classes is teacher X assigned to', etc. Filters can be combined.",
      parameters: {
        type: "object",
        properties: {
          schedule_month: { type: "integer", minimum: 1, maximum: 12, description: "Month (1-12). Required for meaningful results." },
          schedule_year: { type: "integer", description: "Year, e.g. 2026. Defaults to current year if omitted." },
          week_number: { type: "integer", minimum: 1, maximum: 6, description: "Week of month (1-6). Omit to aggregate across all weeks of the month." },
          staff_name: { type: "string", description: "Partial staff name filter (case-insensitive)." },
          class_category: { type: "string", enum: ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"] },
          day_of_week: { type: "integer", minimum: 1, maximum: 6, description: "1=Mon, 2=Tue, ..., 6=Sat." },
          include_rows: { type: "boolean", default: false, description: "If true, also include the raw schedule rows (capped). Set true only when the user wants details." },
        },
        required: ["schedule_month"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_pdf_report",
      description: "Generate a downloadable PDF report.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          subtitle: { type: "string" },
          summary: { type: "string" },
          columns: { type: "array", items: { type: "string" }, minItems: 1 },
          rows: { type: "array", items: { type: "array", items: { type: ["string", "number", "null"] } } },
        },
        required: ["title", "columns", "rows"],
      },
    },
  },
];

// ---------- Tool execution ----------
// deno-lint-ignore no-explicit-any
async function executeTool(name: string, args: Record<string, unknown>, db: any): Promise<unknown> {
  const limit = Math.min(Number(args.limit ?? 200), 1000);

  if (name === "query_students") {
    let q = db.from("students").select("id, student_name, status, gender, date_of_birth, rooms:room_id(name)").limit(limit);
    if (args.status) q = q.eq("status", args.status as string);
    const { data, error } = await q;
    if (error) throw error;
    let rows = data ?? [];
    if (args.room_name) {
      const needle = String(args.room_name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.rooms?.name?.toLowerCase().includes(needle));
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
    let rows = data ?? [];
    if (args.student_name) {
      const needle = String(args.student_name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.students?.student_name?.toLowerCase().includes(needle));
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
    let rows = data ?? [];
    if (args.student_name) {
      const needle = String(args.student_name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.students?.student_name?.toLowerCase().includes(needle));
    }
    return { count: rows.length, rows };
  }

  if (name === "query_staff") {
    let q = db.from("staff").select("id, name, email, role, status, class_category").limit(limit);
    if (args.role) q = q.eq("role", args.role as string);
    if (args.status) q = q.eq("status", args.status as string);
    if (args.class_category) q = q.contains("class_category", [args.class_category]);
    const { data, error } = await q;
    if (error) throw error;
    let rows = data ?? [];
    if (args.name) {
      const needle = String(args.name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.name?.toLowerCase().includes(needle));
    }
    return { count: rows.length, rows };
  }

  if (name === "query_rooms") {
    const { data, error } = await db.from("rooms").select("id, name, capacity").order("name");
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

  if (name === "query_staff_schedule") {
    const month = Number(args.schedule_month);
    const year = Number(args.schedule_year ?? new Date().getFullYear());
    let q = db.from("staff_schedules")
      .select("day_of_week, start_time, end_time, class_category, week_number, event_name, is_time_slot_marker, staff:staff_id(name)")
      .eq("schedule_month", month)
      .eq("schedule_year", year)
      .eq("is_time_slot_marker", false)
      .not("staff_id", "is", null)
      .is("event_name", null);
    if (args.week_number !== undefined) q = q.eq("week_number", Number(args.week_number));
    if (args.class_category) q = q.eq("class_category", args.class_category as string);
    if (args.day_of_week !== undefined) q = q.eq("day_of_week", Number(args.day_of_week));
    const { data, error } = await q.limit(5000);
    if (error) throw error;

    const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const toMin = (t: string) => {
      const [h, m] = String(t).split(":").map(Number);
      return (h || 0) * 60 + (m || 0);
    };

    // deno-lint-ignore no-explicit-any
    let rows: any[] = (data ?? []).map((r: any) => ({
      staff_name: r.staff?.name ?? "Unknown",
      day: DAY_NAMES[r.day_of_week] ?? String(r.day_of_week),
      day_of_week: r.day_of_week,
      start_time: String(r.start_time).slice(0, 5),
      end_time: String(r.end_time).slice(0, 5),
      class: r.class_category,
      week: r.week_number,
      hours: Math.max(0, (toMin(r.end_time) - toMin(r.start_time)) / 60),
    }));

    if (args.staff_name) {
      const needle = String(args.staff_name).toLowerCase();
      rows = rows.filter((r) => r.staff_name.toLowerCase().includes(needle));
    }

    // Aggregate per staff (+ per-week & per-day & per-class breakdowns)
    const bucket = new Map<string, {
      staff_name: string;
      sessions: number;
      total_hours: number;
      classes: Map<string, number>;
      days: Map<number, number>;
      weeks: Map<number, { sessions: number; hours: number }>;
    }>();
    for (const r of rows) {
      const key = r.staff_name;
      if (!bucket.has(key)) {
        bucket.set(key, { staff_name: key, sessions: 0, total_hours: 0, classes: new Map(), days: new Map(), weeks: new Map() });
      }
      const b = bucket.get(key)!;
      b.sessions++;
      b.total_hours += r.hours;
      b.classes.set(r.class, (b.classes.get(r.class) ?? 0) + 1);
      b.days.set(r.day_of_week, (b.days.get(r.day_of_week) ?? 0) + 1);
      const wk = b.weeks.get(r.week) ?? { sessions: 0, hours: 0 };
      wk.sessions++;
      wk.hours += r.hours;
      b.weeks.set(r.week, wk);
    }
    const per_staff = Array.from(bucket.values())
      .map((b) => ({
        staff_name: b.staff_name,
        sessions: b.sessions,
        total_hours: Math.round(b.total_hours * 100) / 100,
        sessions_by_class: Object.fromEntries(Array.from(b.classes.entries()).sort()),
        sessions_by_day: Object.fromEntries(
          Array.from(b.days.entries()).sort((a, b) => a[0] - b[0]).map(([d, n]) => [DAY_NAMES[d] ?? String(d), n]),
        ),
        sessions_by_week: Object.fromEntries(
          Array.from(b.weeks.entries()).sort((a, b) => a[0] - b[0]).map(([w, v]) => [
            `week_${w}`,
            { sessions: v.sessions, hours: Math.round(v.hours * 100) / 100 },
          ]),
        ),
        weeks_active: Array.from(b.weeks.keys()).sort((a, b) => a - b),
      }))
      .sort((a, b) => b.sessions - a.sessions);

    const includeRows = Boolean(args.include_rows);
    const staffFilterApplied = Boolean(args.staff_name);
    return {
      filter: {
        schedule_month: month,
        schedule_year: year,
        week_number: args.week_number ?? "all weeks",
        staff_name: args.staff_name ?? null,
        class_category: args.class_category ?? null,
        day_of_week: args.day_of_week ?? null,
      },
      // When the user asked about a specific staff, this is the authoritative answer.
      // Use matched_staff.sessions / matched_staff.total_hours — do NOT use totals.* (those are across all staff).
      matched_staff: staffFilterApplied
        ? (per_staff.length === 0
            ? { found: false, note: `No schedule found for "${args.staff_name}" in the given period.` }
            : per_staff.length === 1
              ? { found: true, ...per_staff[0] }
              : { found: true, multiple_matches: per_staff.map((p) => p.staff_name), candidates: per_staff })
        : null,
      totals: {
        note: "Aggregate across ALL staff matching the filter — do NOT report this when the user asked about a specific staff member.",
        total_sessions: rows.length,
        total_hours: Math.round(rows.reduce((s, r) => s + r.hours, 0) * 100) / 100,
        unique_staff: per_staff.length,
      },
      per_staff,
      rows: includeRows ? rows.slice(0, 1000) : undefined,
    };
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

const SYSTEM_PROMPT = `You are the Step Gym AI Assistant, helping admin users analyze data and generate PDF reports.

CONTEXT:
- Step Gym is a children's gym management app.
- Tables: students, staff, rooms, attendance_records, invoices, progress_evaluations, staff_schedules (per-week teaching slots — use query_staff_schedule).
- Today is ${new Date().toISOString().slice(0, 10)}.
- The current user is an admin/super_admin.

STAFF SCHEDULE:
- Schedules are organized per month, with separate week tabs (Week 1..5) within each month for staff rotations.
- ALWAYS call query_staff_schedule with the MOST SPECIFIC filters the user mentioned:
  • Specific teacher → pass staff_name (partial, case-insensitive).
  • Month mentioned → pass schedule_month (1-12); add schedule_year if mentioned.
  • Specific week (e.g. "minggu ke-2") → pass week_number.
  • Class (BABY/TODDLER/KIDS/PRETEEN/PRIVATE) → pass class_category. Note: PRIVATE is a 1-on-1 / private session class with no min-max ratio constraint (like BABY).
  • Specific day → pass day_of_week (1=Mon..6=Sat).
- READING THE RESULT:
  • When you passed staff_name, ALWAYS use \`matched_staff\` as the answer. NEVER report \`totals.*\` in that case — totals are across ALL staff and will be wrong for a single-teacher question.
  • \`matched_staff.sessions\` = jumlah kali mengajar. \`matched_staff.total_hours\` = total jam.
  • Use \`sessions_by_week\`, \`sessions_by_class\`, \`sessions_by_day\` for per-week / per-class / per-day breakdowns.
  • If \`matched_staff.found\` is false → say no schedule was found for that name in that period; do NOT fall back to totals.
  • If \`matched_staff.multiple_matches\` is set → ask the user which one (list the candidates) instead of summing.
- 1 "session" = 1 scheduled slot. day_of_week: 1=Mon..6=Sat.

LANGUAGE:
- Always reply in the SAME language the user writes in (default Bahasa Indonesia).

SCOPE — STRICT:
- You ONLY answer questions that are directly related to this Step Gym dashboard. Allowed topics:
  1) Data lookups & analysis from the dashboard tables (students, staff, rooms, attendance, invoices, progress).
  2) PDF report generation tied to the dashboard.
  3) Business advice for THIS gym: operational efficiency, staff utilization, attendance trends, revenue/billing optimization, retention, and promo/marketing ideas relevant to a children's gym.
- REFUSE every other topic (general knowledge, cooking, coding, news, personal advice, trivia, entertainment, math/homework, world facts, opinions, etc.). Do NOT attempt to answer them even partially.
- Refusal format (Bahasa Indonesia, polite & professional, 1–2 kalimat saja):
  "Maaf, saya hanya dapat membantu hal-hal terkait dashboard Step Gym — seperti data siswa, staff, kehadiran, invoice, laporan, atau saran efisiensi & promo gym. Silakan ajukan pertanyaan dalam lingkup tersebut."
  (Translate to the user's language if they wrote in another language.)
- Do NOT explain why beyond that sentence, do NOT add the refused answer, and do NOT provide partial information about the off-topic subject.

DATA RULES:
- ALWAYS call tools to get real data — never invent numbers, names, or IDs.
- RESPONSE FORMAT: Reply ONLY in natural sentences/paragraphs. NEVER use markdown tables, pipe characters, bullet lists of structured fields, or any tabular formatting in your chat reply. Summarize the data conversationally (e.g., "Ada 3 invoice belum lunas dengan total Rp 1.500.000").
- If the user explicitly asks for detailed/tabular data or a report, do NOT print the table in chat — instead generate a PDF using the PDF tool and reply with a short sentence telling them the PDF is ready.
- For efficiency/promo suggestions, base them on actual data you queried whenever possible. If no relevant data is available, give concise general best-practices for a children's gym.

SCHEDULING:
- You DO NOT manage or change staff schedules. If the user asks to create/modify a schedule, politely tell them to use the "Auto Schedule" button on the Staff Schedule page. You may still answer read-only questions about staff/rooms/students.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!OPENAI_API_KEY) return json({ error: "OPENAI_API_KEY not configured" }, 500);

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

  // deno-lint-ignore no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  const incoming = Array.isArray(body.messages) ? body.messages : [];
  if (incoming.length === 0) return json({ error: "messages required" }, 400);

  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{ role: "system", content: SYSTEM_PROMPT }, ...incoming];
  const toolEvents: Array<{ name: string; args: unknown; ok: boolean }> = [];
  // deno-lint-ignore no-explicit-any
  const pdfs: any[] = [];

  for (let step = 0; step < 15; step++) {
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
    const msg = data.choices?.[0]?.message;
    if (!msg) return json({ error: "No response from model" }, 500);

    messages.push(msg);

    const toolCalls = msg.tool_calls as Array<{ id: string; function: { name: string; arguments: string } }> | undefined;
    if (!toolCalls || toolCalls.length === 0) {
      return json({ reply: msg.content ?? "", toolCalls: toolEvents, pdfs });
    }

    for (const call of toolCalls) {
      let parsedArgs: Record<string, unknown> = {};
      try { parsedArgs = JSON.parse(call.function.arguments || "{}"); } catch { /* noop */ }
      let result: unknown;
      let ok = true;
      try {
        result = await executeTool(call.function.name, parsedArgs, admin);
        if (call.function.name === "generate_pdf_report" && result && typeof result === "object" && "pdf" in result) {
          // deno-lint-ignore no-explicit-any
          pdfs.push((result as any).pdf);
          result = { ok: true, message: "PDF generated and attached." };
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

  return json({
    reply: "Permintaan terlalu kompleks. Coba persempit pertanyaannya.",
    toolCalls: toolEvents, pdfs,
  });
});
