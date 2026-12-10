import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { PARENT_SESSION_KEY } from "@/lib/pengguna";
import { formatRp, localISODate, addDaysISO, mondayOf, sundayOf } from "@/lib/packagePricing";
import {
  bookParentPackage,
  clearParentSession,
  issueParentCheckinQr,
  listParentCatalogPackages,
  listParentFamily,
  listParentProgramsAndInvoices,
  listParentSessionBoard,
  listParentChildReports,
  listParentQuotes,
  parentAppSignIn,
  rateParentSession,
  requestParentMakeup,
  requestParentLeave,
  saveParentChild,
  saveParentPickup,
  deleteParentPickup,
  writeParentSession,
  type ParentAppChild,
  type ParentAppChildProgram,
  type ParentAppInvoiceItem,
  type ParentAppSession,
  type ParentBoardSession,
  type ParentCatalogPackage,
  type ParentCheckinQr,
  type ParentChildReport,
  type ParentCoachReportItem,
  type ParentCoachReportSection,
} from "@/lib/penggunaApi";
import "./parent-app/parent-app.css";
import "./parent-app/parent-login.css";

const PARENT_LOGIN_REMEMBER_KEY = "step_parent_login_remember";

function LoginIcon({ name, size = 20 }: { name: "mail" | "lock" | "eye" | "eyeoff" | "back" | "warn" | "ck"; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (name === "mail") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M4 7l8 6 8-6" />
      </svg>
    );
  }
  if (name === "lock") {
    return (
      <svg {...common}>
        <rect x="5" y="11" width="14" height="9" rx="2.5" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
    );
  }
  if (name === "eye") {
    return (
      <svg {...common}>
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  if (name === "eyeoff") {
    return (
      <svg {...common}>
        <path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.4 7.6A16 16 0 0 0 2 12s3.6 6 10 6a9 9 0 0 0 4-.9" />
      </svg>
    );
  }
  if (name === "back") {
    return (
      <svg {...common}>
        <path d="M15 6l-6 6 6 6" />
      </svg>
    );
  }
  if (name === "ck") {
    return (
      <svg {...common} strokeWidth={3}>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    );
  }
  return (
    <svg {...common} strokeWidth={2.4}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5h.01" />
    </svg>
  );
}

type Tab = "home" | "jadwal" | "tagihan" | "report";
type JTab = "next" | "hist" | "book";
type Sheet =
  | null
  | { type: "rate"; session: ParentBoardSession }
  | { type: "izin"; session: ParentBoardSession }
  | { type: "makeup"; slots: ParentBoardSession[] }
  | { type: "pay"; invoice: ParentAppInvoiceItem }
  | { type: "addKid" }
  | { type: "addPick" }
  | { type: "cs" }
  | { type: "news"; item: (typeof NEWS)[number] };

const IZIN_REASONS = ["Sakit", "Keperluan keluarga", "Acara sekolah", "Lainnya"] as const;

const NEWS = [
  {
    id: "n1",
    tag: "Promo",
    cls: "sl-blue",
    t: "Diskon 10% paket Monthly Januari",
    x: "Daftar sebelum 30 Nov dan dapatkan potongan untuk bulan Januari 2027.",
    more: "Berlaku untuk semua program. Syarat mengikuti kebijakan Step.",
    valid: "Berlaku s.d. 30 Nov 2026",
  },
  {
    id: "n2",
    tag: "Info",
    cls: "sl-sun",
    t: "Libur akhir tahun",
    x: "Sesi diliburkan 24 Des sampai 1 Jan. Jadwal kembali normal 4 Jan 2027.",
    more: "Tidak ada sesi selama libur. Cek tab Jadwal untuk sesi sekitar tahun baru.",
    valid: "24 Des 2026 sampai 3 Jan 2027",
  },
  {
    id: "n3",
    tag: "Event",
    cls: "sl-coral",
    t: "Fun Day Step, Sabtu 5 Des",
    x: "Bermain bersama anak dan orang tua. Pendaftaran sampai 28 Nov.",
    more: "Daftar lewat CS. Pakai baju olahraga dan bawa botol minum.",
    valid: "Sabtu, 5 Des 2026 · 08.00",
  },
];

const LV = ["Explore", "Practice", "Confident", "Strong", "Excellent"];

function NavIcon({ id }: { id: Tab }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (id === "home") {
    return (
      <svg {...common}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
        <path d="M10 21v-7h4v7" />
      </svg>
    );
  }
  if (id === "jadwal") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18" />
        <path d="M8 3v4" />
        <path d="M16 3v4" />
        <path d="M8 14h3" />
        <path d="M13 14h3" />
        <path d="M8 17h8" />
      </svg>
    );
  }
  if (id === "tagihan") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v10" />
        <path d="M15 9.2c-.6-1-1.6-1.5-3-1.5s-2.5.7-2.5 1.8c0 2.4 5.5 1.2 5.5 3.8 0 1.2-1.1 2-2.9 2s-2.6-.7-3.1-1.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 15v-4" />
      <path d="M12 15V8" />
      <path d="M16 15v-6" />
      <path d="M20 15v-9" />
    </svg>
  );
}

function AkunNavIcon() {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c2-4.5 6.5-6 8-6s6 2.5 8 6" />
    </svg>
  );
}

function LogoutIcon({ size = 18 }: { size?: number }) {
                return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

function StepBrandMark({ size = 22, className }: { size?: number; className?: string }) {
  const h = Math.round(size * 0.72);
  return (
    <img
      className={className ? `step-logo ${className}` : "step-logo"}
      src="/logo-step.png"
      alt="Step"
      width={size}
      height={h}
      decoding="async"
    />
  );
}

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Beranda" },
  { id: "jadwal", label: "Jadwal" },
  { id: "tagihan", label: "Tagihan" },
  { id: "report", label: "Report" },
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function dayShort(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { weekday: "short" });
}

function dayNum(iso: string) {
  return iso.slice(8, 10);
}

function monthShort(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { month: "short" });
}

