import type { ParentRelationship, ParentUserStatus } from "@/types/database";

export const PENGGUNA_SQL_FILE = "20261027080000_parent_users.sql";
export const PARENT_REFERRAL_SQL_FILE = "20261027090000_parent_referral_codes.sql";
export const PARENT_PASSWORD_SQL_FILE = "20261027180000_parent_user_passwords.sql";
export const PARENT_CHECKIN_SQL_FILE = "20261027220000_parent_checkin_qr.sql";
export const PARENT_FAMILY_SQL_FILE = "20261027230000_parent_app_family.sql";
export const PARENT_PROGRAMS_SQL_FILE = "20261029080000_parent_app_programs_invoices.sql";
export const PARENT_SESSIONS_SQL_FILE = "20261029090000_parent_app_weekly_sessions.sql";
export const PARENT_DASHBOARD_LIVE_SQL_FILE = "parent_app_dashboard_live.sql";
export const PARENT_PASSWORD_MIN = 8;
export const PARENT_DEFAULT_PASSWORD = "12345678";
export const PARENT_SESSION_KEY = "step-parent-session";
export const PARENT_CHECKIN_TTL_SECONDS = 30;
export const PAGE_SIZE = 15;

export const PARENT_STATUS_LABEL: Record<ParentUserStatus, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  blocked: "Diblokir",
};

export const CHILD_STATUS_LABEL: Record<string, string> = {
  trial: "Trial",
  active: "Aktif",
  on_hold: "Jeda",
  inactive: "Selesai",
};

export const RELATIONSHIP_LABEL: Record<ParentRelationship, string> = {
  ibu: "Ibu",
  ayah: "Ayah",
  wali: "Wali",
  lainnya: "Lainnya",
};

export const INVOICE_STATUS_LABEL: Record<string, string> = {
  due: "Belum Bayar",
  overdue: "Terlambat",
  paid: "Lunas",
  pending: "Menunggu Konfirmasi",
  cancelled: "Dibatalkan",
};

export function parentStatusBadgeClass(status: string) {
  if (status === "active") return "border-transparent bg-status-active text-white hover:bg-status-active";
  if (status === "blocked") return "border-transparent bg-status-inactive text-white hover:bg-status-inactive";
  return "border-transparent bg-muted text-muted-foreground hover:bg-muted";
}

export function childStatusBadgeClass(status: string) {
  if (status === "active") return "border-transparent bg-status-active text-white hover:bg-status-active";
  if (status === "on_hold") return "border-transparent bg-status-on-hold text-white hover:bg-status-on-hold";
  if (status === "inactive") return "border-transparent bg-status-inactive text-white hover:bg-status-inactive";
  if (status === "trial") return "border-transparent bg-primary text-primary-foreground hover:bg-primary";
  return "border-transparent bg-muted text-muted-foreground hover:bg-muted";
}

export function invoiceStatusBadgeClass(status: string) {
  if (status === "paid") return "border-transparent bg-status-paid text-white hover:bg-status-paid";
  if (status === "overdue") return "border-transparent bg-status-overdue text-white hover:bg-status-overdue";
  if (status === "due") return "border-transparent bg-status-due text-white hover:bg-status-due";
  return "border-transparent bg-muted text-muted-foreground hover:bg-muted";
}

export const ATTENDANCE_STATUS_LABEL: Record<string, string> = {
  present: "Hadir",
  absent: "Tidak hadir",
  scheduled: "Terjadwal",
  makeup: "Makeup",
  cancelled: "Dibatalkan",
};

export const MAKEUP_CREDIT_LABEL: Record<string, string> = {
  active: "Tersedia",
  used: "Terpakai",
  expired: "Hangus",
  cancelled: "Dibatalkan",
};

export function ageFromDob(dob: string | null | undefined, now = new Date()) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, totalMonths: years * 12 + months };
}

export function ageLabel(dob: string | null | undefined) {
  const age = ageFromDob(dob);
  if (!age) return "Umur belum diisi";
  if (age.years <= 0) return `${age.months} bln`;
  return age.months > 0 ? `${age.years} th ${age.months} bln` : `${age.years} th`;
}

export function formatParentChildren(names: string[]) {
  if (names.length === 0) return "—";
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

export function mapChildStatus(studentStatus: string): keyof typeof CHILD_STATUS_LABEL {
  if (studentStatus === "on_hold") return "on_hold";
  if (studentStatus === "inactive") return "inactive";
  return "active";
}

export type ParentFormDraft = {
  name: string;
  email: string;
  phone: string;
  address: string;
  status: ParentUserStatus;
  internalNotes: string;
  password: string;
  confirmPassword: string;
};

export function emptyParentForm(): ParentFormDraft {
  return {
    name: "",
    email: "",
    phone: "",
    address: "",
    status: "active",
    internalNotes: "",
    password: "",
    confirmPassword: "",
  };
}

export function normalizeReferralCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function validateReferralCode(value: string) {
  const code = normalizeReferralCode(value);
  if (!code) return "Kode referral wajib diisi.";
  if (code.length < 4 || code.length > 16) return "Kode referral 4–16 karakter.";
  if (!/^[A-Z0-9-]+$/.test(code)) return "Kode hanya boleh huruf, angka, dan tanda hubung.";
  return null;
}

export function validateParentPassword(password: string, confirm: string, required: boolean) {
  const value = password.trim();
  const confirmValue = confirm.trim();
  if (!required && !value && !confirmValue) return null;
  if (!value) return "Password wajib diisi.";
  if (value.length < PARENT_PASSWORD_MIN) return `Password minimal ${PARENT_PASSWORD_MIN} karakter.`;
  if (value !== confirmValue) return "Konfirmasi password tidak sama.";
  return null;
}

export function validateParentForm(draft: ParentFormDraft, requirePassword = false) {
  if (!draft.name.trim()) return "Nama orang tua wajib diisi.";
  if (!draft.email.trim() && !draft.phone.trim()) return "Isi email atau telepon (salah satu wajib).";
  if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    return "Format email tidak valid.";
  }
  return validateParentPassword(draft.password, draft.confirmPassword, requirePassword);
}

export type ChildFormDraft = {
  mode: "search" | "new";
  studentId: string;
  studentName: string;
  preferredName: string;
  dateOfBirth: string;
  gender: "male" | "female" | "";
  branchId: string;
  roomId: string;
  status: "active" | "inactive" | "on_hold";
  relationship: ParentRelationship;
  programId: string;
  levelId: string;
  pickup: { key: string; name: string; relationship: string; contact: string }[];
  allergies: string;
  injuries: string;
  specialNeeds: string;
  notes: string;
};

export function emptyChildForm(): ChildFormDraft {
  return {
    mode: "search",
    studentId: "",
    studentName: "",
    preferredName: "",
    dateOfBirth: "",
    gender: "",
    branchId: "",
    roomId: "",
    status: "active",
    relationship: "wali",
    programId: "",
    levelId: "",
    pickup: [{ key: crypto.randomUUID(), name: "", relationship: "", contact: "" }],
    allergies: "",
    injuries: "",
    specialNeeds: "",
    notes: "",
  };
}

export function validateNewChildForm(draft: ChildFormDraft) {
  if (!draft.studentName.trim()) return "Nama lengkap anak wajib diisi.";
  if (!draft.dateOfBirth) return "Tanggal lahir wajib diisi.";
  if (!draft.gender) return "Jenis kelamin wajib diisi.";
  return null;
}
