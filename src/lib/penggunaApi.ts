import { supabase } from "@/integrations/supabase/client";
import { isMissingTableError } from "@/lib/wilayahCabang";
import { ageFromDob, mapChildStatus, normalizeReferralCode, PARENT_DASHBOARD_LIVE_SQL_FILE, PARENT_FAMILY_SQL_FILE, PARENT_PROGRAMS_SQL_FILE, PARENT_SESSIONS_SQL_FILE, PARENT_SESSION_KEY, type ChildFormDraft, type ParentFormDraft } from "@/lib/pengguna";
import type {
  Branch,
  BranchClass,
  CurriculumLevel,
  CurriculumLevelVersion,
  CurriculumProgram,
  CurriculumStage,
  Invoice,
  MakeupCredit,
  ParentReferralRedemption,
  ParentRelationship,
  ParentUser,
  ParentUserAuditLog,
  ParentUserStudent,
  ParentUserStatus,
  Room,
  Student,
  StudentCareNotes,
  StudentPackageBalance,
  StudentPickupContact,
  StudentSchedule,
} from "@/types/database";

type Actor = { id: string; name: string };

function fromParents() {
  return supabase.from("parent_users" as never);
}
function fromLinks() {
  return supabase.from("parent_user_students" as never);
}
function fromPickup() {
  return supabase.from("student_pickup_contacts" as never);
}
function fromCare() {
  return supabase.from("student_care_notes" as never);
}
function fromAudit() {
  return supabase.from("parent_user_audit_log" as never);
}
function fromRedemptions() {
  return supabase.from("parent_referral_redemptions" as never);
}

export type LinkedChild = {
  link: ParentUserStudent;
  student: Student;
  programName: string | null;
  levelId: string | null;
  levelName: string | null;
  stageName: string | null;
  branchId: string | null;
  branchName: string | null;
  nextSchedule: string | null;
};

export type ParentListRow = {
  parent: ParentUser;
  children: LinkedChild[];
  unpaidCount: number;
  unpaidAmount: number;
  activeProgramLabel: string;
};

export type PenggunaStats = {
  parents: number;
  children: number;
  activeProgram: number;
  unpaidInvoices: number;
};

export type LevelOption = {
  id: string;
  programId: string;
  name: string;
  isActive: boolean;
  versionId: string | null;
  ageMinMonths: number | null;
  ageMaxMonths: number | null;
  capacity: number | null;
  enrollmentCount: number;
  stageName: string | null;
};

async function insertAudit(parentId: string, action: string, detail: string, actor: Actor) {
  await fromAudit().insert({
    parent_user_id: parentId,
    action,
    detail,
    actor_id: actor.id,
    actor_name: actor.name,
  } as never);
}

export async function loadPenggunaLookups() {
  const [rooms, branches, classes, programs, levels, versions, stages] = await Promise.all([
    supabase.from("rooms").select("*").order("name"),
    supabase.from("branches").select("*").eq("is_active", true).order("name"),
    supabase.from("branch_classes").select("*"),
    supabase.from("curriculum_programs").select("*").eq("is_active", true).order("name"),
    supabase.from("curriculum_levels").select("*").order("sort_order"),
    supabase.from("curriculum_level_versions").select("*").order("effective_from", { ascending: false }),
    supabase.from("curriculum_stages").select("*"),
  ]);

  const enrollmentRes = await supabase.from("curriculum_level_enrollments").select("level_id, status");
  const enrollCount: Record<string, number> = {};
  for (const row of (enrollmentRes.data ?? []) as { level_id: string; status: string }[]) {
    if (row.status !== "active") continue;
    enrollCount[row.level_id] = (enrollCount[row.level_id] ?? 0) + 1;
  }

  const latestVersion = new Map<string, CurriculumLevelVersion>();
  for (const row of (versions.data ?? []) as CurriculumLevelVersion[]) {
    if (!latestVersion.has(row.level_id)) latestVersion.set(row.level_id, row);
  }
  const stageMap = new Map(((stages.error && isMissingTableError(stages.error) ? [] : (stages.data ?? [])) as CurriculumStage[]).map((stage) => [stage.id, stage.name]));

  const levelOptions: LevelOption[] = ((levels.data ?? []) as CurriculumLevel[]).map((level) => {
    const version = latestVersion.get(level.id);
    return {
      id: level.id,
      programId: level.program_id,
      name: level.name,
      isActive: level.is_active,
      versionId: version?.id ?? null,
      ageMinMonths: version?.age_min_months ?? null,
      ageMaxMonths: version?.age_max_months ?? null,
      capacity: version?.capacity ?? null,
      enrollmentCount: enrollCount[level.id] ?? 0,
      stageName: version?.stage_id ? stageMap.get(version.stage_id) ?? null : null,
    };
  });

  return {
    rooms: (rooms.data ?? []) as Room[],
    branches: (branches.error && isMissingTableError(branches.error) ? [] : (branches.data ?? [])) as Branch[],
    classes: (classes.error && isMissingTableError(classes.error) ? [] : (classes.data ?? [])) as BranchClass[],
    programs: (programs.error && isMissingTableError(programs.error) ? [] : (programs.data ?? [])) as CurriculumProgram[],
    levels: levelOptions,
  };
}

function branchForRoom(
  roomId: string | null,
  classes: BranchClass[],
  branches: Branch[],
) {
  if (!roomId) return { id: null as string | null, name: null as string | null };
  const cls = classes.find((item) => item.room_id === roomId);
  if (!cls) return { id: null as string | null, name: null as string | null };
  const branch = branches.find((item) => item.id === cls.branch_id);
  return { id: branch?.id ?? cls.branch_id, name: branch?.name ?? null };
}