function fmtDateID(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function invoiceChip(status: string) {
  if (status === "paid") return <span className="chip ok">Lunas</span>;
  if (status === "overdue") return <span className="chip bad">Lewat tempo</span>;
  return <span className="chip bad">Belum dibayar</span>;
}

/* ---------- Report (desain baru; data dari coach_reports / coach_assessments / attendance) ---------- */
type LvScale = { labels: string[]; short: string[]; mean: string[]; bg: string[]; ink: string[] };

/** Observasi 1-2-3 (dipakai Baby/Toddler): 3 tingkat, label mengikuti desain report. */
const SCALE_OBS3: LvScale = {
  labels: ["Starting", "Assisted", "Independent"],
  short: ["Belum mahir", "Berkembang", "Mahir"],
  mean: [
    "Anak baru dikenalkan dengan gerakan ini (belum mahir)",
    "Anak bisa melakukannya dengan bantuan (berkembang)",
    "Anak sudah bisa melakukannya sendiri (mahir)",
  ],
  bg: ["var(--l0)", "var(--l2)", "var(--l4)"],
  ink: ["var(--l0i)", "var(--l2i)", "var(--l4i)"],
};
/** Bintang 1-5: 5 tingkat Explore..Excellent. */
const SCALE_STARS5: LvScale = {
  labels: LV,
  short: LV,
  mean: ["Baru mengenal gerakan", "Sedang berlatih", "Sudah percaya diri", "Kuat dan stabil", "Sangat mahir"],
  bg: LV.map((_, i) => `var(--l${i})`),
  ink: LV.map((_, i) => `var(--l${i}i)`),
};
const scaleFor = (mode: ParentChildReport["assessment_mode"]) => (mode === "observation_1_2_3" ? SCALE_OBS3 : SCALE_STARS5);

type ReportSkill = { key: string; name: string; lvl: number; prev: number | null; trend: "up" | "eq" | "base" };

function toNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

/** Tingkat skill (indeks skala) dari hasil asesmen coach untuk anak ini. */
function itemLevel(it: ParentCoachReportItem, scale: LvScale): number | null {
  const max = scale.labels.length - 1;
  const clamp = (n: number) => Math.max(0, Math.min(max, n));
  const byName = (v: unknown): number | null => {
    if (typeof v !== "string") return null;
    const t = v.trim().toLowerCase();
    const i = scale.labels.findIndex((x) => x.toLowerCase() === t);
    if (i >= 0) return i;
    const j = scale.short.findIndex((x) => x.toLowerCase() === t);
    return j >= 0 ? j : null;
  };
  const res = it.result;
  if (res && typeof res === "object" && !Array.isArray(res)) {
    const o = res as Record<string, unknown>;
    for (const k of ["level_index", "levelIndex"]) {
      const n = toNum(o[k]);
      if (n !== null) return clamp(Math.round(n));
    }
    for (const k of ["label", "name", "stage", "category", "band", "status", "level"]) {
      const n = byName(o[k]);
      if (n !== null) return n;
    }
    for (const k of ["level", "score", "stars", "rating", "value", "observation"]) {
      const n = toNum(o[k]);
      if (n !== null) return clamp(Math.round(n) - 1);
    }
  } else if (res !== null && res !== undefined) {
    const n = byName(res);
    if (n !== null) return n;
    const x = toNum(res);
    if (x !== null) return clamp(Math.round(x) - 1);
  }
  const raw = toNum(it.raw_value);
  return raw === null ? null : clamp(Math.round(raw) - 1);
}

/** Fallback: baca baris "Nama skill ... Observasi 2 dari 3 ... ↑" dari seksi "Perkembangan gerak". */
function parseMoveBody(body: string, scale: LvScale): ReportSkill[] {
  const out: ReportSkill[] = [];
  const max = scale.labels.length - 1;
  body.split(/\n+/).forEach((line, idx) => {
    const m = line.match(/^\s*[-•*]?\s*(.+?)\s*[:\-–—|·]?\s*Observasi\s*(\d+)\s*dari\s*(\d+)/i);
    if (!m) return;
    const lvl = Math.max(0, Math.min(max, Number(m[2]) - 1));
    const trend: ReportSkill["trend"] = /↑/.test(line) ? "up" : /(^|\s)=(\s|$)/.test(line) ? "eq" : "base";
    out.push({ key: `${idx}-${m[1]}`, name: m[1].trim(), lvl, prev: trend === "up" ? Math.max(0, lvl - 1) : trend === "eq" ? lvl : null, trend });
  });
  return out;
}

const SEC = {
  data: /data anak|kehadiran/i,
  move: /perkembangan gerak/i,
  list: /skill yang dilatih/i,
  hl: /highlight|sorot/i,
  home: /area pengembangan|latihan di rumah/i,
  staff: /komentar|pesan/i,
  who: /gerak di rumah|anjuran who|\bwho\b/i,
};
const hasBody = (s: ParentCoachReportSection) => s.has_data && s.body.trim().length > 0;
/** Seksi internal coach app (__DRAFT, __SNAP) dan placeholder "Ringkasan" tidak boleh tampil mentah ke orang tua. */
const isSystemSection = (s: ParentCoachReportSection) =>
  /^\s*_/.test(s.name) || (/^\s*ringkasan\s*$/i.test(s.name) && /^\s*data terisi dari/i.test(s.body));

function splitSections(r: ParentChildReport) {
  const secs = r.sections.filter((s) => hasBody(s) && !isSystemSection(s));
  const find = (re: RegExp) => secs.find((s) => re.test(s.name)) ?? null;
  const move = find(SEC.move);
  const list = find(SEC.list);
  const hl = find(SEC.hl);
  const home = find(SEC.home);
  const staff = find(SEC.staff);
  const who = find(SEC.who);
  const known = new Set([find(SEC.data), move, list, hl, home, staff, who].filter(Boolean).map((s) => (s as ParentCoachReportSection).name));
  const rest = secs.filter((s) => !known.has(s.name));
  return { move, list, hl, home, staff, who, rest };
}

function reportSkills(r: ParentChildReport, move: ParentCoachReportSection | null): ReportSkill[] {
  const scale = scaleFor(r.assessment_mode);
  const prev = new Map<string, number>();
  if (r.kind === "term") {
    for (const p of r.prev_items) {
      const l = itemLevel(p, scale);
      if (l !== null) prev.set(p.key, l);
    }
  }
  const out: ReportSkill[] = [];
  for (const it of r.items) {
    const lvl = itemLevel(it, scale);
    if (lvl === null) continue;
    if (r.kind !== "term") {
      out.push({ key: it.key, name: it.name, lvl, prev: null, trend: "base" });
      continue;
    }
    // report term: pembanding = trial terakhir; bila belum ada, awal dianggap tingkat terendah
    const base = prev.get(it.key) ?? 0;
    out.push({ key: it.key, name: it.name, lvl, prev: base, trend: lvl > base ? "up" : "eq" });
  }
  if (out.length === 0 && move) return parseMoveBody(move.body, scale);
  return out;
}

/* Snapshot report dari coach app: seksi "__SNAP" (JSON) berisi skill, catatan, komentar. Diolah, tidak ditampilkan mentah. */
type SnapItem = { key?: string; name?: string; value?: number; word?: string; prev?: number | null; prevWord?: string };
type SnapNote = { id?: string; text?: string; by?: string; when?: string };
type Snap = { ver?: number; by?: string; at?: string; mode?: string; items?: SnapItem[]; notes?: SnapNote[]; comment?: string };

function readSection<T>(secs: ParentCoachReportSection[], re: RegExp): T | null {
  const s = secs.find((x) => re.test(x.name.trim()));
  if (!s) return null;
  try {
    const v: unknown = JSON.parse(s.body);
    return v && typeof v === "object" ? (v as T) : null;
    } catch {
    return null;
  }
}

function whoText(months: number | null) {
  if (months === null) return null;
  const yrs = Math.round(months / 12);
  if (yrs < 1) return null;
  if (yrs <= 2) return "Anjuran WHO untuk anak 1–2 tahun: minimal 180 menit aktivitas fisik per hari, sebagian dengan intensitas sedang hingga berat.";
  if (yrs <= 4) return "Anjuran WHO untuk anak 3–4 tahun: minimal 180 menit aktivitas fisik per hari, sebagian dengan intensitas sedang hingga berat.";
  return null;
}
function ageMonths(dob: string | null | undefined, refISO: string): number | null {
  if (!dob) return null;
  const b = new Date(dob);
  const ref = new Date(refISO);
  if (Number.isNaN(b.getTime()) || Number.isNaN(ref.getTime())) return null;
  let m = (ref.getFullYear() - b.getFullYear()) * 12 + (ref.getMonth() - b.getMonth());
  if (ref.getDate() < b.getDate()) m -= 1;
  return m < 0 ? null : m;
}

type ReportModel = {
  scale: LvScale;
  skills: ReportSkill[];
  version: number | null;
  by: string | null;
  chipNames: string[];
  hlLines: string[];
  homeItems: { title: string; text: string }[];
  comment: string;
  who: string | null;
  rest: ParentCoachReportSection[];
  labels: { list: string; hl: string; home: string; staff: string; who: string };
};

function buildReport(r: ParentChildReport): ReportModel {
  const { move, list, hl, home, staff, who, rest } = splitSections(r);
  const snap = readSection<Snap>(r.sections, /^_+snap$/i);
  const draft = readSection<{ comment?: string }>(r.sections, /^_+draft$/i);
  const mode: ParentChildReport["assessment_mode"] =
    snap?.mode === "obs" || snap?.mode === "observation_1_2_3"
      ? "observation_1_2_3"
      : snap?.mode === "stars" || snap?.mode === "stars_1_5"
        ? "stars_1_5"
        : r.assessment_mode;
  const scale = scaleFor(mode);
  const max = scale.labels.length - 1;
  const clamp = (n: number) => Math.max(0, Math.min(max, n));

  let skills: ReportSkill[];
  if (snap?.items?.length) {
    skills = snap.items
      .filter((it) => it && typeof it.name === "string" && typeof it.value === "number")
      .map((it, i) => {
        const lvl = clamp(Math.round(it.value as number) - 1);
        const base = typeof it.prev === "number" ? clamp(Math.round(it.prev) - 1) : 0;
        return {
          key: it.key || `${i}-${it.name}`,
          name: (it.name as string).trim(),
          lvl,
          prev: r.kind === "term" ? base : null,
          trend: r.kind !== "term" ? "base" : lvl > base ? "up" : "eq",
        } as ReportSkill;
      });
  } else {
    skills = reportSkills(r, move);
  }

  const noteLines = (snap?.notes ?? []).map((n) => (n?.text ?? "").trim()).filter(Boolean);
  const hlLines = noteLines.length ? noteLines : hl ? lines(hl.body) : [];
  const comment = (snap?.comment ?? draft?.comment ?? staff?.body ?? "").trim();
  const chipNames = skills.length ? skills.map((s) => s.name) : list ? splitList(list.body) : [];
  // area pengembangan: skill yang masih di tingkat paling awal (belum mahir)
  const derivedHome = skills
    .filter((s) => s.lvl === 0)
    .map((s) => ({ title: s.name, text: `Ajak anak berlatih ${s.name.toLocaleLowerCase("id-ID")} secara santai di rumah, 5-10 menit beberapa kali seminggu.` }));
  const homeItems = home ? parseHomeItems(home.body) : derivedHome;
  const refDate = r.term_end ?? r.sent_at ?? r.approved_at ?? r.created_at;
  const whoOut = who ? who.body.trim() : whoText(ageMonths(r.student_dob, refDate));
  const kindWord = r.kind === "trial" ? "trial" : "term";
  return {
    scale,
    skills,
    version: typeof snap?.ver === "number" ? snap.ver : null,
    by: snap?.by?.trim() || null,
    chipNames,
    hlLines,
    homeItems,
    comment,
    who: whoOut || null,
    rest,
    labels: {
      list: list?.name || `Skill yang dilatih ${kindWord} ini`,
      hl: hl?.name || "Highlight lapangan",
      home: home?.name || "Area pengembangan dan latihan di rumah",
      staff: staff?.name || "Komentar dari staff",
      who: who?.name || "Gerak di rumah",
    },
  };
}

/** Kelas/level report hanya dari data report/asesmen di database (bukan dari program yang sedang diikuti anak). */
function reportClass(r: ParentChildReport) {
  return [r.program_name, r.level_name].filter(Boolean).join(" · ");
}
function reportTitle(r: ParentChildReport, version: number | null = null) {
  const head = r.kind === "trial" ? "Report trial" : "Report term";
  return [head, reportClass(r), version !== null ? `versi ${version}` : ""].filter(Boolean).join(" · ");
}
function ageText(dob: string | null | undefined, refISO: string) {
  if (!dob) return "—";
  const b = new Date(dob);
  const ref = new Date(refISO);
  if (Number.isNaN(b.getTime()) || Number.isNaN(ref.getTime())) return "—";
  let months = (ref.getFullYear() - b.getFullYear()) * 12 + (ref.getMonth() - b.getMonth());
  if (ref.getDate() < b.getDate()) months -= 1;
  if (months < 0) return "—";
  const y = Math.floor(months / 12);
  const m = months % 12;
  return y > 0 ? `${y} th ${m} bln` : `${m} bln`;
}
function reportStatusChip(status: ParentChildReport["status"]) {
  if (status === "sent") return <span className="chip ok">Terkirim</span>;
  if (status === "approved") return <span className="chip ok">Disetujui</span>;
  return <span className="chip sun">{status === "draft" ? "Draf · uji coba" : "Menunggu approval · uji coba"}</span>;
}
function AttDots({ present, total }: { present: number; total: number }) {
  const n = Math.min(total, 16);
  if (n <= 0) return null;
  return (
    <span className="adots" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <i key={i} className={i < present ? "on" : ""} />)}
    </span>
  );
}
function LvPill({ scale, i }: { scale: LvScale; i: number }) {
  return <span className="lv" style={{ background: scale.bg[i], color: scale.ink[i] }}>{scale.labels[i]}</span>;
}
const snippet = (t: string, n = 90) => {
  const s = t.replace(/\s+/g, " ").trim();
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};
const lines = (t: string) => t.split(/\n+/).map((x) => x.replace(/^[\s•\-*]+/, "").trim()).filter(Boolean);

function jsonArray(body: string): unknown[] | null {
  const t = body.trim();
  if (!t.startsWith("[")) return null;
  try {
    const a: unknown = JSON.parse(t);
    return Array.isArray(a) ? a : null;
  } catch {
    return null;
  }
}
const pickStr = (o: Record<string, unknown>, keys: string[]) => {
  for (const k of keys) if (typeof o[k] === "string" && (o[k] as string).trim()) return (o[k] as string).trim();
  return "";
};

/** "Skill yang dilatih term ini": daftar nama (JSON array, atau dipisah baris / koma / titik koma). */
function splitList(body: string): string[] {
  const arr = jsonArray(body);
  if (arr) {
    return arr
      .map((x) => (typeof x === "string" ? x.trim() : x && typeof x === "object" ? pickStr(x as Record<string, unknown>, ["name", "title", "skill", "skill_name", "item_name"]) : ""))
      .filter(Boolean);
  }
  return body.split(/[\n,;•]+/).map((s) => s.replace(/^[\s\-*]+/, "").trim()).filter(Boolean);
}

/** "Area pengembangan dan latihan di rumah": pasangan judul skill + saran latihan. */
function parseHomeItems(body: string): { title: string; text: string }[] {
  const arr = jsonArray(body);
  if (arr) {
    const out = arr
      .map((x) => {
        if (typeof x === "string") return { title: "", text: x.trim() };
        const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return {
          title: pickStr(o, ["name", "title", "skill", "skill_name", "item_name"]),
          text: pickStr(o, ["text", "body", "description", "advice", "tip", "note", "activity", "recommendation"]),
        };
      })
      .filter((i) => i.title || i.text);
    if (out.length) return out;
  }
  const items: { title: string; text: string }[] = [];
  for (const block of body.trim().split(/\n\s*\n/)) {
    const ls = block.split(/\n/).map((x) => x.replace(/^[\s•\-*]+/, "").trim()).filter(Boolean);
    let cur: { title: string; text: string } | null = null;
    for (let i = 0; i < ls.length; i++) {
      const line = ls[i];
      const kv = line.match(/^([^.:]{1,70}?)\s*[:–—]\s+(.+)$/);
      const looksTitle = line.length <= 70 && !/[.!?]$/.test(line) && i < ls.length - 1;
      if (kv && !/[.!?]$/.test(kv[1]) && (cur === null || cur.text !== "")) {
        cur = { title: kv[1].trim(), text: kv[2].trim() };
        items.push(cur);
      } else if (looksTitle && (cur === null || cur.text !== "")) {
        cur = { title: line, text: "" };
        items.push(cur);
      } else if (cur) {
        cur.text = cur.text ? `${cur.text} ${line}` : line;
      } else {
        cur = { title: "", text: line };
        items.push(cur);
      }
    }
  }
  return items.filter((i) => i.title || i.text);
}

/** Kelas anak: enrollment aktif; bila belum ada, program dari paket yang masih aktif (sama dengan parent_app_student_level_ids). */
function childClassLabels(child: ParentAppChildProgram | undefined, today: string): string[] {
  if (!child) return [];
  const enrolled = child.enrollments.filter((e) => e.status === "active").map((e) => `${e.program_name} · ${e.level_name}`);
  const labels = enrolled.length
    ? enrolled
    : child.packages
        .filter((p) => p.status === "active" && (!p.expires_at || String(p.expires_at).slice(0, 10) >= today))
        .flatMap((p) => p.programs.map((x) => `${x.program_name} · ${x.level_name}`));
  return [...new Set(labels)];
}

