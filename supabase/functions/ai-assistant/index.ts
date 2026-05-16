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

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ---------- Tool definitions ----------
const tools = [
  // ---- existing read tools ----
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
      description: "List staff members. Use this to find staff_id by name.",
      parameters: {
        type: "object",
        properties: {
          role: { type: "string" },
          status: { type: "string", enum: ["active", "inactive"] },
          name: { type: "string", description: "Partial name match" },
          class_category: { type: "string", description: "Filter staff with this class_category" },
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

  // ---- scheduling: read tools ----
  {
    type: "function",
    function: {
      name: "query_staff_schedule",
      description: "List staff_schedules rows (weekly recurring per month). Returns each cell with staff assigned.",
      parameters: {
        type: "object",
        properties: {
          month: { type: "integer", minimum: 1, maximum: 12 },
          year: { type: "integer" },
          day_of_week: { type: "integer", minimum: 0, maximum: 6, description: "1=Mon..6=Sat" },
          class_category: { type: "string", enum: ["BABY", "TODDLER", "KIDS", "PRETEEN"] },
          staff_name: { type: "string" },
        },
        required: ["month", "year"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_room_lessons",
      description: "List room_lessons (one-off lessons on specific dates) with their assigned teacher.",
      parameters: {
        type: "object",
        properties: {
          from_date: { type: "string", description: "YYYY-MM-DD" },
          to_date: { type: "string", description: "YYYY-MM-DD" },
          room_name: { type: "string" },
          staff_name: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 500, default: 200 },
        },
        required: ["from_date", "to_date"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_available_staff",
      description: "Find active staff who are NOT already booked for the given slot. Checks both staff_schedules (recurring weekly) and room_lessons (specific dates).",
      parameters: {
        type: "object",
        properties: {
          start_time: { type: "string", description: "HH:MM[:SS]" },
          end_time: { type: "string" },
          day_of_week: { type: "integer", minimum: 1, maximum: 6, description: "Required when scope=staff_schedule" },
          month: { type: "integer", minimum: 1, maximum: 12 },
          year: { type: "integer" },
          date: { type: "string", description: "YYYY-MM-DD, required when scope=room_lesson" },
          class_category: { type: "string", description: "If provided, only return staff that have this class_category." },
          scope: { type: "string", enum: ["staff_schedule", "room_lesson"], default: "staff_schedule" },
        },
        required: ["start_time", "end_time"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "detect_schedule_conflicts",
      description: "Detect double-booked staff (same staff in 2+ slots at overlapping times). Scope can be staff_schedule (within a month) or room_lessons (within a date range) or both.",
      parameters: {
        type: "object",
        properties: {
          scope: { type: "string", enum: ["staff_schedule", "room_lessons", "both"], default: "both" },
          month: { type: "integer", minimum: 1, maximum: 12 },
          year: { type: "integer" },
          from_date: { type: "string" },
          to_date: { type: "string" },
        },
      },
    },
  },

  // ---- scheduling: form tool ----
  {
    type: "function",
    function: {
      name: "request_schedule_form",
      description:
        "Use this WHENEVER the admin wants to create, plan, or batch-assign teacher schedules and the request is not already fully specified (missing month/class/days/teacher). Returns a structured questionnaire to the UI; the admin will fill it in and submit. After calling this tool, write a short message like 'Silakan isi form berikut.' and STOP — do NOT call propose_changes in the same turn.",
      parameters: { type: "object", properties: {} },
    },
  },

  // ---- scheduling: proposal tools ----
  {
    type: "function",
    function: {
      name: "propose_changes",
      description:
        "Build a proposal of one or more schedule changes the admin should review before saving. Each change must be fully specified. Always use this tool — NEVER claim a change is saved without it. After this tool returns, briefly describe the proposal in plain language; the UI will show Apply/Discard buttons.",
      parameters: {
        type: "object",
        properties: {
          summary: { type: "string", description: "Short human-readable summary of all changes." },
          changes: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              properties: {
                type: {
                  type: "string",
                  enum: [
                    "assign_staff_schedule",
                    "unassign_staff_schedule",
                    "assign_room_lesson",
                    "unassign_room_lesson",
                  ],
                },
                // for staff_schedule
                staff_id: { type: "string" },
                day_of_week: { type: "integer", minimum: 1, maximum: 6 },
                start_time: { type: "string" },
                end_time: { type: "string" },
                class_category: { type: "string", enum: ["BABY", "TODDLER", "KIDS", "PRETEEN"] },
                month: { type: "integer", minimum: 1, maximum: 12 },
                year: { type: "integer" },
                // for room_lesson
                room_lesson_id: { type: "string", description: "id from room_lessons" },
                // for display only
                staff_name: { type: "string" },
                previous_staff_name: { type: "string" },
                label: { type: "string", description: "Human-readable label of the slot/lesson." },
              },
              required: ["type"],
            },
          },
        },
        required: ["summary", "changes"],
      },
    },
  },

  // ---- PDF ----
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

// ---------- Helpers ----------
function timeToMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}
function overlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return timeToMin(aStart) < timeToMin(bEnd) && timeToMin(bStart) < timeToMin(aEnd);
}
function normTime(t: string): string {
  // accept "HH:MM" or "HH:MM:SS" -> return "HH:MM:SS"
  if (!t) return t;
  return t.length === 5 ? `${t}:00` : t;
}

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
    let q = db.from("staff_schedules")
      .select("id, staff_id, day_of_week, start_time, end_time, class_category, event_name, is_time_slot_marker, staff:staff_id(name)")
      .eq("schedule_month", args.month as number)
      .eq("schedule_year", args.year as number);
    if (args.day_of_week !== undefined) q = q.eq("day_of_week", args.day_of_week as number);
    if (args.class_category) q = q.eq("class_category", args.class_category as string);
    const { data, error } = await q;
    if (error) throw error;
    // deno-lint-ignore no-explicit-any
    let rows = (data ?? []).filter((r: any) => r.staff_id && !r.event_name && !r.is_time_slot_marker);
    if (args.staff_name) {
      const needle = String(args.staff_name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.staff?.name?.toLowerCase().includes(needle));
    }
    // deno-lint-ignore no-explicit-any
    const out = rows.map((r: any) => ({
      schedule_id: r.id,
      staff_id: r.staff_id,
      staff_name: r.staff?.name,
      day: DAY_NAMES[r.day_of_week],
      day_of_week: r.day_of_week,
      start_time: r.start_time,
      end_time: r.end_time,
      class_category: r.class_category,
    }));
    return { count: out.length, rows: out };
  }

  if (name === "query_room_lessons") {
    let q = db.from("room_lessons")
      .select("id, lesson_date, start_time, end_time, title, staff_id, rooms:room_id(name), staff:staff_id(name), lessons:lesson_id(name)")
      .gte("lesson_date", args.from_date as string)
      .lte("lesson_date", args.to_date as string)
      .order("lesson_date")
      .limit(limit);
    const { data, error } = await q;
    if (error) throw error;
    let rows = data ?? [];
    if (args.room_name) {
      const needle = String(args.room_name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.rooms?.name?.toLowerCase().includes(needle));
    }
    if (args.staff_name) {
      const needle = String(args.staff_name).toLowerCase();
      // deno-lint-ignore no-explicit-any
      rows = rows.filter((r: any) => r.staff?.name?.toLowerCase().includes(needle));
    }
    // deno-lint-ignore no-explicit-any
    const out = rows.map((r: any) => ({
      room_lesson_id: r.id,
      date: r.lesson_date,
      start_time: r.start_time,
      end_time: r.end_time,
      room: r.rooms?.name,
      lesson: r.lessons?.name ?? r.title,
      staff_id: r.staff_id,
      staff_name: r.staff?.name,
    }));
    return { count: out.length, rows: out };
  }

  if (name === "query_available_staff") {
    const startTime = normTime(String(args.start_time));
    const endTime = normTime(String(args.end_time));
    const scope = (args.scope as string) ?? "staff_schedule";

    // Active staff (optionally filter by class_category)
    let staffQ = db.from("staff").select("id, name, class_category").eq("status", "active");
    if (args.class_category) staffQ = staffQ.contains("class_category", [args.class_category]);
    const { data: staffRows } = await staffQ;
    const allStaff = (staffRows ?? []) as Array<{ id: string; name: string }>;

    const busy = new Set<string>();

    // Check staff_schedules conflicts
    if (args.month && args.year && args.day_of_week !== undefined) {
      const { data: schedRows } = await db.from("staff_schedules")
        .select("staff_id, start_time, end_time")
        .eq("schedule_month", args.month as number)
        .eq("schedule_year", args.year as number)
        .eq("day_of_week", args.day_of_week as number)
        .not("staff_id", "is", null);
      // deno-lint-ignore no-explicit-any
      (schedRows ?? []).forEach((r: any) => {
        if (overlap(startTime, endTime, normTime(r.start_time), normTime(r.end_time))) busy.add(r.staff_id);
      });
    }

    // Check room_lessons for the specific date
    if (args.date) {
      const { data: lessonRows } = await db.from("room_lessons")
        .select("staff_id, start_time, end_time")
        .eq("lesson_date", args.date as string)
        .not("staff_id", "is", null);
      // deno-lint-ignore no-explicit-any
      (lessonRows ?? []).forEach((r: any) => {
        if (overlap(startTime, endTime, normTime(r.start_time), normTime(r.end_time))) busy.add(r.staff_id);
      });
    }

    const available = allStaff.filter((s) => !busy.has(s.id));
    const busyList = allStaff.filter((s) => busy.has(s.id));
    return {
      scope,
      available_count: available.length,
      available,
      busy: busyList,
    };
  }

  if (name === "detect_schedule_conflicts") {
    const scope = (args.scope as string) ?? "both";
    // deno-lint-ignore no-explicit-any
    const conflicts: any[] = [];

    if (scope === "staff_schedule" || scope === "both") {
      if (args.month && args.year) {
        const { data: rows } = await db.from("staff_schedules")
          .select("id, staff_id, day_of_week, start_time, end_time, class_category, staff:staff_id(name)")
          .eq("schedule_month", args.month as number)
          .eq("schedule_year", args.year as number)
          .not("staff_id", "is", null);
        // deno-lint-ignore no-explicit-any
        const byStaffDay = new Map<string, any[]>();
        // deno-lint-ignore no-explicit-any
        (rows ?? []).forEach((r: any) => {
          const k = `${r.staff_id}-${r.day_of_week}`;
          if (!byStaffDay.has(k)) byStaffDay.set(k, []);
          byStaffDay.get(k)!.push(r);
        });
        for (const items of byStaffDay.values()) {
          for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {
              if (overlap(normTime(items[i].start_time), normTime(items[i].end_time), normTime(items[j].start_time), normTime(items[j].end_time))) {
                conflicts.push({
                  type: "staff_schedule",
                  staff_id: items[i].staff_id,
                  staff_name: items[i].staff?.name,
                  day: DAY_NAMES[items[i].day_of_week],
                  day_of_week: items[i].day_of_week,
                  slots: [
                    { schedule_id: items[i].id, start_time: items[i].start_time, end_time: items[i].end_time, class_category: items[i].class_category },
                    { schedule_id: items[j].id, start_time: items[j].start_time, end_time: items[j].end_time, class_category: items[j].class_category },
                  ],
                });
              }
            }
          }
        }
      }
    }

    if (scope === "room_lessons" || scope === "both") {
      if (args.from_date && args.to_date) {
        const { data: rows } = await db.from("room_lessons")
          .select("id, staff_id, lesson_date, start_time, end_time, rooms:room_id(name), staff:staff_id(name)")
          .gte("lesson_date", args.from_date as string)
          .lte("lesson_date", args.to_date as string)
          .not("staff_id", "is", null);
        // deno-lint-ignore no-explicit-any
        const byStaffDate = new Map<string, any[]>();
        // deno-lint-ignore no-explicit-any
        (rows ?? []).forEach((r: any) => {
          const k = `${r.staff_id}-${r.lesson_date}`;
          if (!byStaffDate.has(k)) byStaffDate.set(k, []);
          byStaffDate.get(k)!.push(r);
        });
        for (const items of byStaffDate.values()) {
          for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {
              if (overlap(normTime(items[i].start_time), normTime(items[i].end_time), normTime(items[j].start_time), normTime(items[j].end_time))) {
                conflicts.push({
                  type: "room_lesson",
                  staff_id: items[i].staff_id,
                  staff_name: items[i].staff?.name,
                  date: items[i].lesson_date,
                  lessons: [
                    { room_lesson_id: items[i].id, room: items[i].rooms?.name, start_time: items[i].start_time, end_time: items[i].end_time },
                    { room_lesson_id: items[j].id, room: items[j].rooms?.name, start_time: items[j].start_time, end_time: items[j].end_time },
                  ],
                });
              }
            }
          }
        }
      }
    }

    return { conflict_count: conflicts.length, conflicts };
  }

  if (name === "propose_changes") {
    // Just echo back. The server will collect this and surface to the client.
    return { ok: true, message: "Proposal staged. Awaiting admin confirmation via the UI." };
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

async function buildScheduleForm(db: any) {
  const { data: staffRows } = await db
    .from("staff")
    .select("id, name, class_category")
    .eq("status", "active")
    .eq("role", "teacher")
    .order("name");
  const teachers = (staffRows ?? []).map((s: any) => ({ value: s.id, label: s.name }));
  const now = new Date();
  const thisMY = `${now.getMonth() + 1}/${now.getFullYear()}`;
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const nextMY = `${next.getMonth() + 1}/${next.getFullYear()}`;
  return {
    id: crypto.randomUUID(),
    title: "Buat Jadwal Teacher",
    questions: [
      {
        id: "period",
        label: "Bulan & tahun jadwal?",
        type: "single_choice",
        required: true,
        options: [
          { value: thisMY, label: `Bulan ini (${thisMY})` },
          { value: nextMY, label: `Bulan depan (${nextMY})` },
        ],
        allowOther: true,
        otherPlaceholder: "MM/YYYY (mis. 3/2026)",
      },
      {
        id: "class_category",
        label: "Class category?",
        type: "single_choice",
        required: true,
        options: [
          { value: "BABY", label: "BABY" },
          { value: "TODDLER", label: "TODDLER" },
          { value: "KIDS", label: "KIDS" },
          { value: "PRETEEN", label: "PRETEEN" },
          { value: "ALL", label: "Semua" },
        ],
      },
      {
        id: "days",
        label: "Hari mana saja?",
        type: "multi_choice",
        required: true,
        options: [
          { value: "1", label: "Senin" },
          { value: "2", label: "Selasa" },
          { value: "3", label: "Rabu" },
          { value: "4", label: "Kamis" },
          { value: "5", label: "Jumat" },
          { value: "6", label: "Sabtu" },
        ],
      },
      {
        id: "teacher",
        label: "Teacher yang dijadwalkan?",
        type: "single_choice",
        required: true,
        options: [
          { value: "AUTO", label: "Auto-assign (AI pilih yang tersedia)" },
          ...teachers,
        ],
        allowOther: true,
        otherPlaceholder: "Nama teacher lain",
      },
      {
        id: "notes",
        label: "Catatan tambahan (opsional)",
        type: "text",
        required: false,
        placeholder: "mis. jam 9–10 saja, hindari pagi, dll.",
      },
    ],
  };
}

const SYSTEM_PROMPT = `You are the Step Gym AI Assistant, helping admin users analyze data, generate PDF reports, and manage scheduling for teachers.

CONTEXT:
- Step Gym is a children's gym management app.
- Tables: students, staff, rooms, attendance_records, invoices, progress_evaluations, staff_schedules, room_lessons.
- Two scheduling models:
  1. staff_schedules — recurring weekly slots per month (day_of_week 1=Mon..6=Sat, with start_time/end_time/class_category in BABY|TODDLER|KIDS|PRETEEN, plus schedule_month + schedule_year).
  2. room_lessons — one-off lessons on a specific lesson_date with a single staff_id (the teacher).
- Today is ${new Date().toISOString().slice(0, 10)}.
- The current user is an admin/super_admin.

CONTEXT:
- Step Gym is a children's gym management app.
- Tables: students, staff, rooms, attendance_records, invoices, progress_evaluations, staff_schedules, room_lessons.
- Two scheduling models:
  1. staff_schedules — recurring weekly slots per month (day_of_week 1=Mon..6=Sat, with start_time/end_time/class_category in BABY|TODDLER|KIDS|PRETEEN, plus schedule_month + schedule_year).
  2. room_lessons — one-off lessons on a specific lesson_date with a single staff_id (the teacher).
- Today is ${new Date().toISOString().slice(0, 10)}.
- The current user is an admin/super_admin.

LANGUAGE:
- Always reply in the SAME language the user writes in (default Bahasa Indonesia).

DATA RULES:
- ALWAYS call tools to get real data — never invent numbers, names, or IDs.
- To find a staff_id by name, call query_staff with the name filter first.
- Render small tabular results as markdown tables; for large results, summarize and offer a PDF.

SCHEDULING RULES (IMPORTANT):
- When the admin asks to CREATE / PLAN / BATCH-ASSIGN / "bantu jadwalkan" a schedule and the request is NOT already fully specified (single named teacher + single slot + class + date), you MUST invoke the request_schedule_form tool. This is mandatory — do NOT skip the tool and reply with text only; the UI will not show any form unless this tool is called. After the tool returns, write exactly: "Silakan isi form di bawah." and stop.
- Only call propose_changes once the admin has submitted the form (a user message tagged [SCHEDULE FORM SUBMITTED] will appear) OR when the original request is unambiguous (a single specific slot with named teacher, time, class).
- EFFICIENCY: Make at most ~15 tool calls per turn. Batch your reads: call query_staff_schedule ONCE for the whole month, query_room_lessons ONCE for the date range, query_staff ONCE. Do NOT call query_available_staff per-day-per-slot in a loop. If the form requests AUTO across many days/classes, propose a SAMPLE plan (1–2 representative days per class) and ask the admin to confirm before expanding to the full month.
- To create or change a schedule, ALWAYS use propose_changes — NEVER claim a change is saved before the admin clicks Apply in the UI.
- Before proposing, verify availability with query_available_staff and read the existing slot with query_staff_schedule or query_room_lessons.
- If no staff is available for the requested slot, explain why (cite which staff are busy and where), and offer concrete alternatives (other staff, other times).
- Conflict scope (a "conflict" = same staff in 2+ slots that overlap in time):
  * staff_schedules: same staff_id + same day_of_week + overlapping time within the same month/year.
  * room_lessons: same staff_id + same lesson_date + overlapping time.
- When detect_schedule_conflicts returns conflicts, REPORT them first, then ask the admin whether to auto-fix. If they agree, find a replacement teacher with query_available_staff and propose a swap (unassign + assign, or assign_room_lesson with new staff_id) via propose_changes.
- propose_changes.changes items must be fully specified — include staff_id, day_of_week, start_time, end_time, class_category, month, year (for staff_schedule changes) or room_lesson_id, staff_id (for room_lesson changes). Also include staff_name and a label for display.
- After calling propose_changes, write a brief natural-language summary of what will change. The UI will render Apply/Discard buttons automatically.`;

// ---------- Apply proposal ----------
interface ChangeItem {
  type: "assign_staff_schedule" | "unassign_staff_schedule" | "assign_room_lesson" | "unassign_room_lesson";
  staff_id?: string;
  day_of_week?: number;
  start_time?: string;
  end_time?: string;
  class_category?: string;
  month?: number;
  year?: number;
  room_lesson_id?: string;
  staff_name?: string;
  label?: string;
}

// deno-lint-ignore no-explicit-any
async function applyProposal(proposal: { changes: ChangeItem[] }, db: any) {
  const results: Array<{ ok: boolean; change: ChangeItem; error?: string }> = [];
  for (const c of proposal.changes) {
    try {
      if (c.type === "assign_staff_schedule") {
        if (!c.staff_id || !c.day_of_week || !c.start_time || !c.end_time || !c.class_category || !c.month || !c.year) {
          throw new Error("Missing required fields for assign_staff_schedule");
        }
        const { error } = await db.from("staff_schedules").insert({
          staff_id: c.staff_id,
          day_of_week: c.day_of_week,
          start_time: normTime(c.start_time),
          end_time: normTime(c.end_time),
          class_category: c.class_category,
          schedule_month: c.month,
          schedule_year: c.year,
        });
        if (error) throw error;
      } else if (c.type === "unassign_staff_schedule") {
        if (!c.staff_id || !c.day_of_week || !c.start_time || !c.end_time || !c.class_category || !c.month || !c.year) {
          throw new Error("Missing required fields for unassign_staff_schedule");
        }
        const { error } = await db.from("staff_schedules").delete()
          .eq("staff_id", c.staff_id)
          .eq("day_of_week", c.day_of_week)
          .eq("start_time", normTime(c.start_time))
          .eq("end_time", normTime(c.end_time))
          .eq("class_category", c.class_category)
          .eq("schedule_month", c.month)
          .eq("schedule_year", c.year);
        if (error) throw error;
      } else if (c.type === "assign_room_lesson") {
        if (!c.room_lesson_id || !c.staff_id) throw new Error("Missing room_lesson_id or staff_id");
        const { error } = await db.from("room_lessons").update({ staff_id: c.staff_id }).eq("id", c.room_lesson_id);
        if (error) throw error;
      } else if (c.type === "unassign_room_lesson") {
        if (!c.room_lesson_id) throw new Error("Missing room_lesson_id");
        const { error } = await db.from("room_lessons").update({ staff_id: null }).eq("id", c.room_lesson_id);
        if (error) throw error;
      } else {
        throw new Error(`Unknown change type: ${c.type}`);
      }
      results.push({ ok: true, change: c });
    } catch (e) {
      results.push({ ok: false, change: c, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return results;
}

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

  // ---- Apply branch ----
  if (body?.action === "apply") {
    const proposal = body.proposal;
    if (!proposal || !Array.isArray(proposal.changes)) {
      return json({ error: "Invalid proposal" }, 400);
    }
    const results = await applyProposal(proposal, admin);
    const okCount = results.filter((r) => r.ok).length;
    return json({
      ok: okCount === results.length,
      applied: okCount,
      total: results.length,
      results,
    });
  }

  // ---- Chat branch ----
  const incoming = Array.isArray(body.messages) ? body.messages : [];
  if (incoming.length === 0) return json({ error: "messages required" }, 400);

  // deno-lint-ignore no-explicit-any
  const messages: any[] = [{ role: "system", content: SYSTEM_PROMPT }, ...incoming];
  const toolEvents: Array<{ name: string; args: unknown; ok: boolean }> = [];
  // deno-lint-ignore no-explicit-any
  const pdfs: any[] = [];
  // deno-lint-ignore no-explicit-any
  const proposals: any[] = [];
  // deno-lint-ignore no-explicit-any
  const forms: any[] = [];

  for (let step = 0; step < 25; step++) {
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
      console.log("[ai-assistant] reply done. forms:", forms.length, "proposals:", proposals.length, "tools:", toolEvents.map(t=>t.name).join(","));
      return json({ reply: msg.content ?? "", toolCalls: toolEvents, pdfs, proposals, forms });
    }

    for (const call of toolCalls) {
      let parsedArgs: Record<string, unknown> = {};
      try { parsedArgs = JSON.parse(call.function.arguments || "{}"); } catch { /* noop */ }
      console.log("[ai-assistant] tool call:", call.function.name);
      let result: unknown;
      let ok = true;
      try {
        if (call.function.name === "request_schedule_form") {
          const form = await buildScheduleForm(admin);
          forms.push(form);
          console.log("[ai-assistant] form built with", form.questions.length, "questions");
          result = { ok: true, message: "Form sent to UI. Wait for user to submit before proposing changes." };
        } else {
          result = await executeTool(call.function.name, parsedArgs, admin);
        }
        if (call.function.name === "generate_pdf_report" && result && typeof result === "object" && "pdf" in result) {
          // deno-lint-ignore no-explicit-any
          pdfs.push((result as any).pdf);
          result = { ok: true, message: "PDF generated and attached." };
        }
        if (call.function.name === "propose_changes") {
          proposals.push({
            id: crypto.randomUUID(),
            summary: parsedArgs.summary,
            changes: parsedArgs.changes,
          });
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
    reply: "Permintaan terlalu kompleks untuk satu langkah. Coba persempit: pilih 1 class category dan beberapa hari saja, lalu ulangi.",
    toolCalls: toolEvents, pdfs, proposals, forms,
  });
});