export async function loadPenggunaList(): Promise<{
  rows: ParentListRow[];
  stats: PenggunaStats;
  missingTables: boolean;
}> {
  const empty = {
    rows: [] as ParentListRow[],
    stats: { parents: 0, children: 0, activeProgram: 0, unpaidInvoices: 0 },
    missingTables: false,
  };

  const parentRes = await fromParents().select("*").order("created_at", { ascending: false });
  if (isMissingTableError(parentRes.error)) return { ...empty, missingTables: true };
  if (parentRes.error) throw parentRes.error;

  const parents = (parentRes.data ?? []) as ParentUser[];
  const linkRes = await fromLinks().select("*");
  if (linkRes.error && !isMissingTableError(linkRes.error)) throw linkRes.error;
  const links = (linkRes.data ?? []) as ParentUserStudent[];
  const studentIds = [...new Set(links.map((link) => link.student_id))];

  let students: Student[] = [];
  let enrollments: { student_id: string; status: string; level_id: string }[] = [];
  let invoices: Pick<Invoice, "id" | "student_id" | "status" | "total_amount" | "paid_amount">[] = [];
  let levels: CurriculumLevel[] = [];
  let programs: CurriculumProgram[] = [];
  let rooms: Room[] = [];
  let branches: Branch[] = [];
  let classes: BranchClass[] = [];
  let schedules: StudentSchedule[] = [];

  if (studentIds.length > 0) {
    const [sRes, eRes, iRes, lRes, pRes, rRes, bRes, cRes, schRes] = await Promise.all([
      supabase.from("students").select("*").in("id", studentIds),
      supabase.from("curriculum_level_enrollments").select("student_id, status, level_id").in("student_id", studentIds),
      supabase.from("invoices").select("id, student_id, status, total_amount, paid_amount").in("student_id", studentIds),
      supabase.from("curriculum_levels").select("*"),
      supabase.from("curriculum_programs").select("*"),
      supabase.from("rooms").select("*"),
      supabase.from("branches").select("*"),
      supabase.from("branch_classes").select("*"),
      supabase.from("student_schedules").select("*").eq("is_active", true).in("student_id", studentIds),
    ]);
    students = (sRes.data ?? []) as Student[];
    enrollments = (eRes.error && isMissingTableError(eRes.error) ? [] : (eRes.data ?? [])) as typeof enrollments;
    invoices = (iRes.data ?? []) as typeof invoices;
    levels = (lRes.error && isMissingTableError(lRes.error) ? [] : (lRes.data ?? [])) as CurriculumLevel[];
    programs = (pRes.error && isMissingTableError(pRes.error) ? [] : (pRes.data ?? [])) as CurriculumProgram[];
    rooms = (rRes.data ?? []) as Room[];
    branches = (bRes.error && isMissingTableError(bRes.error) ? [] : (bRes.data ?? [])) as Branch[];
    classes = (cRes.error && isMissingTableError(cRes.error) ? [] : (cRes.data ?? [])) as BranchClass[];
    schedules = (schRes.data ?? []) as StudentSchedule[];
  }

  const studentMap = new Map(students.map((student) => [student.id, student]));
  const levelMap = new Map(levels.map((level) => [level.id, level]));
  const programMap = new Map(programs.map((program) => [program.id, program]));
  const roomMap = new Map(rooms.map((room) => [room.id, { ...room }]));

  const childrenByParent = new Map<string, LinkedChild[]>();
  for (const link of links) {
    const student = studentMap.get(link.student_id);
    if (!student) continue;
    const activeEnroll = enrollments.find((row) => row.student_id === student.id && row.status === "active");
    const level = activeEnroll ? levelMap.get(activeEnroll.level_id) : undefined;
    const program = level ? programMap.get(level.program_id) : undefined;
    const list = childrenByParent.get(link.parent_user_id) ?? [];
    const next = schedules.find((row) => row.student_id === student.id);
    const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const branch = branchForRoom(student.room_id, classes, branches);
    list.push({
      link,
      student: { ...student, room: student.room_id ? roomMap.get(student.room_id) : undefined },
      programName: program?.name ?? null,
      levelId: level?.id ?? null,
      levelName: level?.name ?? null,
      stageName: null,
      branchId: branch.id,
      branchName: branch.name,
      nextSchedule: next ? `${days[next.day_of_week] ?? ""} ${String(next.start_time).slice(0, 5)}` : null,
    });
    childrenByParent.set(link.parent_user_id, list);
  }

  const rows: ParentListRow[] = parents.map((parent) => {
    const children = childrenByParent.get(parent.id) ?? [];
    const ids = children.map((child) => child.student.id);
    const unpaid = invoices.filter((inv) => ids.includes(inv.student_id) && (inv.status === "due" || inv.status === "overdue"));
    const programs = [...new Set(children.map((child) => [child.programName, child.levelName].filter(Boolean).join(" · ")).filter(Boolean))];
    return {
      parent,
      children,
      unpaidCount: unpaid.length,
      unpaidAmount: unpaid.reduce((sum, inv) => sum + Number(inv.total_amount) - Number(inv.paid_amount), 0),
      activeProgramLabel: programs[0] || "—",
    };
  });

  const allChildIds = new Set(links.map((link) => link.student_id));
  const activeProgram = new Set(
    enrollments.filter((row) => row.status === "active" && allChildIds.has(row.student_id)).map((row) => row.student_id),
  );

  return {
    missingTables: false,
    rows,
    stats: {
      parents: parents.length,
      children: allChildIds.size,
      activeProgram: activeProgram.size,
      unpaidInvoices: invoices.filter((inv) => allChildIds.has(inv.student_id) && (inv.status === "due" || inv.status === "overdue")).length,
    },
  };
}