const QUOTES = [
  "Tiap gerak kecil {n} berarti besar.",
  "Anak belajar cepat saat ia senang.",
  "Jatuh, bangun, itu latihan terbaik.",
  "Hadir tepat waktu, {n} makin disiplin.",
  "Puji usahanya, {n} makin berani.",
  "10 menit gerak di rumah itu berarti.",
  "Setiap anak punya ritmenya sendiri.",
];
const QUOTE_INTERVAL = 7000;

function QuoteCard({ name, quotes }: { name: string; quotes: string[] }) {
  const list = quotes.length ? quotes : QUOTES;
  const total = list.length;
  const [i, setI] = useState(0);
  const [out, setOut] = useState(false);
  const [hold, setHold] = useState(false);
  const iRef = useRef(0);
  const timer = useRef<number | null>(null);

  const show = useCallback((n: number) => {
    iRef.current = n;
    setOut(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setI(n);
      setOut(false);
    }, 220);
  }, []);

  useEffect(() => {
    if (hold) return;
    const id = window.setInterval(() => {
      if (!document.hidden) show((iRef.current + 1) % total);
    }, QUOTE_INTERVAL);
    return () => window.clearInterval(id);
  }, [hold, show, total]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const cur = i % total;
  const on = iRef.current % total;

  return (
    <div className="qcard" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <span className="qm" aria-hidden="true">“</span>
      <button
        type="button"
        className={`qbody ${out ? "out" : ""}`}
        aria-label="Kutipan berikutnya"
        onClick={() => show((iRef.current + 1) % total)}
      >
        <span className="qt">{list[cur].split("{n}").join(name)}</span>
      </button>
      <div className="qfoot">
        <span className="qdots">
          {list.map((q, n) => (
            <button
              key={`${n}-${q}`}
              type="button"
              className={`qd ${n === on ? "on" : ""}`}
              aria-label={`Kutipan ${n + 1}`}
              onClick={() => show(n)}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function ReportView({
  reports, loading, error, kidName, kidProgram, headerNode, kidRowNode, openId, onOpen,
}: {
  reports: ParentChildReport[];
  loading: boolean;
  error: string | null;
  kidName: string;
  kidProgram: string;
  headerNode: ReactNode;
  kidRowNode: ReactNode;
  openId: string | null;
  onOpen: (id: string | null) => void;
}) {
  const open = openId ? reports.find((x) => x.id === openId) ?? null : null;

  if (open) {
    const r = open;
    const term = r.kind === "term";
    const model = buildReport(r);
    const { scale, skills, chipNames, hlLines, homeItems, comment, rest, labels } = model;
    const showChips = !skills.length && chipNames.length > 0;
    const coachBy = model.by || r.author_name || "";
    const up = skills.filter((s) => s.trend === "up").length;
    const eq = skills.filter((s) => s.trend === "eq").length;
    const att = r.attendance ?? { present: 0, total: 0 };
    const refDate = r.term_end ?? r.sent_at ?? r.approved_at ?? r.created_at;
    const range = r.term_start && r.term_end ? `${fmtDateID(r.term_start)} – ${fmtDateID(r.term_end)}` : fmtDateID(r.sent_at ?? r.approved_at ?? r.created_at);
    const name = r.student_name || kidName;
    const klass = reportClass(r) || "—";
    return (
      <div className="wrap rpt">
        <button type="button" className="back" onClick={() => onOpen(null)}>‹ Kembali</button>
        <div className="cols">
          <div className="main">
            <div className="rhero">
              <span className="c1" /><span className="c2" />
              <div className="row">
                <span className="chip">{range}</span>
              </div>
              <h1>{reportTitle(r)}</h1>
              <div className="who2">
                <span className="av2">{initials(name)}</span>
                <span><b>{name}</b><small>{klass}</small></span>
              </div>
            </div>

            <div className="rtiles">
              <div className="rt ok">
                <b>{att.present}<small>/{att.total}</small></b>
                <span>Sesi dihadiri</span>
                <AttDots present={att.present} total={att.total} />
              </div>
              {term ? (
                <>
                  <div className="rt up"><b>{up}</b><span>Skill naik</span></div>
                  <div className="rt"><b>{eq}</b><span>Skill tetap</span></div>
                </>
              ) : (
                <>
                  <div className="rt"><b>{skills.length}</b><span>Skill dinilai</span></div>
                  <div className="rt sun"><b>Awal</b><span>Titik mulai</span></div>
                </>
              )}
            </div>

            <div className="sec">Data anak dan kehadiran</div>
            <div className="card kidcard">
              <div className="kv"><span>Nama</span><b>{name}</b></div>
              <div className="kv"><span>Usia</span><b>{ageText(r.student_dob, refDate)}</b></div>
              <div className="kv"><span>Kelas</span><b>{klass}</b></div>
              <div className="kv"><span>Kehadiran</span><b>Hadir {att.present} dari {att.total} sesi</b></div>
            </div>

            <div className="sk-hd">
              <div className="sec">Perkembangan gerakan</div>
              <div className="info">
                <button type="button" className="info-btn" aria-label="Arti tingkatan">i</button>
                <div className="info-pop" role="tooltip">
                  <div className="t">Arti tingkatan</div>
                  {scale.labels.map((x, i) => (
                    <div className="info-row" key={x}>
                      <LvPill scale={scale} i={i} />
                      <span className="sub">{scale.mean[i]}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {skills.length === 0 ? (
              <div className="card flat"><div className="sub">Nilai skill belum tersedia untuk report ini.</div></div>
            ) : (
              <div className="card sklist">
                {[...skills].sort((a, b) => a.lvl - b.lvl).map((s) => (
                  <div className="skr" key={s.key}>
                    <div className="skr-tx">
                      <div className="t">{s.name}</div>
                      <div className="sub">
                        {s.trend === "up" ? (
                          <><b className="up">↑ Naik</b> dari {scale.labels[s.prev ?? 0]}</>
                        ) : s.trend === "eq" ? (
                          "Tetap"
                        ) : (
                          "Titik awal"
                        )}
                      </div>
                    </div>
                    <LvPill scale={scale} i={s.lvl} />
                  </div>
                ))}
              </div>
            )}

            {comment || hlLines.length ? (
              <div className="card coachmsg">
                {comment ? (
                  <section>
                    <div className="cm-lbl">{coachBy ? `Pesan dari coach ${coachBy}` : labels.staff}</div>
                    <p className="cm-txt">{comment}</p>
                  </section>
                ) : null}
                {hlLines.length ? (
                  <section>
                    <div className="cm-lbl">{labels.hl}</div>
                    <ul className="cm-hl">
                      {hlLines.map((h, i) => (
                        <li key={`${i}-${h}`}><span className="cm-star" aria-hidden>★</span><span>{h}</span></li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            ) : null}

            {showChips || homeItems.length || model.who || rest.length ? (
              <div className="card rn">
                {showChips ? (
                  <section className="rn-sec">
                    <h3 className="rn-h">{labels.list}</h3>
                    <div className="chips">{chipNames.map((n) => <span className="chip" key={n}>{n}</span>)}</div>
                  </section>
                ) : null}
                {homeItems.length ? (
                  <section className="rn-sec">
                    <h3 className="rn-h">{labels.home}</h3>
                    {homeItems.map((it, i) => (
                      <div className="rn-box hm" key={`${i}-${it.title}`}>
                        {it.title ? <b>{it.title}</b> : null}
                        {it.text ? <div>{it.text}</div> : null}
                      </div>
                    ))}
                  </section>
                ) : null}
                {model.who ? (
                  <section className="rn-sec">
                    <h3 className="rn-h">{labels.who}</h3>
                    <div className="rn-note">{model.who}</div>
                  </section>
                ) : null}
                {rest.map((s) => (
                  <section className="rn-sec" key={s.name}>
                    <h3 className="rn-h">{s.name}</h3>
                    <div className="rn-box" style={{ whiteSpace: "pre-wrap" }}>{s.body}</div>
                  </section>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
  );
}

  return (
    <div className="wrap rpt">
      {headerNode}
      {kidRowNode}
      {loading ? (
        <div className="card flat"><div className="sub">Memuat report…</div></div>
      ) : error ? (
        <div className="card flat">
          <div className="sec">Report belum bisa dimuat</div>
          <div className="sub">{error}</div>
        </div>
      ) : reports.length === 0 ? (
        <div className="card flat" style={{ alignItems: "center", textAlign: "center", padding: 24 }}>
          <div className="sub">{kidProgram ? `Belum ada report untuk kelas ${kidProgram}.` : "Report pertama muncul setelah trial selesai."}</div>
        </div>
      ) : (
        <div className="cards">
          {reports.map((r) => {
            const term = r.kind === "term";
            const model = buildReport(r);
            const skills = model.skills;
            const up = skills.filter((s) => s.trend === "up").length;
            const eq = skills.filter((s) => s.trend === "eq").length;
            const who = r.student_name || kidName;
            const sub = [reportClass(r), model.version !== null ? `versi ${model.version}` : ""].filter(Boolean).join(" · ");
            return (
              <button type="button" className={`card rc ${term ? "term" : "trial"}`} key={r.id} onClick={() => onOpen(r.id)}>
                <div className="row">
                  <span className={`chip ${term ? "" : "sun"}`}>{term ? "Report term" : "Report trial"}</span>
                  {r.status === "approved" || r.status === "sent" ? null : reportStatusChip(r.status)}
                </div>
                <div>
                  <div className="rh">{term ? "Report term" : "Report trial"} ({who})</div>
                  {sub ? <div className="sub" style={{ marginTop: 4 }}>{sub}</div> : null}
                </div>
                <div className="chips">
                  {term ? (
                    <>
                      <span className="chip ok">↑ {up} skill naik</span>
                      <span className="chip">= {eq} tetap</span>
                    </>
                  ) : (
                    <>
                      <span className="chip">{skills.length} skill dinilai</span>
                      <span className="chip mute">Titik awal</span>
                    </>
                  )}
                </div>
                <span className="lnk2">Baca selengkapnya ›</span>
    </button>
            );
          })}
        </div>
      )}
      <div className="sub">Report trial langsung terkirim. Report term terbit pada report day.</div>
    </div>
  );
}

export default function ParentApp() {
  const [session, setSession] = useState<ParentAppSession | null>(() => {
    try {
      const raw = localStorage.getItem(PARENT_SESSION_KEY);
      if (!raw) return null;
      const row = JSON.parse(raw) as ParentAppSession;
      return row?.id && row.parent_code ? row : null;
    } catch {
      return null;
    }
  });
  const [ready, setReady] = useState(false);

  useEffect(() => setReady(true), []);

  if (!isSupabaseConfigured) {
  return (
      <div id="app" style={{ minHeight: "100dvh" }}>
        <div className="screen">
          <div className="wrap">
            <div className="card">
              <h1 style={{ fontSize: 22 }}>Konfigurasi belum lengkap</h1>
              <p className="sub" style={{ marginTop: 8 }}>
                Parent App butuh environment Netlify berikut (Site settings → Environment variables), lalu Redeploy:
              </p>
              <ul className="sub" style={{ marginTop: 10, paddingLeft: 18 }}>
                <li>
                  <code>VITE_SUPABASE_URL</code>
                </li>
                <li>
                  <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>
                </li>
              </ul>
              <p className="sub" style={{ marginTop: 10 }}>
                Nilai sama seperti di file <code>.env</code> lokal. Setelah diisi, trigger Deploy lagi (variabel Vite
                hanya terbaca saat build).
              </p>
            </div>
          </div>
        </div>
    </div>
  );
}

  if (!ready) {
  return (
      <div id="app" style={{ minHeight: "100dvh" }}>
        <div className="screen">
          <div className="wrap">
            <div className="sub">Memuat Parent App…</div>
          </div>
        </div>
    </div>
  );
}

  if (!session) {
  return (
      <Login
        onSignedIn={(next) => {
          writeParentSession(next);
          setSession(next);
        }}
      />
    );
  }

  return (
    <ParentShell
      session={session}
      onSignOut={() => {
        clearParentSession();
        setSession(null);
      }}
    />
  );
}

function Login({ onSignedIn }: { onSignedIn: (s: ParentAppSession) => void }) {
  type LoginView = "login" | "forgot" | "sent";
  const [view, setView] = useState<LoginView>("login");
  const [login, setLogin] = useState(() => {
    try {
      return localStorage.getItem(PARENT_LOGIN_REMEMBER_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(() => {
    try {
      return Boolean(localStorage.getItem(PARENT_LOGIN_REMEMBER_KEY));
    } catch {
      return true;
    }
  });
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<{ login?: string; password?: string }>({});
  const [forgotEmail, setForgotEmail] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErr: { login?: string; password?: string } = {};
    if (!login.trim()) nextErr.login = "Email / telepon wajib diisi.";
    if (!password) nextErr.password = "Password wajib diisi.";
    setFieldErr(nextErr);
    setBanner(null);
    if (nextErr.login || nextErr.password) return;

    setBusy(true);
    try {
      const session = await parentAppSignIn(login, password);
      try {
        if (remember) localStorage.setItem(PARENT_LOGIN_REMEMBER_KEY, login.trim());
        else localStorage.removeItem(PARENT_LOGIN_REMEMBER_KEY);
      } catch {
        /* ignore */
      }
      onSignedIn(session);
    } catch (err) {
      setPassword("");
      setBanner(err instanceof Error ? err.message : "Email/telepon atau password belum cocok. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = (e: React.FormEvent) => {
    e.preventDefault();
    const value = login.trim() || forgotEmail.trim();
    if (!value) {
      setFieldErr({ login: "Email / telepon wajib diisi." });
      return;
    }
    setForgotEmail(value);
    setFieldErr({});
    setView("sent");
    showToast("Hubungi CS cabang untuk reset password.");
  };

  return (
    <div id="login">
      <div className="lgtop" aria-label="Selamat datang di Step Gym">
        <span className="c1" />
        <span className="c2" />
        <span className="c3" />
        <span className="c4" />
        <div className="brand brand-hero">
          <span className="mark" aria-hidden="true">
            <StepBrandMark size={36} className="brand-logo" />
          </span>
          Step Gym
        </div>
      </div>

      <main className="pane">
        <div className="fc" aria-live="polite">
          {view === "login" && (
            <>
              <div>
                <h2>Masuk</h2>
                <p className="login-sub" style={{ marginTop: 3 }}>
                  Selamat datang kembali. Satu akun untuk semua anak Anda.
                </p>
              </div>
              <div className={`banner${banner ? " show" : ""}`} role="alert">
                <LoginIcon name="warn" size={18} />
                <span>{banner}</span>
              </div>
              <form onSubmit={submitLogin} noValidate style={{ display: "grid", gap: 12 }}>
                <div className={`fld${fieldErr.login ? " bad" : ""}`}>
                  <label htmlFor="parent-login">Email / telepon</label>
                  <div className={`in${fieldErr.login ? " bad" : ""}`}>
                    <span className="ico sky">
                      <LoginIcon name="mail" size={17} />
                    </span>
                    <input
                      id="parent-login"
                      type="text"
                      inputMode="email"
                      placeholder="nama@email.com atau nomor HP"
                      autoComplete="username"
                      value={login}
                      onChange={(e) => {
                        setLogin(e.target.value);
                        setFieldErr((prev) => ({ ...prev, login: undefined }));
                        setBanner(null);
                      }}
                      aria-invalid={Boolean(fieldErr.login)}
                    />
                  </div>
                  <div className="fld-err" role="alert">
                    <LoginIcon name="warn" size={15} />
                    <span>{fieldErr.login}</span>
                  </div>
                </div>

                <div className={`fld${fieldErr.password ? " bad" : ""}`}>
                  <label htmlFor="parent-password">Password</label>
                  <div className={`in${fieldErr.password ? " bad" : ""}`}>
                    <span className="ico sun">
                      <LoginIcon name="lock" size={17} />
                    </span>
                    <input
                      id="parent-password"
                      type={showPw ? "text" : "password"}
                      placeholder="Password Anda"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setFieldErr((prev) => ({ ...prev, password: undefined }));
                        setBanner(null);
                      }}
                      aria-invalid={Boolean(fieldErr.password)}
                    />
            <button
              type="button"
                      className="eye"
                      aria-label={showPw ? "Sembunyikan password" : "Tampilkan password"}
                      onClick={() => setShowPw((v) => !v)}
                    >
                      <LoginIcon name={showPw ? "eyeoff" : "eye"} size={19} />
            </button>
                  </div>
                  <div className="fld-err" role="alert">
                    <LoginIcon name="warn" size={15} />
                    <span>{fieldErr.password}</span>
                  </div>
        </div>

                <div className="row">
                  <label className="chk">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                    Ingat saya
                  </label>
            <button
              type="button"
                    className="lnk"
                    onClick={() => {
                      setView("forgot");
                      setBanner(null);
                      setFieldErr({});
                    }}
                  >
                    Lupa password?
            </button>
          </div>

                <button className="btn-login" type="submit" disabled={busy}>
                  {busy ? (
                    <>
                      <span className="spin" />
                      Memeriksa
                    </>
                  ) : (
                    "Masuk"
                  )}
                </button>
              </form>
              <div className="help">Belum punya akun? Minta CS cabang membuatkan akun Anda.</div>
            </>
          )}

          {view === "forgot" && (
            <>
              <button
                type="button"
                className="back"
                onClick={() => {
                  setView("login");
                  setFieldErr({});
                }}
              >
                <LoginIcon name="back" size={18} /> Kembali
              </button>
              <div>
                <h2>Lupa password?</h2>
                <p className="login-sub" style={{ marginTop: 3 }}>
                  Masukkan email atau nomor HP akun Anda. Reset password dibantu oleh CS cabang.
                </p>
              </div>
              <form onSubmit={submitForgot} noValidate style={{ display: "grid", gap: 12 }}>
                <div className={`fld${fieldErr.login ? " bad" : ""}`}>
                  <label htmlFor="parent-forgot-login">Email / telepon</label>
                  <div className={`in${fieldErr.login ? " bad" : ""}`}>
                    <span className="ico sky">
                      <LoginIcon name="mail" size={17} />
              </span>
                    <input
                      id="parent-forgot-login"
                      type="text"
                      inputMode="email"
                      placeholder="nama@email.com atau nomor HP"
                      value={login}
                      onChange={(e) => {
                        setLogin(e.target.value);
                        setFieldErr((prev) => ({ ...prev, login: undefined }));
                      }}
                    />
          </div>
                  <div className="fld-err" role="alert">
                    <LoginIcon name="warn" size={15} />
                    <span>{fieldErr.login}</span>
                  </div>
                </div>
                <button className="btn-login" type="submit">
                  Lanjut
                </button>
              </form>
            </>
          )}

          {view === "sent" && (
            <>
              <div className="okc pop">
                <LoginIcon name="ck" size={34} />
      </div>
              <div>
                <h2>Hubungi CS cabang</h2>
                <p className="login-sub" style={{ marginTop: 3 }}>
                  Untuk akun <b>{forgotEmail || login}</b>, minta CS cabang mengatur ulang password Parent App.
                  Reset otomatis via email belum tersedia.
                </p>
              </div>
              <button
                type="button"
                className="btn-login"
                onClick={() => {
                  setView("login");
                  setFieldErr({});
                }}
              >
                Kembali masuk
              </button>
              <div className="help">Bawa identitas orang tua saat meminta bantuan di cabang.</div>
            </>
          )}
        </div>
      </main>

      <div className="lgground" aria-hidden="true">
        <svg className="lgwaves" viewBox="0 0 400 112" preserveAspectRatio="none">
          <path className="w1" d="M0 40 C60 14 120 16 190 38 S330 64 400 26 V112 H0z" />
          <path className="w2" d="M0 66 C70 44 130 46 200 64 S340 86 400 56 V112 H0z" />
          <path className="w3" d="M0 90 C80 74 150 76 220 88 S350 102 400 82 V112 H0z" />
        </svg>
        <svg className="gi gi1" viewBox="0 0 48 48" aria-hidden>
          <path d="M12 40 L24 8 L36 40z" fill="#EF7C5C" stroke="#10283C" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M8 40 H40" stroke="#10283C" strokeWidth="2.5" />
        </svg>
        <svg className="gi gi2" viewBox="0 0 48 48" aria-hidden>
          <path
            d="M24 8 l4 9 10 1.5 -7.5 7 2 10 -8.5-5 -8.5 5 2-10 -7.5-7 10-1.5z"
            fill="#EDBF47"
            stroke="#10283C"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
        <svg className="gi gi3" viewBox="0 0 48 48" aria-hidden>
          <circle cx="24" cy="24" r="16" fill="#fff" stroke="#10283C" strokeWidth="2.5" />
          <path d="M8 24 H40 M24 8 V40" stroke="#10283C" strokeWidth="2" />
        </svg>
        </div>

      <div className={`login-toast${toast ? " show" : ""}`} role="status">
        {toast}
      </div>
    </div>
  );
}

function ParentShell({ session, onSignOut }: { session: ParentAppSession; onSignOut: () => void }) {
  const today = localISODate();
  const [tab, setTab] = useState<Tab>("home");
  const [page, setPage] = useState<"main" | "akun" | "qr">("main");
  const [jTab, setJTab] = useState<JTab>("next");
  const [weekStart, setWeekStart] = useState(() => mondayOf(localISODate()));
  const [children, setChildren] = useState<ParentAppChild[]>([]);
  const [kidId, setKidId] = useState<string>("");
  const [invoices, setInvoices] = useState<ParentAppInvoiceItem[]>([]);
  const [sessions, setSessions] = useState<ParentBoardSession[]>([]);
  const [packages, setPackages] = useState<ParentCatalogPackage[]>([]);
  const [programLabels, setProgramLabels] = useState<string[]>([]);
  const [classByKid, setClassByKid] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [qr, setQr] = useState<ParentCheckinQr | null>(null);
  const [bookPkgId, setBookPkgId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [reports, setReports] = useState<ParentChildReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [reportOpenId, setReportOpenId] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<string[]>([]);

  const kid = children.find((c) => c.id === kidId) ?? children[0] ?? null;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const loadForKid = useCallback(async (studentId: string) => {
    if (!studentId) {
      setSessions([]);
      setProgramLabels([]);
      return;
    }
    const [board, progInv] = await Promise.all([
      listParentSessionBoard(session.id, session.parent_code, studentId, addDaysISO(today, -45), addDaysISO(today, 45)),
      listParentProgramsAndInvoices(session.id, session.parent_code),
    ]);
    setSessions(board);
    setInvoices(progInv.invoices);
    setProgramLabels(childClassLabels(progInv.children.find((c) => c.id === studentId), today));
    setClassByKid(Object.fromEntries(progInv.children.map((c) => [c.id, childClassLabels(c, today).join(", ")])));
  }, [session.id, session.parent_code, today]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [family, progInv, catalog] = await Promise.all([
        listParentFamily(session.id, session.parent_code),
        listParentProgramsAndInvoices(session.id, session.parent_code),
        listParentCatalogPackages(session.id, session.parent_code).catch(() => [] as ParentCatalogPackage[]),
      ]);
      setChildren(family);
      setInvoices(progInv.invoices);
      setPackages(catalog);
      const nextKid = (kidId && family.some((c) => c.id === kidId) ? kidId : family[0]?.id) ?? "";
      setKidId(nextKid);
      if (nextKid) await loadForKid(nextKid);
      else {
        setSessions([]);
        setProgramLabels([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data Parent App.");
    } finally {
      setLoading(false);
    }
  }, [session.id, session.parent_code, kidId, loadForKid]);

  useEffect(() => {
    void reload();
    // initial + session change only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, session.parent_code]);

  useEffect(() => {
    if (!kidId) return;
    void loadForKid(kidId).catch((err) => {
      setError(err instanceof Error ? err.message : "Gagal memuat data anak.");
    });
  }, [kidId, loadForKid]);

  useEffect(() => {
    let cancelled = false;
    void listParentQuotes(session.id, session.parent_code)
      .then((rows) => {
        if (!cancelled) setQuotes(rows);
      })
      .catch(() => {
        if (!cancelled) setQuotes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [session.id, session.parent_code]);

  useEffect(() => {
    if (!kidId) {
      setReports([]);
      return;
    }
    let cancelled = false;
    setReportOpenId(null);
    setReportsLoading(true);
    void listParentChildReports(session.id, session.parent_code, kidId)
      .then((rows) => {
        if (!cancelled) {
          setReports(rows);
          setReportsError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setReports([]);
          setReportsError(err instanceof Error ? err.message : "Gagal memuat report.");
        }
      })
      .finally(() => {
        if (!cancelled) setReportsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kidId, session.id, session.parent_code]);

  const weekEnd = sundayOf(weekStart);
  const upcomingAll = useMemo(
    () => sessions.filter((s) => s.session_date >= today && s.status !== "cancelled").sort((a, b) => `${a.session_date}${a.start_time}`.localeCompare(`${b.session_date}${b.start_time}`)),
    [sessions, today],
  );
  const upcoming = useMemo(
    () => upcomingAll.filter((s) => s.session_date >= weekStart && s.session_date <= weekEnd),
    [upcomingAll, weekStart, weekEnd],
  );
  const makeupSlots = useMemo(
    () => upcomingAll.filter((s) => s.session_date > today && s.makeup_status !== "pending"),
    [upcomingAll, today],
  );
  const history = useMemo(
    () => sessions.filter((s) => s.session_date < today).sort((a, b) => `${b.session_date}${b.start_time}`.localeCompare(`${a.session_date}${a.start_time}`)),
    [sessions, today],
  );
  const makeupLeft = useMemo(() => {
    const absents = history.filter((s) => s.attendance_status === "absent").length;
    const usedOrPending = sessions.filter((s) => s.makeup_status === "pending" || s.makeup_status === "approved").length;
    return Math.max(0, absents - usedOrPending);
  }, [history, sessions]);
  const makeupValidLabel = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  }, []);
  const nextSess = upcomingAll[0] ?? null;

  const weekLabel = `${dayNum(weekStart)} ${monthShort(weekStart)} – ${dayNum(weekEnd)} ${monthShort(weekEnd)}`;
  const unpaid = invoices.filter((i) => i.student_id === kid?.id && (i.status === "due" || i.status === "overdue"));
  const paid = invoices.filter((i) => i.student_id === kid?.id && i.status === "paid");
  const unrated = history.find((s) => (s.attendance_status === "present" || s.status === "done") && !s.rating);
  const monthSessions = sessions.filter((s) => s.session_date.slice(0, 7) === today.slice(0, 7));

  const openQr = async () => {
    try {
      setBusy(true);
      const row = await issueParentCheckinQr(session.id, session.parent_code, {
        studentId: kid?.id,
        pickupId: kid?.pickups?.[0]?.id,
        allowLegacyFallback: children.length <= 1,
      });
      setQr(row);
      setPage("qr");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "QR belum tersedia.");
    } finally {
      setBusy(false);
    }
  };

  /** Penjemput diganti di layar QR: terbitkan QR baru untuk anak yang sama dengan penjemput terpilih. */
  const changeQrPickup = async (pickupId: string) => {
    try {
      const row = await issueParentCheckinQr(session.id, session.parent_code, {
        studentId: kid?.id,
        pickupId,
        allowLegacyFallback: children.length <= 1,
      });
      setQr(row);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memperbarui penjemput.");
    }
  };

  const kidRow = (
    <div className="kids kidrow">
      {children.map((c) => (
        <button key={c.id} type="button" className={`kc ${c.id === kid?.id ? "on" : ""}`} onClick={() => setKidId(c.id)}>
          <i>{initials(c.preferred_name || c.student_name)}</i>
          {c.preferred_name || c.student_name}
        </button>
      ))}
      <button type="button" className="kc add" onClick={() => setSheet({ type: "addKid" })}>+ Tambah anak</button>
                </div>
  );

  const localeDate = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const unpaidTotal = unpaid.reduce((a, b) => a + Number(b.total_amount) - Number(b.paid_amount), 0);
  const presentMonth = monthSessions.filter((s) => s.attendance_status === "present").length;

  const header = (sub: string, title: ReactNode, big = false) => (
    <div className={big ? "hd big" : "hd"}>
      <div>
        {sub ? <div className="hello">{sub}</div> : null}
        <h1>{title}</h1>
                </div>
      <div className="hd-act">
        <div className="hd-date">{localeDate}</div>
        <button type="button" className="btn blue sm" disabled={busy || !kid} onClick={() => void openQr()}>
          QR check-in
        </button>
              </div>
      <button type="button" className="av av-p" aria-label="Akun" onClick={() => setPage("akun")}>
        {(session.name || "").trim().charAt(0).toUpperCase() || "?"}
      </button>
    </div>
  );

  const goTab = (next: Tab) => {
    setPage("main");
    setTab(next);
  };

  const todoItems: { color: string; title: string; sub: string; action?: React.ReactNode }[] = [];
  if (kid) {
    unpaid.slice(0, 2).forEach((bill) => {
      todoItems.push({
        color: "var(--sun)",
        title: `Tagihan ${bill.package_label}`,
        sub: `${formatRp(bill.total_amount)} · jatuh tempo ${bill.due_date}`,
        action: <button type="button" className="btn blue sm" onClick={() => setSheet({ type: "pay", invoice: bill })}>Bayar</button>,
      });
    });
    if (unrated) {
      todoItems.push({
        color: "var(--blue)",
        title: `Beri rating sesi ${dayShort(unrated.session_date)} ${dayNum(unrated.session_date)}`,
        sub: unrated.topic || unrated.level_name,
        action: <button type="button" className="btn blue sm" onClick={() => setSheet({ type: "rate", session: unrated })}>Beri rating</button>,
      });
    }
    if (nextSess) {
      todoItems.push({
        color: "var(--sky)",
        title: `Jadwal berikutnya ${dayShort(nextSess.session_date)} ${dayNum(nextSess.session_date)}`,
        sub: `${nextSess.start_time} · ${nextSess.program_name} · ${nextSess.level_name}`,
        action: <button type="button" className="btn line sm" onClick={() => { setTab("jadwal"); setJTab("next"); }}>Lihat</button>,
      });
    }
  }

  const nextHero = nextSess ? (
    <div className="card hero next">
      <span className="c1" />
      <span className="c2" />
      <span className="pill">
        {nextSess.session_date === today ? "Hari ini" : `${dayShort(nextSess.session_date)} ${dayNum(nextSess.session_date)}`} · {nextSess.start_time}
                </span>
      <h2>{nextSess.skill_focus?.trim() || "Belum ada informasi"}</h2>
      <div className="sub">
        {nextSess.program_name} · {nextSess.level_name}
        {nextSess.room_name ? ` · ${nextSess.room_name}` : ""}
              </div>
      <div style={{ marginTop: 8 }}>
        {nextSess.session_date === today ? (
          <button type="button" className="btn navy" disabled={busy} onClick={() => void openQr()}>
            Tunjukkan QR check-in
          </button>
        ) : (
          <button
            type="button"
            className="btn navy"
            onClick={() => {
              goTab("jadwal");
              setJTab("next");
            }}
          >
            Lihat jadwal
          </button>
                          )}
                        </div>
                  </div>
                ) : (
    <div className="card hero next">
      <span className="c1" />
      <span className="c2" />
      <h2>Belum ada jadwal</h2>
      <div className="sub">
        {programLabels.length ? "Belum ada sesi terbit untuk program anak ini." : "Program kelas anak belum di-set. Hubungi Front Desk."}
              </div>
      <div style={{ marginTop: 8 }}>
              <button
                type="button"
          className="btn navy"
          onClick={() => {
            goTab("jadwal");
            setJTab("book");
          }}
        >
          Booking paket
              </button>
            </div>
      </div>
    );

  return (
    <div id="app">
      <div id="shell">
        <aside id="side">
          <div className="sb-brand">
            <span className="mark" aria-hidden>
              <StepBrandMark size={64} className="sb-logo" />
            </span>
          </div>
          <div className="sb-kids">
            <div className="sb-lbl">Anak</div>
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`sb-kid ${c.id === kid?.id ? "on" : ""}`}
                onClick={() => {
                  setKidId(c.id);
                  setPage("main");
                  setTab("home");
                }}
              >
                <i>{initials(c.preferred_name || c.student_name)}</i>
                <span>
                  {c.preferred_name || c.student_name}
                  <small>{classByKid[c.id] || "Program belum di-set"}</small>
                </span>
              </button>
            ))}
            <button type="button" className="sb-kid add" onClick={() => setSheet({ type: "addKid" })}>
              + Tambah anak
            </button>
                        </div>
          <nav className="sb-nav" aria-label="Menu utama">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={page === "main" && tab === t.id ? "on" : ""}
                onClick={() => {
                  setPage("main");
                  setTab(t.id);
                }}
              >
                <NavIcon id={t.id} />
                {t.label}
              </button>
            ))}
            <button type="button" className={page === "akun" ? "on" : ""} onClick={() => setPage("akun")}>
              <AkunNavIcon />
              Akun
            </button>
          </nav>
          <div className="sb-foot">
            <div className="sb-user">
              <div className="av" aria-hidden>
                {initials(session.name)}
                    </div>
              <div>
                <b>{session.name}</b>
                <small>Parent</small>
              </div>
            </div>
            <button type="button" className="sb-btn" onClick={() => setSheet({ type: "cs" })}>
              Hubungi CS
            </button>
            <button type="button" className="sb-out" onClick={onSignOut}>
              <LogoutIcon size={16} />
              Keluar
            </button>
          </div>
        </aside>
        <div className="pg">
          <div className={`screen ${page === "qr" ? "qrmode" : ""}`}>
        {loading ? (
          <div className="wrap"><div className="card flat"><div className="sub">Memuat data...</div></div></div>
        ) : error ? (
          <div className="wrap"><div className="card"><div className="sec">Tidak bisa memuat data</div><div className="sub">{error}</div><button type="button" className="btn blue" onClick={() => void reload()}>Coba lagi</button></div></div>
        ) : page === "akun" ? (
          <AkunView
            session={session}
            childrenList={children}
            kid={kid}
            classByKid={classByKid}
            onBack={() => setPage("main")}
            onPick={(id) => { setKidId(id); setPage("main"); setTab("home"); }}
            onAddKid={() => setSheet({ type: "addKid" })}
            onAddPick={() => setSheet({ type: "addPick" })}
            onDeletePick={async (id) => {
              try {
                await deleteParentPickup(session.id, session.parent_code, id);
                showToast("Penjemput dihapus");
                await reload();
              } catch (err) {
                showToast(err instanceof Error ? err.message : "Gagal menghapus");
              }
            }}
            onCs={() => setSheet({ type: "cs" })}
            onSignOut={onSignOut}
          />
        ) : page === "qr" ? (
          <QrView qr={qr} kid={kid} next={nextSess} onBack={() => setPage("main")} onPickupChange={changeQrPickup} />
        ) : tab === "home" ? (
          <div className="wrap">
            {header("", <><span className="hi">Halo,</span> <b>{session.name}</b></>, true)}
            {kidRow}
            <div className="cols">
              <div className="main">
                <div className="stats">
                  <button
                    type="button"
                    className="stat"
                    onClick={() => {
                      goTab("jadwal");
                      setJTab("next");
                    }}
                  >
                    <span className="k">Sesi berikutnya</span>
                    <span className="v">{nextSess ? `${dayShort(nextSess.session_date)} ${dayNum(nextSess.session_date)}` : "—"}</span>
                    <span className="s">
                      {nextSess ? `${nextSess.start_time} · ${nextSess.topic || nextSess.level_name}` : "Belum ada jadwal"}
                    </span>
                  </button>
                  <button type="button" className="stat" onClick={() => goTab("tagihan")}>
                    <span className="k">Tagihan</span>
                    <span className="v">{formatRp(unpaidTotal)}</span>
                    <span className="s">{unpaid.length ? `${unpaid.length} belum dibayar` : "Semua beres"}</span>
                  </button>
                </div>
                <QuoteCard name={kid?.preferred_name || kid?.student_name || "Anak"} quotes={quotes} />
                {nextHero}
              </div>
              <aside className="aside">
                <div className="card">
                  <div className="row">
                    <div className="sec">Perlu perhatian</div>
                    {todoItems.length ? <span className="chip bad">{todoItems.length}</span> : <span className="chip ok">Beres</span>}
                  </div>
                  {todoItems.length === 0 ? (
                    <div className="sub">Semua sudah beres. Tidak ada yang perlu dilakukan.</div>
                  ) : (
                    todoItems.map((item) => (
                      <div className="todo" key={item.title}>
                        <span className="mk" style={{ background: item.color }} />
                        <div className="tx">
                          <div className="t">{item.title}</div>
                          <div className="sub">{item.sub}</div>
                        </div>
                        {item.action}
                      </div>
                    ))
                  )}
                </div>

                <div className="card">
                  <div className="row">
                    <div className="sec">Kehadiran bulan ini</div>
                    <span className="chip ok">{presentMonth} hadir</span>
            </div>
                  <div className="dots7">
                    {monthSessions.length === 0 ? (
                      <span className="sub">Belum ada sesi bulan ini.</span>
                    ) : (
                      monthSessions.map((s) => (
                        <span
                          key={`${s.slot_id}-${s.session_date}`}
                          className={`ad ${s.attendance_status === "present" ? "hz" : s.attendance_status === "absent" ? "iz" : ""}`}
                          title={`${s.session_date} ${s.start_time}`}
                        >
                          {dayNum(s.session_date)}
                        </span>
                      ))
                    )}
                  </div>
                  <div className="sub hz-note">Hijau hadir, merah absen/izin, abu-abu belum berlangsung.</div>
                </div>
              </aside>
            </div>
          </div>
        ) : tab === "jadwal" ? (
          <div className="wrap">
            {header("", "Jadwal", true)}
            {kidRow}
            <div className="seg">
              <button type="button" className={jTab === "next" ? "on" : ""} onClick={() => setJTab("next")}>Mendatang</button>
              <button type="button" className={jTab === "hist" ? "on" : ""} onClick={() => setJTab("hist")}>Riwayat</button>
              <button type="button" className={jTab === "book" ? "on" : ""} onClick={() => setJTab("book")}>Booking</button>
            </div>

            {jTab === "next" && (
              <>
                <button
                  type="button"
                  className="btn makeup-btn"
                  onClick={() => setSheet({ type: "makeup", slots: makeupSlots })}
                >
                  Booking makeup
                </button>

                <div className="card flat">
                  <div className="row">
                    <button
                      type="button"
                      className="btn line sm"
                aria-label="Minggu sebelumnya"
                onClick={() => setWeekStart(addDaysISO(weekStart, -7))}
              >
                      ‹
              </button>
                    <div style={{ textAlign: "center", flex: 1 }}>
                      <div className="t">Minggu ini</div>
                      <div className="sub">{weekLabel}</div>
                    </div>
              <button
                type="button"
                      className="btn line sm"
                aria-label="Minggu berikutnya"
                onClick={() => setWeekStart(addDaysISO(weekStart, 7))}
              >
                      ›
              </button>
            </div>
                  {weekStart !== mondayOf(today) && (
                    <button type="button" className="btn line sm" style={{ width: "100%" }} onClick={() => setWeekStart(mondayOf(today))}>
                      Kembali ke minggu ini
                    </button>
                  )}
          </div>

                {upcoming.length === 0 ? (
                  <div className="card flat" style={{ alignItems: "center", textAlign: "center", padding: 24 }}>
                    <div className="sub">{programLabels.length ? "Tidak ada jadwal di minggu ini." : "Program kelas anak belum di-set, jadi jadwal belum tersedia. Hubungi Front Desk."}</div>
                    <button type="button" className="btn blue sm" onClick={() => setJTab("book")}>Booking paket</button>
                  </div>
                ) : (
                  <div className="sch-grid">
                    {upcoming.map((s) => (
                      <SessionCard
                        key={`${s.slot_id}-${s.session_date}`}
                        s={s}
                        today={today}
                        mode="next"
                        onRate={() => setSheet({ type: "rate", session: s })}
                        onIzin={() => setSheet({ type: "izin", session: s })}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {jTab === "hist" && (
              history.length === 0 ? (
                <div className="card flat"><div className="sub">Belum ada riwayat sesi.</div></div>
              ) : (
                <div className="sch-grid">
                  {history.map((s) => (
                    <SessionCard key={`${s.slot_id}-${s.session_date}`} s={s} today={today} mode="hist" onRate={() => setSheet({ type: "rate", session: s })} />
                  ))}
                </div>
              )
            )}

            {jTab === "book" && (
              <div className="card">
                <div className="lbl">Pilih paket</div>
                <div className="sub">Paket dari menu Paket & Harga admin. Satu daftar — tanpa pemisahan Monthly/Add-on.</div>
                {packages.length === 0 ? (
                  <div className="sub">Belum ada paket aktif yang bisa dibooking.</div>
                ) : packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    className={`opt ${bookPkgId === pkg.id ? "on" : ""}`}
                    onClick={() => setBookPkgId(pkg.id)}
                  >
                      <div>
                      <div className="t">{pkg.name}</div>
                      <span>
                        {pkg.credits ? `${pkg.credits} sesi` : "Paket"}
                        {pkg.programs.length ? ` · ${pkg.programs.map((p) => p.level_name).slice(0, 2).join(", ")}` : ""}
                      </span>
                    </div>
                    <b>{formatRp(pkg.amount)}</b>
                  </button>
                ))}
                    <button
                      type="button"
                  className="btn blue"
                  disabled={!bookPkgId || !kid || busy}
                  onClick={async () => {
                    if (!kid || !bookPkgId) return;
                    setBusy(true);
                    try {
                      const res = await bookParentPackage({
                        parentId: session.id,
                        parentCode: session.parent_code,
                        studentId: kid.id,
                        packageId: bookPkgId,
                      });
                      showToast(`Tagihan ${res.package_name} dibuat`);
                      setBookPkgId("");
                      setTab("tagihan");
                      await reload();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : "Gagal booking");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Buat tagihan
                    </button>
                <div className="sub">Jadwal/program aktif setelah pembayaran diverifikasi CS.</div>
              </div>
            )}
          </div>
        ) : tab === "tagihan" ? (
          <div className="wrap">
            {header("", "Tagihan", true)}
            {kidRow}
            <div className="cols rev">
              <div className="main">
                {unpaid.length > 0 && <div className="sec">Belum dibayar</div>}
                {unpaid.map((b) => (
                  <div className="card" key={b.id}>
                    <div className="row">
                      <div>
                        <div className="t">{b.package_label}</div>
                        <div className="sub">{b.student_name} · {b.invoice_number || "—"} · sebelum {b.due_date}</div>
                      </div>
                      {invoiceChip(b.status)}
                    </div>
                    <div className="row">
                      <b style={{ fontSize: 19 }}>{formatRp(b.total_amount)}</b>
                      <button type="button" className="btn blue sm" onClick={() => setSheet({ type: "pay", invoice: b })}>Bayar</button>
                    </div>
                  </div>
                ))}
                <div className="sec">Riwayat lunas</div>
                {paid.length === 0 ? (
                  <div className="card flat"><div className="sub">Belum ada riwayat.</div></div>
                ) : (
                  paid.map((b) => (
                    <div className="card" key={b.id}>
                      <div className="row">
                        <div>
                          <div className="t">{b.package_label}</div>
                          <div className="sub">{b.student_name} · {b.invoice_number || "—"}</div>
            </div>
                        {invoiceChip(b.status)}
                      </div>
                      <b style={{ fontSize: 19 }}>{formatRp(b.total_amount)}</b>
                    </div>
                  ))
                )}
              </div>
              <aside className="aside">
                <div className="card mini sun" style={{ padding: 16 }}>
                  <div className="k">Perlu dibayar</div>
                  <div className="big">{formatRp(unpaidTotal)}</div>
                  <div className="s">{unpaid.length ? `${unpaid.length} tagihan belum dibayar` : "Semua tagihan sudah beres"}</div>
                </div>
              </aside>
            </div>
          </div>
        ) : (
          <ReportView
            reports={reports}
            loading={reportsLoading}
            error={reportsError}
            kidName={kid?.preferred_name || kid?.student_name || "Anak"}
            kidProgram={programLabels[0] ?? ""}
            headerNode={header("", "Report", true)}
            kidRowNode={kidRow}
            openId={reportOpenId}
            onOpen={setReportOpenId}
          />
        )}
          </div>

          {page === "main" && (
            <div className="navw">
              <nav className="nav">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={tab === t.id ? "on" : ""}
                    onClick={() => {
                      setPage("main");
                      setTab(t.id);
                    }}
                  >
                    <NavIcon id={t.id} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </nav>
          </div>
          )}
      </div>
    </div>

      {sheet && (
        <SheetView
          sheet={sheet}
          session={session}
          kid={kid}
          makeupLeft={makeupLeft}
          makeupValidLabel={makeupValidLabel}
          busy={busy}
          onClose={() => setSheet(null)}
          onToast={showToast}
          setBusy={setBusy}
          onReload={reload}
          onRated={async (s, stars, coach, note) => {
            await rateParentSession({
              parentId: session.id,
              parentCode: session.parent_code,
              studentId: s.student_id,
              slotId: s.slot_id,
              sessionId: s.session_id,
              sessionDate: s.session_date,
              sessionStars: stars,
              coachStars: coach,
              comment: note,
            });
            setSheet(null);
            showToast("Rating tersimpan");
            await reload();
          }}
          onMakeup={async (slot) => {
            const result = await requestParentMakeup(
              session.id,
              session.parent_code,
              slot.student_id,
              slot.slot_id,
              slot.session_date,
              `Makeup Parent App · ${slot.program_name} · ${slot.level_name} · ${slot.start_time}`,
            );
            setSheet(null);
            showToast(result.already ? "Pengajuan makeup untuk slot ini sudah ada di CS" : "Makeup terkirim ke dashboard CS");
            await reload();
          }}
          onLeave={async (slot, reason, note) => {
            const result = await requestParentLeave({
              parentId: session.id,
              parentCode: session.parent_code,
              studentId: slot.student_id,
              slotId: slot.slot_id,
              sessionDate: slot.session_date,
              reason,
              note,
            });
            setSheet(null);
            showToast(
              result.already
                ? (result.status === "approved" ? "Izin untuk sesi ini sudah disetujui" : "Pengajuan izin untuk sesi ini sedang diproses CS")
                : "Izin terkirim. CS akan mengonfirmasi.",
            );
            await reload();
          }}
          onSavedKid={async () => { setSheet(null); await reload(); }}
          onSavedPick={async () => { setSheet(null); await reload(); }}
        />
      )}

      <div className={`toast ${toast ? "show" : ""}`} role="status">{toast}</div>
    </div>
  );
}

function IconClock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  );
}
function IconPeople() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20c-.4-2-1.4-3.5-3-4.5" />
    </svg>
  );
}

function SessionCard({
  s, today, mode, onRate, onIzin,
}: {
  s: ParentBoardSession;
  today: string;
  mode: "next" | "hist";
  onRate: () => void;
  onIzin?: () => void;
}) {
  const title = s.skill_focus?.trim() || s.topic || s.level_name;
  const isToday = s.session_date === today && mode === "next";
  const leavePending = s.leave_status === "pending";
  const leaveApproved = s.leave_status === "approved";
  const leaveRejected = s.leave_status === "rejected";
  /** Hanya sesi makeup yang sudah disetujui CS — bukan jadwal reguler. */
  const isMakeup = s.makeup_status === "approved";

  const cardMod = [
    "sch-card",
    isToday ? "today" : "",
    leavePending ? "pending" : "",
    isMakeup && !leavePending ? "makeup" : "",
  ].filter(Boolean).join(" ");

  let chipText = "Upcoming";
  if (s.attendance_status === "absent") chipText = "Izin/Absen";
  else if (s.attendance_status === "present" || s.status === "done") chipText = "Selesai";
  else if (leavePending) chipText = "Izin diproses";
  else if (leaveApproved) chipText = "Izin disetujui";
  else if (leaveRejected) chipText = "Izin ditolak";
  else if (isMakeup) chipText = "★ Makeup";

  return (
    <article className={cardMod}>
      <div className="sch-date">
        <span className="dow">{dayShort(s.session_date)}</span>
        <span className="day">{dayNum(s.session_date)}</span>
        <span className="mon">{monthShort(s.session_date)}</span>
        {isToday ? <span className="today-pill">Hari ini</span> : null}
      </div>
      <div className="sch-body">
        <div className="sch-head">
          <div>
            <h3 className="sch-title">{title}</h3>
            <div className="sch-meta">
              <span><IconClock />{s.start_time}</span>
              <span><IconPeople />{s.program_name} · {s.level_name}</span>
            </div>
          </div>
          <span className="sch-chip">{chipText}</span>
        </div>

        {mode === "next" && leavePending ? (
          <div className="sch-note">
            <i className="dot" />
            <div>
              <b>Menunggu konfirmasi CS</b>
              <span>{s.leave_reason ? `Alasan: ${s.leave_reason}` : "Pengajuan izin sedang diproses"}</span>
            </div>
          </div>
        ) : null}
        {mode === "next" && leaveApproved ? (
          <div className="sch-note ok">
            <i className="dot" />
            <div>
              <b>Izin sudah disetujui</b>
              <span>{s.leave_reason ? `Alasan: ${s.leave_reason}` : "CS telah menyetujui izin sesi ini"}</span>
            </div>
          </div>
        ) : null}
        {mode === "next" && leaveRejected ? (
          <div className="sch-note bad">
            <i className="dot" />
            <div>
              <b>Izin ditolak</b>
              <span>{s.leave_reason ? `Alasan: ${s.leave_reason}` : "Pengajuan izin ditolak CS"}</span>
            </div>
          </div>
        ) : null}

        {mode === "next" && !leavePending && !leaveApproved ? (
          <div className="sch-actions">
            {onIzin ? (
              <button type="button" className="sch-btn sch-btn-izin" onClick={onIzin}>
                {leaveRejected ? "Ajukan ulang" : "Ajukan izin"}
              </button>
            ) : null}
          </div>
        ) : null}

        {mode === "hist" && (s.attendance_status === "present" || s.status === "done") ? (
          <div className="sch-actions">
            {s.rating ? (
              <span className="sch-meta">Sesi {"★".repeat(s.rating.session_stars)} · Coach {"★".repeat(s.rating.coach_stars)}</span>
            ) : (
              <button type="button" className="sch-btn sch-btn-izin" onClick={onRate}>Beri rating</button>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function AkunView({
  session, childrenList, kid, classByKid, onBack, onPick, onAddKid, onAddPick, onDeletePick, onCs, onSignOut,
}: {
  session: ParentAppSession;
  classByKid: Record<string, string>;
  childrenList: ParentAppChild[];
  kid: ParentAppChild | null;
  onBack: () => void;
  onPick: (id: string) => void;
  onAddKid: () => void;
  onAddPick: () => void;
  onDeletePick: (id: string) => void;
  onCs: () => void;
  onSignOut: () => void;
}) {
  const pickups = kid?.pickups ?? [];
  return (
    <div className="wrap">
      <button type="button" className="back only-m" onClick={onBack}>‹ Kembali</button>
      <h1>Akun dan anak</h1>
      <div className="card">
        <div className="row">
                      <div>
            <div className="t">{session.name}</div>
            <div className="sub">{session.phone || session.email || "—"}</div>
                      </div>
          <span className="chip">Parent</span>
                    </div>
                    </div>
      <div className="row">
        <div className="sec">Anak</div>
        <button type="button" className="btn sm blue" onClick={onAddKid}>Tambah anak</button>
                  </div>
      <div className="card">
        {childrenList.map((c) => (
          <div className="sk" key={c.id}>
            <div className="date">
              <div className="av" style={{ width: 38, height: 38, borderRadius: 12, fontSize: 13, display: "grid", placeItems: "center" }}>
                {initials(c.preferred_name || c.student_name)}
              </div>
                  <div>
                <div className="t">{c.preferred_name || c.student_name}</div>
                <div className="sub">{classByKid[c.id] || "Program belum di-set"}</div>
                  </div>
            </div>
            {c.id === kid?.id ? <span className="chip ok">Dipilih</span> : (
              <button type="button" className="chip" style={{ border: 0 }} onClick={() => onPick(c.id)}>Pilih</button>
            )}
                </div>
              ))}
            </div>
      <div className="row">
        <div className="sec">Penjemput resmi</div>
        <button type="button" className="btn sm blue" onClick={onAddPick} disabled={!kid}>Tambah</button>
      </div>
      <div className="card">
        {pickups.length === 0 ? <div className="sub">Belum ada penjemput.</div> : pickups.map((p) => (
          <div className="sk" key={p.id}>
            <div>
              <div className="t">{p.name}</div>
              <div className="sub">{p.relationship} · {p.contact || "—"}</div>
            </div>
            {pickups.length > 1 && (
              <button type="button" className="chip bad" style={{ border: 0 }} onClick={() => onDeletePick(p.id)}>Hapus</button>
            )}
      </div>
        ))}
        </div>
      <button type="button" className="btn logout" onClick={onSignOut}>
        <LogoutIcon />
        Keluar
      </button>
    </div>
  );
}

function QrView({
  qr, kid, next, onBack, onPickupChange,
}: {
  qr: ParentCheckinQr | null;
  kid: ParentAppChild | null;
  next: ParentBoardSession | null;
  onBack: () => void;
  onPickupChange: (pickupId: string) => Promise<void>;
}) {
  const pickups = kid?.pickups ?? [];
  const [pickupId, setPickupId] = useState(pickups[0]?.id ?? "");
  const [secLeft, setSecLeft] = useState(0);
  const kidName = kid?.preferred_name || kid?.student_name || qr?.child_first_name || "Anak";
  const sessionLabel = next
    ? `${String(next.start_time).slice(0, 5).replace(":", ".")} · ${next.level_name}`
    : qr?.session_time && qr?.class_name
      ? `${String(qr.session_time).slice(0, 5).replace(":", ".")} · ${qr.class_name}`
      : "Tidak ada sesi";
  const qrSrc = qr?.qr_payload
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(qr.qr_payload)}`
    : "";

  useEffect(() => {
    if (pickups[0]?.id) setPickupId((prev) => prev || pickups[0].id);
  }, [pickups]);

  useEffect(() => {
    if (!qr?.expires_at) {
      setSecLeft(0);
      return;
    }
    const tick = () => {
      const ms = new Date(qr.expires_at).getTime() - Date.now();
      setSecLeft(Math.max(0, Math.floor(ms / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [qr?.expires_at]);

  const countdown = `${Math.floor(secLeft / 60)}:${String(secLeft % 60).padStart(2, "0")}`;

  return (
    <div className="qr">
      <span className="o1" /><span className="o2" /><span className="o3" />
      <div className="wrap qr-wrap">
        <button type="button" className="back" onClick={onBack}>‹ Kembali</button>
        <div className="qr-title">Check-in</div>
        <div className="qr-hello">
          <h1>Hai, {kidName}!</h1>
          <p>Tunjukkan ke kakak CS ya</p>
            </div>
        <div className="qrbox">
          {qrSrc ? (
            <img src={qrSrc} alt="QR check-in" width={220} height={220} />
          ) : (
            <div className="qrbox-empty">QR tidak tersedia</div>
          )}
        </div>
        <div className="cd">Kode baru dalam {countdown}</div>
        <div className="qinfo">
          <div>
            <small>Sesi</small>
            <b>{sessionLabel}</b>
              </div>
          <div>
            <small>Penjemput</small>
            {pickups.length > 0 ? (
              <select value={pickupId} onChange={(e) => { setPickupId(e.target.value); void onPickupChange(e.target.value); }} aria-label="Pilih penjemput">
                {pickups.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            ) : (
              <b>{qr?.pickup_name || "—"}</b>
            )}
          </div>
            </div>
        <div className="qr-foot">
          <span>HP tidak ada? Kartu member juga bisa di-scan.</span>{" "}
          <button type="button" className="lnk">Lihat kartu member</button>
        </div>
      </div>
    </div>
  );
}

function SheetView({
  sheet, session, kid, busy, onClose, onToast, setBusy, onReload, onRated, onMakeup, onLeave, onSavedKid, onSavedPick,
}: {
  sheet: Exclude<Sheet, null>;
  session: ParentAppSession;
  kid: ParentAppChild | null;
  makeupLeft?: number;
  makeupValidLabel?: string;
  busy: boolean;
  onClose: () => void;
  onToast: (m: string) => void;
  setBusy: (v: boolean) => void;
  onReload: () => Promise<void>;
  onRated: (s: ParentBoardSession, stars: number, coach: number, note: string) => Promise<void>;
  onMakeup: (s: ParentBoardSession) => Promise<void>;
  onLeave: (s: ParentBoardSession, reason: string, note: string) => Promise<void>;
  onSavedKid: () => Promise<void>;
  onSavedPick: () => Promise<void>;
}) {
  const [stars, setStars] = useState(0);
  const [coach, setCoach] = useState(0);
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [rel, setRel] = useState("wali");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [hp, setHp] = useState("");
  const [pickSlot, setPickSlot] = useState<ParentBoardSession | null>(null);
  const [izinReason, setIzinReason] = useState<(typeof IZIN_REASONS)[number] | "">("");
  const [izinNote, setIzinNote] = useState("");
  const [makeupQuery, setMakeupQuery] = useState("");
  const [makeupDate, setMakeupDate] = useState("");
  const [calOpen, setCalOpen] = useState(false);
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const makeupOptions = useMemo(() => {
    if (sheet.type !== "makeup") return [];
    const q = makeupQuery.trim().toLowerCase();
    return sheet.slots.filter((s) => {
      if (makeupDate && s.session_date !== makeupDate) return false;
      if (!q) return true;
      const blob = [
        s.session_date,
        s.day_name,
        s.start_time,
        s.level_name,
        s.program_name,
        s.topic,
        dayNum(s.session_date),
        monthShort(s.session_date),
        dayShort(s.session_date),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(q) || s.session_date.includes(q);
    });
  }, [sheet, makeupQuery, makeupDate]);

  const calCells = useMemo(() => {
    const y = calMonth.getFullYear();
    const m = calMonth.getMonth();
    const firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // Sen=0
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells: ({ iso: string; day: number } | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calMonth]);

  const slotDates = useMemo(() => {
    if (sheet.type !== "makeup") return new Set<string>();
    return new Set(sheet.slots.map((s) => s.session_date));
  }, [sheet]);

  const calMonthLabel = calMonth.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  return (
    <div className="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className={`sheet${sheet.type === "makeup" ? " sheet-makeup" : ""}`}
        role="dialog"
        aria-label="Lembar aksi"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row sheet-head">
          <div className="sec">
            {sheet.type === "rate" && "Rating sesi"}
            {sheet.type === "izin" && "Ajukan izin"}
            {sheet.type === "makeup" && "Booking makeup"}
            {sheet.type === "pay" && sheet.invoice.package_label}
            {sheet.type === "addKid" && "Tambah anak"}
            {sheet.type === "addPick" && "Tambah penjemput"}
            {sheet.type === "cs" && "Hubungi CS"}
            {sheet.type === "news" && sheet.item.tag}
        </div>
          <button type="button" className="chip" style={{ border: 0 }} onClick={onClose}>Tutup</button>
        </div>

        {sheet.type === "makeup" && (
          <div className="makeup-top">
            <div className="makeup-search-row">
              <input
                type="search"
                className="makeup-search"
                value={makeupQuery}
                onChange={(e) => {
                  setMakeupQuery(e.target.value);
                  setPickSlot(null);
                }}
                placeholder="Cari tanggal / kelas / jam"
                aria-label="Cari jadwal sesi"
              />
              <div className="makeup-cal-wrap">
                <button
                  type="button"
                  className={`makeup-cal-btn${makeupDate ? " on" : ""}`}
                  aria-label="Filter tanggal"
                  aria-expanded={calOpen}
                  onClick={() => setCalOpen((v) => !v)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path d="M3 10h18" />
                    <path d="M8 3v4" />
                    <path d="M16 3v4" />
                  </svg>
                </button>
                {calOpen && (
                  <div className="makeup-cal-pop" role="dialog" aria-label="Pilih tanggal">
                    <div className="makeup-cal-nav">
                      <button
                        type="button"
                        onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                        aria-label="Bulan sebelumnya"
                      >
                        ‹
                      </button>
                      <b>{calMonthLabel}</b>
                      <button
                        type="button"
                        onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                        aria-label="Bulan berikutnya"
                      >
                        ›
                      </button>
        </div>
                    <div className="makeup-cal-dow">
                      {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
                        <span key={d}>{d}</span>
                      ))}
        </div>
                    <div className="makeup-cal-grid">
                      {calCells.map((cell, i) => (
                        cell ? (
                          <button
                            key={cell.iso}
                            type="button"
                            className={`makeup-cal-day${makeupDate === cell.iso ? " on" : ""}${slotDates.has(cell.iso) ? " has" : ""}`}
                            onClick={() => {
                              setMakeupDate(cell.iso);
                              setPickSlot(null);
                              setCalOpen(false);
                            }}
                          >
                            {cell.day}
                          </button>
                        ) : (
                          <span key={`e-${i}`} />
                        )
                      ))}
    </div>
                    <div className="makeup-cal-actions">
                      <button
                        type="button"
                        className="chip"
                        style={{ border: 0 }}
                        onClick={() => {
                          setMakeupDate("");
                          setPickSlot(null);
                          setCalOpen(false);
                        }}
                      >
                        Hapus filter
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {makeupDate && (
              <div className="sub makeup-date-hint">
                Filter: {dayShort(makeupDate)} {dayNum(makeupDate)} {monthShort(makeupDate)}
              </div>
            )}
            <div className="makeup-pick-lbl">Pilih waktu baru</div>
          </div>
        )}

        <div className="sheet-body">
          {sheet.type === "news" && (
            <>
              <h1 style={{ fontSize: 22 }}>{sheet.item.t}</h1>
              <div>{sheet.item.x}</div>
              <div className="sub">{sheet.item.more}</div>
              <span className="chip sun">{sheet.item.valid}</span>
            </>
          )}

          {sheet.type === "rate" && (
            <>
              <div className="card flat">
                <div className="t">{sheet.session.topic || sheet.session.level_name}</div>
                <div className="sub">{sheet.session.session_date} · {sheet.session.start_time}</div>
              </div>
    <div>
                <div className="t">Sesinya</div>
                <div className="rate">
        {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" className={stars >= n ? "on" : ""} onClick={() => setStars(n)}>★</button>
                  ))}
                </div>
              </div>
              <div>
                <div className="t">Lead coach</div>
                <div className="rate">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" className={coach >= n ? "on" : ""} onClick={() => setCoach(n)}>★</button>
                  ))}
                </div>
              </div>
              <textarea placeholder="Komentar (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
            </>
          )}

          {sheet.type === "izin" && (
            <>
              <div className="card flat izin-sum">
                <div className="t">
                  {[kid?.preferred_name || kid?.student_name || "Anak", `${dayShort(sheet.session.session_date)} ${dayNum(sheet.session.session_date)} ${monthShort(sheet.session.session_date)}`, sheet.session.start_time].join(" · ")}
                </div>
                <div className="sub">{sheet.session.skill_focus?.trim() || sheet.session.topic || sheet.session.level_name}</div>
              </div>
              <div className="izin-lbl">Alasan</div>
              <div className="chips izin-reasons">
                {IZIN_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`chip ${izinReason === r ? "on" : ""}`}
                    onClick={() => setIzinReason(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <textarea
                className="izin-note"
                placeholder="Catatan untuk CS (opsional)"
                value={izinNote}
                onChange={(e) => setIzinNote(e.target.value)}
              />
              <div className="sub">CS akan mengonfirmasi. Sisa makeup bertambah setelah izin dikonfirmasi.</div>
            </>
          )}

          {sheet.type === "makeup" && (
            sheet.slots.length === 0 ? (
              <div className="sub">Tidak ada slot makeup tersedia.</div>
            ) : makeupOptions.length === 0 ? (
              <div className="sub">Tidak ada hasil untuk pencarian / tanggal ini.</div>
            ) : (
              <div className="makeup-list-wrap">
                <div className="makeup-list">
                  {makeupOptions.map((s) => {
                    const full = s.status === "cancelled" || s.status === "full";
                    return (
          <button
                        key={`${s.slot_id}-${s.session_date}`}
            type="button"
                        className={`opt makeup-opt${pickSlot?.slot_id === s.slot_id && pickSlot.session_date === s.session_date ? " on" : ""}${full ? " full" : ""}`}
                        disabled={full}
                        onClick={() => setPickSlot(s)}
                      >
                        <div>
                          <div className="t">
                            {dayShort(s.session_date)} {dayNum(s.session_date)} {monthShort(s.session_date)} · {String(s.start_time).slice(0, 5).replace(":", ".")}
      </div>
                          <span className="makeup-opt-sub">{s.program_name} · {s.level_name}</span>
    </div>
                        <span>{full ? "Penuh" : "Tersedia"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {sheet.type === "pay" && (
            <>
              <div className="card flat">
                <div className="row">
                  <span>{sheet.invoice.student_name}</span>
                  <b style={{ fontSize: 20 }}>{formatRp(sheet.invoice.total_amount)}</b>
                </div>
                <div className="sub">Jatuh tempo {sheet.invoice.due_date}</div>
              </div>
              <div className="card flat">
                <div className="lbl">Transfer</div>
                <div className="t">Hubungi CS / Front Desk untuk rekening pembayaran</div>
                <div className="sub">Unggah bukti bayar belum terhubung otomatis ke verifikasi. Tagihan mengikuti status invoice admin.</div>
              </div>
            </>
          )}

          {sheet.type === "addKid" && (
            <>
              <label className="f">Nama lengkap<input value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="f">Tanggal lahir<input type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></label>
              <label className="f">Jenis kelamin
                <select value={gender} onChange={(e) => setGender(e.target.value as "male" | "female" | "")}>
                  <option value="">Pilih</option>
                  <option value="male">Laki-laki</option>
                  <option value="female">Perempuan</option>
                </select>
              </label>
              <label className="f">Hubungan
                <select value={rel} onChange={(e) => setRel(e.target.value)}>
                  <option value="ibu">Ibu</option>
                  <option value="ayah">Ayah</option>
                  <option value="wali">Wali</option>
                  <option value="lainnya">Lainnya</option>
                </select>
              </label>
            </>
          )}

          {sheet.type === "addPick" && (
            <>
              <label className="f">Nama<input value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="f">Hubungan<input value={rel} onChange={(e) => setRel(e.target.value)} placeholder="Ibu / Ayah / ..." /></label>
              <label className="f">Nomor HP<input type="tel" value={hp} onChange={(e) => setHp(e.target.value)} /></label>
            </>
          )}

          {sheet.type === "cs" && (
            <div className="card flat">
              <div className="t">Hubungi Front Desk / CS</div>
              <div className="sub">Fitur chat belum terhubung. Silakan hubungi center secara langsung.</div>
            </div>
          )}
        </div>

        {sheet.type === "rate" && (
          <div className="sheet-foot">
            <button
              type="button"
              className="btn blue"
              disabled={busy}
              onClick={async () => {
                if (!stars || !coach) { onToast("Beri bintang untuk sesi dan coach"); return; }
                setBusy(true);
                try { await onRated(sheet.session, stars, coach, note); }
                catch (err) { onToast(err instanceof Error ? err.message : "Gagal rating"); }
                finally { setBusy(false); }
              }}
            >
              Kirim rating
            </button>
          </div>
        )}

        {sheet.type === "izin" && (
          <div className="sheet-foot">
            <button
              type="button"
              className="btn blue"
              disabled={busy || !izinReason}
              onClick={async () => {
                if (!izinReason) { onToast("Pilih alasan izin"); return; }
                setBusy(true);
                try { await onLeave(sheet.session, izinReason, izinNote); }
                catch (err) { onToast(err instanceof Error ? err.message : "Gagal mengajukan izin"); }
                finally { setBusy(false); }
              }}
            >
              Kirim izin
            </button>
          </div>
        )}

        {sheet.type === "makeup" && (
          <div className="sheet-foot">
            <button
              type="button"
              className="btn blue makeup-submit"
              disabled={busy || !pickSlot}
              onClick={async () => {
                if (!pickSlot) return;
                setBusy(true);
                try { await onMakeup(pickSlot); }
                catch (err) { onToast(err instanceof Error ? err.message : "Gagal mengajukan makeup"); }
                finally { setBusy(false); }
              }}
            >
              Pakai 1 makeup
            </button>
          </div>
        )}

        {sheet.type === "addKid" && (
          <div className="sheet-foot">
              <button
                type="button"
              className="btn blue"
              disabled={busy}
              onClick={async () => {
                if (!name.trim() || !dob || !gender) { onToast("Lengkapi data anak"); return; }
                setBusy(true);
                try {
                  await saveParentChild(session.id, session.parent_code, {
                    studentName: name,
                    preferredName: name,
                    dateOfBirth: dob,
                    gender,
                    relationship: rel as "ibu" | "ayah" | "wali" | "lainnya",
                  });
                  onToast("Anak ditambahkan");
                  await onSavedKid();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : "Gagal menambah anak");
                } finally { setBusy(false); }
              }}
            >
              Simpan anak
              </button>
            </div>
        )}

        {sheet.type === "addPick" && (
          <div className="sheet-foot">
        <button
          type="button"
              className="btn blue"
              disabled={busy || !kid}
              onClick={async () => {
                if (!kid || !name.trim()) { onToast("Isi nama penjemput"); return; }
                setBusy(true);
                try {
                  await saveParentPickup(session.id, session.parent_code, {
                    studentId: kid.id,
                    name,
                    relationship: rel || "lainnya",
                    contact: hp,
                  });
                  onToast("Penjemput disimpan");
                  await onSavedPick();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : "Gagal menyimpan");
                } finally { setBusy(false); }
              }}
            >
              Simpan penjemput
        </button>
          </div>
        )}

        {sheet.type === "cs" && (
          <div className="sheet-foot">
            <button type="button" className="btn blue" onClick={onClose}>Tutup</button>
          </div>
        )}
      </div>
    </div>
  );
}