export async function createParentUser(draft: ParentFormDraft, actor: Actor) {
  const { data, error } = await fromParents()
    .insert({
      name: draft.name.trim(),
      email: draft.email.trim() || null,
      phone: draft.phone.trim() || null,
      address: draft.address.trim() || null,
      status: draft.status,
      internal_notes: draft.internalNotes.trim() || null,
      created_by: actor.id,
      created_by_name: actor.name,
    } as never)
    .select("*")
    .single();
  if (error) throw error;
  const parent = data as ParentUser;
  await setParentPassword(parent.id, draft.password);
  await insertAudit(parent.id, "buat_akun", "Akun orang tua dibuat", actor);
  return parent;
}

async function setParentPassword(id: string, password: string) {
  const { error } = await supabase.rpc("parent_users_set_password" as never, {
    p_id: id,
    p_password: password.trim(),
  } as never);
  if (error) throw error;
}

export async function updateParentUser(id: string, draft: ParentFormDraft, actor: Actor) {
  const { error } = await fromParents()
    .update({
      name: draft.name.trim(),
      email: draft.email.trim() || null,
      phone: draft.phone.trim() || null,
      address: draft.address.trim() || null,
      status: draft.status,
      internal_notes: draft.internalNotes.trim() || null,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", id);
  if (error) throw error;
  if (draft.password.trim()) {
    await setParentPassword(id, draft.password);
    await insertAudit(id, "ubah_password", "Password Parent App diperbarui", actor);
  }
  await insertAudit(id, "ubah_profil", "Data kontak/akun diperbarui", actor);
}

export type ParentAppSession = {
  id: string;
  parent_code: string;
  name: string;
  email: string | null;
  phone: string | null;
};

export async function parentAppSignIn(login: string, password: string): Promise<ParentAppSession> {
  const { data, error } = await supabase.rpc("parent_app_sign_in" as never, {
    p_login: login.trim(),
    p_password: password,
  } as never);
  if (error) throw error;
  const row = data as ParentAppSession | null;
  if (!row?.id) throw new Error("Email/telepon atau password salah.");
  return row;
}

export function readParentSession(): ParentAppSession | null {
  try {
    const raw = localStorage.getItem(PARENT_SESSION_KEY);
    if (!raw) return null;
    const row = JSON.parse(raw) as ParentAppSession;
    if (!row?.id || !row.parent_code) return null;
    return row;
  } catch {
    localStorage.removeItem(PARENT_SESSION_KEY);
    return null;
  }
}

export type ParentCheckinQr = {
  id: string;
  token: string;
  qr_payload: string;
  expires_at: string;
  child_name: string | null;
  child_first_name: string | null;
  class_name: string | null;
  session_time: string | null;
  pickup_name: string | null;
  parent_name: string;
  parent_code: string;
};

export async function issueParentCheckinQr(
  parentId: string,
  parentCode: string,
  opts?: {
    /** Anak yang sedang dipilih di layar. Tanpa ini, server memakai anak utama. */
    studentId?: string | null;
    pickupId?: string | null;
    /** Boleh jatuh ke fungsi lama (anak utama) bila fungsi baru belum ada. Aman hanya bila akun punya satu anak. */
    allowLegacyFallback?: boolean;
  },
): Promise<ParentCheckinQr> {
  let res: { data: unknown; error: { message?: string } | null } | null = null;
  if (opts?.studentId) {
    res = (await supabase.rpc("parent_app_issue_checkin_qr_for" as never, {
      p_parent_id: parentId,
      p_parent_code: parentCode,
      p_student_id: opts.studentId,
      p_pickup_id: opts.pickupId ?? null,
    } as never)) as unknown as typeof res;
    const missing = /parent_app_issue_checkin_qr_for|Could not find the function|schema cache/i.test(res?.error?.message ?? "");
    if (res?.error && missing) {
      if (!opts.allowLegacyFallback) {
        throw new Error(`Jalankan file SQL supabase/manual/${PARENT_DASHBOARD_LIVE_SQL_FILE} di Supabase, lalu muat ulang halaman.`);
      }
      res = null;
    }
  }
  if (!res) {
    res = (await supabase.rpc("parent_app_issue_checkin_qr" as never, {
      p_parent_id: parentId,
      p_parent_code: parentCode,
    } as never)) as unknown as typeof res;
  }
  const { data, error } = res!;
  if (error) throw error;
  const row = data as ParentCheckinQr | null;
  if (!row?.qr_payload) throw new Error("Gagal membuat QR check-in.");
  return row;
}

function parentRpcMessage(err: unknown, fallback: string) {
  const message = (err as { message?: string })?.message || fallback;
  if (/parent_app_list_session_board|parent_app_rate_session|parent_app_list_packages|parent_app_book_package|parent_session_ratings/i.test(message)) {
    return `Jalankan file SQL supabase/manual/${PARENT_DASHBOARD_LIVE_SQL_FILE} di Supabase, lalu muat ulang halaman.`;
  }
  if (/parent_app_list_weekly_sessions|parent_app_session_detail|parent_app_request_makeup|parent_makeup_requests|parent_app_request_leave|parent_leave_requests/i.test(message)) {
    return `Jalankan file SQL ${PARENT_SESSIONS_SQL_FILE} (atau supabase/manual/${PARENT_DASHBOARD_LIVE_SQL_FILE}) di Supabase, lalu muat ulang halaman.`;
  }
  if (/parent_app_list_programs_and_invoices/i.test(message) || /package_program_levels/i.test(message)) {
    return `Jalankan file SQL ${PARENT_PROGRAMS_SQL_FILE} (atau supabase/manual/${PARENT_DASHBOARD_LIVE_SQL_FILE}) di Supabase, lalu muat ulang halaman.`;
  }
  if (/parent_app_list_coach_reports/i.test(message)) {
    return "Jalankan file SQL supabase/manual/parent_app_coach_reports.sql di Supabase, lalu muat ulang halaman.";
  }
  if (/does not exist|schema cache|Could not find the function|parent_app_list_family|parent_app_save_child|parent_app_sign_in/i.test(message)) {
    return `Jalankan file SQL supabase/manual/${PARENT_DASHBOARD_LIVE_SQL_FILE} di Supabase, lalu muat ulang halaman.`;
  }
  return message;
}

export type ParentAppPickup = {
  id: string;
  student_id: string;
  name: string;
  relationship: string;
  contact: string | null;
  sort_order: number;
};

export type ParentAppChild = {
  id: string;
  student_name: string;
  preferred_name: string | null;
  gender: "male" | "female" | null;
  date_of_birth: string | null;
  status: "active" | "inactive" | "on_hold";
  admission_number: string | null;
  photo_url: string | null;
  room_id: string | null;
  room_name: string | null;
  relationship: ParentRelationship;
  pickups: ParentAppPickup[];
};

export type ParentAppProgramItem = {
  program_name: string;
  level_name: string;
};

export type ParentAppPackageItem = {
  id: string;
  package_id: string;
  package_name: string;
  remaining_credits: number;
  credits_granted: number;
  expires_at: string | null;
  status: string;
  programs: ParentAppProgramItem[];
};

export type ParentAppEnrollmentItem = {
  id: string;
  program_name: string;
  level_name: string;
  status: string;
  started_at: string;
};

export type ParentAppChildProgram = {
  id: string;
  student_name: string;
  preferred_name: string | null;
  packages: ParentAppPackageItem[];
  enrollments: ParentAppEnrollmentItem[];
};

export type ParentAppInvoiceItem = {
  id: string;
  invoice_number: string;
  student_id: string;
  student_name: string;
  package_label: string;
  due_date: string;
  created_date: string;
  total_amount: number;
  paid_amount: number;
  status: string;
};

export type ParentAppWeeklySession = {
  slot_id: string;
  session_id: string | null;
  student_id: string;
  student_name: string;
  session_date: string;
  day_of_week: number;
  day_name: string;
  start_time: string;
  end_time: string;
  program_id: string;
  program_name: string;
  level_id: string;
  level_name: string;
  room_name: string | null;
  status: string;
  makeup_status: string | null;
};

export type ParentAppWeeklyChild = {
  id: string;
  student_name: string;
  preferred_name: string | null;
  sessions: ParentAppWeeklySession[];
};

export type ParentAppLpSlot = {
  slot_key: string;
  name: string;
  duration_min: number;
};

export type ParentAppSessionDetail = {
  session: ParentAppWeeklySession & { cancel_reason?: string | null };
  lp: {
    week_id: string;
    week_index: number;
    week_title: string | null;
    monday_date: string;
    slots: ParentAppLpSlot[];
  } | null;
};

export async function listParentWeeklySessions(
  parentId: string,
  parentCode: string,
  weekStart: string,
): Promise<{ week_start: string; week_end: string; children: ParentAppWeeklyChild[] }> {
  const { data, error } = await supabase.rpc("parent_app_list_weekly_sessions" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_week_start: weekStart,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat jadwal sesi."));
  const row = data as { week_start?: string; week_end?: string; children?: ParentAppWeeklyChild[] } | null;
  return {
    week_start: (row?.week_start ?? weekStart).slice(0, 10),
    week_end: (row?.week_end ?? weekStart).slice(0, 10),
    children: (row?.children ?? []).map((child) => ({
      ...child,
      sessions: (child.sessions ?? []).map((item) => ({
        ...item,
        session_date: String(item.session_date).slice(0, 10),
        start_time: String(item.start_time ?? "").slice(0, 5),
        end_time: String(item.end_time ?? "").slice(0, 5),
      })),
    })),
  };
}

export async function getParentSessionDetail(
  parentId: string,
  parentCode: string,
  studentId: string,
  slotId: string,
  sessionDate: string,
): Promise<ParentAppSessionDetail> {
  const { data, error } = await supabase.rpc("parent_app_session_detail" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_student_id: studentId,
    p_slot_id: slotId,
    p_session_date: sessionDate,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat detail sesi."));
  const row = data as ParentAppSessionDetail | null;
  if (!row?.session) throw new Error("Sesi tidak ditemukan.");
  return {
    session: {
      ...row.session,
      session_date: String(row.session.session_date).slice(0, 10),
      start_time: String(row.session.start_time ?? "").slice(0, 5),
      end_time: String(row.session.end_time ?? "").slice(0, 5),
    },
    lp: row.lp
      ? {
          ...row.lp,
          monday_date: String(row.lp.monday_date).slice(0, 10),
          slots: row.lp.slots ?? [],
        }
      : null,
  };
}

export async function requestParentMakeup(
  parentId: string,
  parentCode: string,
  studentId: string,
  slotId: string,
  sessionDate: string,
  note?: string,
) {
  const { data, error } = await supabase.rpc("parent_app_request_makeup" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_student_id: studentId,
    p_slot_id: slotId,
    p_session_date: sessionDate,
    p_note: note ?? "Pengajuan makeup dari Parent App",
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal mengajukan makeup."));
  return data as { id: string; status: string; already: boolean };
}

/** Pengajuan izin sesi (supabase/manual/parent_app_leave_requests.sql). */
export async function requestParentLeave(input: {
  parentId: string;
  parentCode: string;
  studentId: string;
  slotId: string;
  sessionDate: string;
  reason: string;
  note?: string;
}) {
  const { data, error } = await supabase.rpc("parent_app_request_leave" as never, {
    p_parent_id: input.parentId,
    p_parent_code: input.parentCode,
    p_student_id: input.studentId,
    p_slot_id: input.slotId,
    p_session_date: input.sessionDate,
    p_reason: input.reason,
    p_note: input.note ?? null,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal mengajukan izin."));
  return data as {
    id: string;
    status: string;
    already: boolean;
    created_at?: string;
    reason?: string;
    session_date?: string;
    program_name?: string | null;
    level_name?: string | null;
    topic?: string | null;
  };
}

export async function listParentProgramsAndInvoices(parentId: string, parentCode: string): Promise<{
  children: ParentAppChildProgram[];
  invoices: ParentAppInvoiceItem[];
}> {
  const { data, error } = await supabase.rpc("parent_app_list_programs_and_invoices" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat program dan tagihan."));
  const row = data as { children?: ParentAppChildProgram[]; invoices?: ParentAppInvoiceItem[] } | null;
  return {
    children: (row?.children ?? []).map((child) => ({
      ...child,
      packages: (child.packages ?? []).map((item) => ({ ...item, programs: item.programs ?? [] })),
      enrollments: child.enrollments ?? [],
    })),
    invoices: (row?.invoices ?? []).map((item) => ({
      ...item,
      total_amount: Number(item.total_amount),
      paid_amount: Number(item.paid_amount),
    })),
  };
}

export async function listParentFamily(parentId: string, parentCode: string): Promise<ParentAppChild[]> {
  const { data, error } = await supabase.rpc("parent_app_list_family" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat data anak."));
  const row = data as { children?: ParentAppChild[] } | null;
  return (row?.children ?? []).map((child) => ({
    ...child,
    pickups: child.pickups ?? [],
  }));
}

export async function saveParentChild(
  parentId: string,
  parentCode: string,
  input: {
    studentId?: string | null;
    studentName: string;
    preferredName: string;
    dateOfBirth: string;
    gender: "male" | "female" | "";
    relationship: ParentRelationship;
  },
) {
  const { data, error } = await supabase.rpc("parent_app_save_child" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_student_id: input.studentId || null,
    p_student_name: input.studentName.trim(),
    p_preferred_name: input.preferredName.trim() || null,
    p_date_of_birth: input.dateOfBirth,
    p_gender: input.gender,
    p_relationship: input.relationship,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal menyimpan data anak."));
  return data as { id: string };
}

export async function saveParentPickup(
  parentId: string,
  parentCode: string,
  input: {
    studentId: string;
    pickupId?: string | null;
    name: string;
    relationship: string;
    contact: string;
  },
) {
  const { data, error } = await supabase.rpc("parent_app_save_pickup" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_student_id: input.studentId,
    p_pickup_id: input.pickupId || null,
    p_name: input.name.trim(),
    p_relationship: input.relationship.trim() || "lainnya",
    p_contact: input.contact.trim() || null,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal menyimpan penjemput."));
  return data as { id: string };
}

export async function deleteParentPickup(parentId: string, parentCode: string, pickupId: string) {
  const { error } = await supabase.rpc("parent_app_delete_pickup" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_pickup_id: pickupId,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal menghapus penjemput."));
}

export type ParentBoardSession = {
  slot_id: string;
  session_id: string | null;
  student_id: string;
  session_date: string;
  day_of_week: number;
  day_name: string;
  start_time: string;
  end_time: string;
  program_id: string;
  program_name: string;
  level_id: string;
  level_name: string;
  room_name: string | null;
  status: string;
  topic: string | null;
  /** Skill utama sesi dari lesson plan terbit (supabase/manual/parent_app_session_class_fix.sql). */
  skill_focus?: string | null;
  attendance_status: string | null;
  makeup_status: string | null;
  /** Status izin sesi dari parent_leave_requests (pending/approved/rejected). */
  leave_status?: string | null;
  leave_reason?: string | null;
  rating: { session_stars: number; coach_stars: number; comment: string | null } | null;
};

export async function listParentSessionBoard(
  parentId: string,
  parentCode: string,
  studentId: string,
  fromISO?: string,
  toISO?: string,
): Promise<ParentBoardSession[]> {
  const { data, error } = await supabase.rpc("parent_app_list_session_board" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_student_id: studentId,
    p_from: fromISO ?? null,
    p_to: toISO ?? null,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat jadwal sesi."));
  const row = data as { sessions?: ParentBoardSession[] } | null;
  return (row?.sessions ?? []).map((item) => ({
    ...item,
    session_date: String(item.session_date).slice(0, 10),
    start_time: String(item.start_time ?? "").slice(0, 5),
    end_time: String(item.end_time ?? "").slice(0, 5),
  }));
}

export async function rateParentSession(input: {
  parentId: string;
  parentCode: string;
  studentId: string;
  slotId: string | null;
  sessionId: string | null;
  sessionDate: string;
  sessionStars: number;
  coachStars: number;
  comment?: string;
}) {
  const { data, error } = await supabase.rpc("parent_app_rate_session" as never, {
    p_parent_id: input.parentId,
    p_parent_code: input.parentCode,
    p_student_id: input.studentId,
    p_slot_id: input.slotId,
    p_session_id: input.sessionId,
    p_session_date: input.sessionDate,
    p_session_stars: input.sessionStars,
    p_coach_stars: input.coachStars,
    p_comment: input.comment ?? null,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal menyimpan rating."));
  return data as { id: string; session_stars: number; coach_stars: number };
}

export type ParentCatalogPackage = {
  id: string;
  name: string;
  description: string | null;
  kind: string;
  credits: number;
  validity_days: number | null;
  amount: number;
  programs: { program_id: string; program_name: string; level_id: string; level_name: string }[];
};

export async function listParentCatalogPackages(parentId: string, parentCode: string): Promise<ParentCatalogPackage[]> {
  const { data, error } = await supabase.rpc("parent_app_list_packages" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat daftar paket."));
  const row = data as { packages?: ParentCatalogPackage[] } | null;
  return (row?.packages ?? []).map((pkg) => ({
    ...pkg,
    amount: Number(pkg.amount),
    credits: Number(pkg.credits ?? 0),
    programs: pkg.programs ?? [],
  }));
}

export async function bookParentPackage(input: {
  parentId: string;
  parentCode: string;
  studentId: string;
  packageId: string;
}) {
  const { data, error } = await supabase.rpc("parent_app_book_package" as never, {
    p_parent_id: input.parentId,
    p_parent_code: input.parentCode,
    p_student_id: input.studentId,
    p_package_id: input.packageId,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal membuat tagihan booking."));
  return data as {
    invoice_id: string;
    due_date: string;
    total_amount: number;
    package_name: string;
    status: string;
  };
}

export function clearParentSession() {
  localStorage.removeItem(PARENT_SESSION_KEY);
}

export function writeParentSession(session: ParentAppSession) {
  localStorage.setItem(PARENT_SESSION_KEY, JSON.stringify(session));
}

export async function redeemParentCheckinQr(token: string) {
  const { data, error } = await supabase.rpc("parent_app_redeem_checkin_qr" as never, {
    p_token: token.trim(),
  } as never);
  if (error) throw error;
  return data as {
    ok: boolean;
    id: string;
    child_name: string | null;
    class_name: string | null;
    session_time: string | null;
    pickup_name: string | null;
    parent_user_id: string;
    student_id: string | null;
    used_at: string;
  };
}

export async function updateReferralCode(id: string, code: string, actor: Actor) {
  const next = normalizeReferralCode(code);
  const { error } = await fromParents()
    .update({ referral_code: next, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) {
    if (error.code === "23505") throw new Error("Kode referral sudah dipakai pengguna lain.");
    throw error;
  }
  await insertAudit(id, "ubah_referral", `Kode referral diubah menjadi ${next}`, actor);
}

export type ReferralRedemptionRow = ParentReferralRedemption & {
  friendName: string | null;
  studentName: string | null;
};

export async function loadReferralRedemptions(parentId: string) {
  const { data, error } = await fromRedemptions()
    .select("*")
    .eq("owner_parent_user_id", parentId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error && isMissingTableError(error)) return [] as ReferralRedemptionRow[];
  if (error) throw error;
  const rows = (data ?? []) as ParentReferralRedemption[];
  const friendIds = [...new Set(rows.map((row) => row.friend_parent_user_id).filter(Boolean))] as string[];
  const studentIds = [...new Set(rows.map((row) => row.friend_student_id).filter(Boolean))] as string[];
  const [friends, students] = await Promise.all([
    friendIds.length
      ? fromParents().select("id, name").in("id", friendIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    studentIds.length
      ? supabase.from("students").select("id, student_name").in("id", studentIds)
      : Promise.resolve({ data: [] as { id: string; student_name: string }[] }),
  ]);
  const friendMap = new Map(((friends.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]));
  const studentMap = new Map(((students.data ?? []) as { id: string; student_name: string }[]).map((row) => [row.id, row.student_name]));
  return rows.map((row) => ({
    ...row,
    friendName: row.friend_parent_user_id ? friendMap.get(row.friend_parent_user_id) ?? null : null,
    studentName: row.friend_student_id ? studentMap.get(row.friend_student_id) ?? null : null,
  }));
}

export async function setParentStatus(id: string, status: ParentUserStatus, actor: Actor) {
  const { error } = await fromParents()
    .update({ status, updated_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw error;
  await insertAudit(id, "ubah_status", `Status akun diubah menjadi ${status}`, actor);
}

export async function loadParentDetail(id: string) {
  const parentRes = await fromParents().select("*").eq("id", id).maybeSingle();
  if (isMissingTableError(parentRes.error)) return { missingTables: true as const, parent: null };
  if (parentRes.error) throw parentRes.error;
  const parent = (parentRes.data ?? null) as ParentUser | null;
  if (!parent) return { missingTables: false as const, parent: null, children: [] as LinkedChild[], audit: [] as ParentUserAuditLog[] };

  const [list, auditRes] = await Promise.all([
    loadPenggunaList(),
    fromAudit().select("*").eq("parent_user_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const row = list.rows.find((item) => item.parent.id === id);
  return {
    missingTables: false as const,
    parent,
    children: row?.children ?? [],
    audit: (auditRes.error && isMissingTableError(auditRes.error) ? [] : (auditRes.data ?? [])) as ParentUserAuditLog[],
    unpaidAmount: row?.unpaidAmount ?? 0,
  };
}

export async function searchStudents(query: string) {
  const q = query.trim().replace(/[%_,]/g, " ").replace(/\s+/g, " ").trim();
  if (q.length < 1) return [] as Student[];
  const { data, error } = await supabase
    .from("students")
    .select("*")
    .or(`student_name.ilike.%${q}%,preferred_name.ilike.%${q}%,admission_number.ilike.%${q}%`)
    .order("student_name")
    .limit(20);
  if (error) throw error;
  return (data ?? []) as Student[];
}

export async function findDuplicateStudents(name: string, dob: string) {
  const { data, error } = await supabase
    .from("students")
    .select("id, student_name, date_of_birth, status")
    .ilike("student_name", name.trim())
    .eq("date_of_birth", dob);
  if (error) throw error;
  return (data ?? []) as Pick<Student, "id" | "student_name" | "date_of_birth" | "status">[];
}

export function validateLevelEligibility(dob: string, level: LevelOption) {
  const age = ageFromDob(dob);
  if (!age) return "Tanggal lahir wajib diisi sebelum memilih level.";
  if (!level.isActive) return "Level arsip tidak bisa dipilih.";
  if (level.ageMinMonths != null && age.totalMonths < level.ageMinMonths) {
    return `Umur anak di bawah syarat level ${level.name}.`;
  }
  if (level.ageMaxMonths != null && age.totalMonths > level.ageMaxMonths) {
    return `Umur anak di atas syarat level ${level.name}.`;
  }
  if (level.capacity != null && level.enrollmentCount >= level.capacity) {
    return `Kapasitas class ${level.name} sudah penuh.`;
  }
  return null;
}

export async function linkExistingStudent(parentId: string, studentId: string, relationship: ChildFormDraft["relationship"], actor: Actor) {
  const { error } = await fromLinks().insert({
    parent_user_id: parentId,
    student_id: studentId,
    relationship,
    is_primary: true,
  } as never);
  if (error) {
    if (error.code === "23505") throw new Error("Anak ini sudah tertaut ke orang tua ini.");
    throw error;
  }
  const student = await supabase.from("students").select("student_name").eq("id", studentId).maybeSingle();
  await insertAudit(parentId, "tautkan_anak", `Menautkan siswa ${(student.data as { student_name?: string } | null)?.student_name ?? studentId}`, actor);
  await ensureParentDetails(studentId, parentId);
}

export async function createAndLinkStudent(parentId: string, draft: ChildFormDraft, actor: Actor) {
  const { data, error } = await supabase
    .from("students")
    .insert({
      student_name: draft.studentName.trim(),
      preferred_name: draft.preferredName.trim() || null,
      gender: draft.gender || null,
      date_of_birth: draft.dateOfBirth || null,
      room_id: draft.roomId || null,
      status: draft.status,
    })
    .select("*")
    .single();
  if (error) throw error;
  const student = data as Student;
  await fromLinks().insert({
    parent_user_id: parentId,
    student_id: student.id,
    relationship: draft.relationship,
    is_primary: true,
    notes: draft.notes.trim() || null,
  } as never);
  await saveChildExtras(student.id, draft);
  if (draft.levelId) {
    const versionRes = await supabase
      .from("curriculum_level_versions")
      .select("id")
      .eq("level_id", draft.levelId)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle();
    const enrollRes = await supabase.from("curriculum_level_enrollments").insert({
      student_id: student.id,
      level_id: draft.levelId,
      status: "active",
      started_at: new Date().toISOString().slice(0, 10),
      config_version_id: (versionRes.data as { id?: string } | null)?.id ?? null,
    } as never);
    if (enrollRes.error && !isMissingTableError(enrollRes.error)) throw enrollRes.error;
  }
  await insertAudit(parentId, "tambah_anak", `Mendaftarkan siswa baru ${student.student_name}`, actor);
  await ensureParentDetails(student.id, parentId);
  return student;
}

export async function updateLinkedStudent(studentId: string, parentId: string, draft: ChildFormDraft, actor: Actor) {
  const { error } = await supabase
    .from("students")
    .update({
      student_name: draft.studentName.trim(),
      preferred_name: draft.preferredName.trim() || null,
      gender: draft.gender || null,
      date_of_birth: draft.dateOfBirth || null,
      room_id: draft.roomId || null,
      status: draft.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", studentId);
  if (error) throw error;
  await fromLinks()
    .update({ relationship: draft.relationship, notes: draft.notes.trim() || null } as never)
    .eq("parent_user_id", parentId)
    .eq("student_id", studentId);
  await saveChildExtras(studentId, draft);
  await insertAudit(parentId, "ubah_anak", `Memperbarui data ${draft.studentName.trim()}`, actor);
}

async function saveChildExtras(studentId: string, draft: ChildFormDraft) {
  await fromPickup().delete().eq("student_id", studentId);
  const pickups = draft.pickup.filter((item) => item.name.trim());
  if (pickups.length > 0) {
    await fromPickup().insert(
      pickups.map((item, index) => ({
        student_id: studentId,
        name: item.name.trim(),
        relationship: item.relationship.trim() || "lainnya",
        contact: item.contact.trim() || null,
        sort_order: index,
      })) as never,
    );
  }
  await fromCare().upsert(
    {
      student_id: studentId,
      allergies: draft.allergies.trim() || null,
      injuries: draft.injuries.trim() || null,
      special_needs: draft.specialNeeds.trim() || null,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "student_id" },
  );
}

async function ensureParentDetails(studentId: string, parentId: string) {
  const parentRes = await fromParents().select("*").eq("id", parentId).maybeSingle();
  const parent = parentRes.data as ParentUser | null;
  if (!parent) return;
  const existing = await supabase.from("parent_details").select("id").eq("student_id", studentId).limit(1);
  if ((existing.data ?? []).length > 0) return;
  await supabase.from("parent_details").insert({
    student_id: studentId,
    parent_type: "mother",
    name: parent.name,
    email: parent.email,
    phone_number: parent.phone,
  });
}

export async function loadChildExtras(studentId: string) {
  const [pickup, care] = await Promise.all([
    fromPickup().select("*").eq("student_id", studentId).order("sort_order"),
    fromCare().select("*").eq("student_id", studentId).maybeSingle(),
  ]);
  return {
    pickup: (pickup.error && isMissingTableError(pickup.error) ? [] : (pickup.data ?? [])) as StudentPickupContact[],
    care: (care.error && isMissingTableError(care.error) ? null : (care.data as StudentCareNotes | null)),
  };
}

export async function loadChildProgramTab(studentId: string) {
  const [enrollRes, balanceRes, scheduleRes, attendanceRes, makeupRes] = await Promise.all([
    supabase.from("curriculum_level_enrollments").select("*").eq("student_id", studentId).order("started_at", { ascending: false }),
    supabase.from("student_package_balances").select("*").eq("student_id", studentId).order("purchased_at", { ascending: false }),
    supabase.from("student_schedules").select("*").eq("student_id", studentId).eq("is_active", true),
    supabase.from("attendance_records").select("*").eq("student_id", studentId).order("date", { ascending: false }).limit(40),
    supabase.from("makeup_credits").select("*").eq("student_id", studentId).order("created_at", { ascending: false }),
  ]);
  return {
    enrollments: enrollRes.error && isMissingTableError(enrollRes.error) ? [] : enrollRes.data ?? [],
    enrollmentsMissing: isMissingTableError(enrollRes.error),
    balances: (balanceRes.error && isMissingTableError(balanceRes.error) ? [] : (balanceRes.data ?? [])) as StudentPackageBalance[],
    schedules: (scheduleRes.data ?? []) as StudentSchedule[],
    attendance: attendanceRes.data ?? [],
    makeup: (makeupRes.error && isMissingTableError(makeupRes.error) ? [] : (makeupRes.data ?? [])) as MakeupCredit[],
    makeupMissing: isMissingTableError(makeupRes.error),
  };
}

export async function loadChildInvoices(studentIds: string[]) {
  if (studentIds.length === 0) return [] as (Invoice & { student?: { student_name: string }; packageLabel?: string })[];
  const { data, error } = await supabase
    .from("invoices")
    .select("*, student:students(student_name), invoice_line_items(name_snapshot)")
    .in("student_id", studentIds)
    .order("created_date", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as (Invoice & { student?: { student_name: string }; invoice_line_items?: { name_snapshot: string | null }[] })[]).map((inv) => ({
    ...inv,
    packageLabel: inv.invoice_line_items?.map((line) => line.name_snapshot).filter(Boolean)[0] || "—",
  }));
}

export async function loadChildReports(studentId: string) {
  const [reportRes, snapshotRes] = await Promise.all([
    supabase.from("student_progress_reports").select("*").eq("student_id", studentId).order("created_at", { ascending: false }),
    supabase.from("curriculum_assessment_snapshots").select("*").eq("student_id", studentId).order("assessed_on", { ascending: false }),
  ]);
  return {
    reports: reportRes.data ?? [],
    snapshots: snapshotRes.error && isMissingTableError(snapshotRes.error) ? [] : snapshotRes.data ?? [],
    snapshotsMissing: isMissingTableError(snapshotRes.error),
  };
}

export type ParentCoachReportSection = { name: string; body: string; has_data: boolean };
export type ParentCoachReportItem = { key: string; name: string; raw_value: number | null; result: unknown };

/** Report dari coach (Observasi Coach): coach_reports + sections + nilai skill + kehadiran.
 *  Uji coba: status tidak difilter di RPC (draft s/d sent semua tampil). */
export type ParentChildReport = {
  id: string;
  kind: "trial" | "term";
  status: "draft" | "pending_approval" | "approved" | "sent";
  term_name: string | null;
  term_start: string | null;
  term_end: string | null;
  report_day: string | null;
  level_name: string | null;
  program_name: string | null;
  student_name: string | null;
  student_dob: string | null;
  author_name: string | null;
  approved_at: string | null;
  sent_at: string | null;
  created_at: string;
  sections: ParentCoachReportSection[];
  attendance: { present: number; total: number } | null;
  assessment_mode: "stars_1_5" | "observation_1_2_3" | null;
  assessed_on: string | null;
  items: ParentCoachReportItem[];
  prev_items: ParentCoachReportItem[];
};

export async function listParentChildReports(parentId: string, parentCode: string, studentId: string): Promise<ParentChildReport[]> {
  if (!studentId) return [];
  const { data, error } = await supabase.rpc("parent_app_list_coach_reports" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
    p_student_id: studentId,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat report coach."));
  const row = data as { reports?: ParentChildReport[] } | null;
  return (row?.reports ?? []).map((r) => ({
    ...r,
    sections: r.sections ?? [],
    items: r.items ?? [],
    prev_items: r.prev_items ?? [],
    attendance: r.attendance ?? null,
  }));
}

/** Quotes Beranda dari tabel parent_app_quotes (supabase/manual/parent_app_quotes.sql). */
export async function listParentQuotes(parentId: string, parentCode: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("parent_app_list_quotes" as never, {
    p_parent_id: parentId,
    p_parent_code: parentCode,
  } as never);
  if (error) throw new Error(parentRpcMessage(error, "Gagal memuat quotes."));
  const row = data as { quotes?: { body?: string | null }[] } | null;
  return (row?.quotes ?? []).map((q) => (q.body ?? "").trim()).filter(Boolean);
}

export { mapChildStatus };
