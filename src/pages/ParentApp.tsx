import { useCallback, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { PARENT_DASHBOARD_LIVE_SQL_FILE, PARENT_SESSION_KEY } from "@/lib/pengguna";
import { formatRp, localISODate, addDaysISO, mondayOf, sundayOf } from "@/lib/packagePricing";
import {
  bookParentPackage,
  clearParentSession,
  issueParentCheckinQr,
  listParentCatalogPackages,
  listParentFamily,
  listParentProgramsAndInvoices,
  listParentSessionBoard,
  parentAppSignIn,
  rateParentSession,
  requestParentMakeup,
  saveParentChild,
  saveParentPickup,
  deleteParentPickup,
  writeParentSession,
  type ParentAppChild,
  type ParentAppInvoiceItem,
  type ParentAppSession,
  type ParentBoardSession,
  type ParentCatalogPackage,
  type ParentCheckinQr,
} from "@/lib/penggunaApi";
import "./parent-app/parent-app.css";

type Tab = "home" | "jadwal" | "tagihan" | "report";
type JTab = "next" | "hist" | "book";
type Sheet =
  | null
  | { type: "rate"; session: ParentBoardSession }
  | { type: "makeup"; slots: ParentBoardSession[] }
  | { type: "pay"; invoice: ParentAppInvoiceItem }
  | { type: "addKid" }
  | { type: "addPick" }
  | { type: "cs" }
  | { type: "news"; item: (typeof NEWS)[number] };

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

function invoiceChip(status: string) {
  if (status === "paid") return <span className="chip ok">Lunas</span>;
  if (status === "overdue") return <span className="chip bad">Lewat tempo</span>;
  return <span className="chip bad">Belum dibayar</span>;
}

function sessionChip(s: ParentBoardSession, today: string) {
  if (s.attendance_status === "absent") return <span className="chip bad">Izin/Absen</span>;
  if (s.attendance_status === "present" || s.status === "done") return <span className="chip ok">Selesai</span>;
  if (s.makeup_status === "pending") return <span className="chip sun">Makeup</span>;
  if (s.session_date === today) return <span className="chip" style={{ background: "var(--blue)", color: "#fff" }}>Hari ini</span>;
  return <span className="chip mute">Terjadwal</span>;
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
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await parentAppSignIn(login, password));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="app" style={{ minHeight: "100dvh" }}>
      <div className="screen">
        <form className="wrap" onSubmit={submit} style={{ justifyContent: "center", minHeight: "80dvh" }}>
          <div className="card">
            <div className="sec">Step Parent</div>
            <div className="sub">Masuk dengan email atau nomor HP akun orang tua</div>
            <label className="f">
              Email / telepon
              <input type="text" value={login} onChange={(e) => setLogin(e.target.value)} required autoComplete="username" />
            </label>
            <label className="f">
              Password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </label>
            {error && <div className="sub" style={{ color: "var(--bad)" }}>{error}</div>}
            <button className="btn blue" type="submit" disabled={busy}>{busy ? "Masuk..." : "Masuk"}</button>
            <div className="sub">Jika fungsi login belum ada, jalankan SQL `{PARENT_DASHBOARD_LIVE_SQL_FILE}` di Supabase.</div>
          </div>
        </form>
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [promo, setPromo] = useState(0);
  const [qr, setQr] = useState<ParentCheckinQr | null>(null);
  const [bookPkgId, setBookPkgId] = useState<string>("");
  const [busy, setBusy] = useState(false);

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
    const childProg = progInv.children.find((c) => c.id === studentId);
    const labels = [
      ...(childProg?.packages.flatMap((p) => p.programs.map((x) => `${x.program_name} · ${x.level_name}`)) ?? []),
      ...(childProg?.enrollments.filter((e) => e.status === "active").map((e) => `${e.program_name} · ${e.level_name}`) ?? []),
    ];
    setProgramLabels([...new Set(labels)]);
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
  const nextSess = upcomingAll[0] ?? null;

  const weekLabel = `${dayNum(weekStart)} ${monthShort(weekStart)} – ${dayNum(weekEnd)} ${monthShort(weekEnd)}`;
  const unpaid = invoices.filter((i) => i.student_id === kid?.id && (i.status === "due" || i.status === "overdue"));
  const paid = invoices.filter((i) => i.student_id === kid?.id && i.status === "paid");
  const unrated = history.find((s) => (s.attendance_status === "present" || s.status === "done") && !s.rating);
  const monthSessions = sessions.filter((s) => s.session_date.slice(0, 7) === today.slice(0, 7));

  const openQr = async () => {
    try {
      setBusy(true);
      const row = await issueParentCheckinQr(session.id, session.parent_code);
      setQr(row);
      setPage("qr");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "QR belum tersedia.");
    } finally {
      setBusy(false);
    }
  };

  const kidRow = (
    <div className="kids">
      {children.map((c) => (
        <button key={c.id} type="button" className={`kc ${c.id === kid?.id ? "on" : ""}`} onClick={() => setKidId(c.id)}>
          <i>{initials(c.preferred_name || c.student_name)}</i>
          {c.preferred_name || c.student_name}
        </button>
      ))}
      <button type="button" className="kc add" onClick={() => setSheet({ type: "addKid" })}>+ Tambah anak</button>
    </div>
  );

  const header = (sub: string, title: string) => (
    <div className="hd">
      <div>
        <div className="hello">{sub}</div>
        <h1>{title}</h1>
      </div>
      <button type="button" className="av" aria-label="Akun" onClick={() => setPage("akun")}>
        {initials(kid?.preferred_name || kid?.student_name || session.name)}
      </button>
    </div>
  );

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

  return (
    <div id="app">
      <div
        className={`screen ${page === "main" ? "has-nav" : "no-nav"}`}
        style={page === "qr" ? { padding: 0, background: "#10283C" } : undefined}
      >
        {loading ? (
          <div className="wrap"><div className="card flat"><div className="sub">Memuat data...</div></div></div>
        ) : error ? (
          <div className="wrap"><div className="card"><div className="sec">Tidak bisa memuat data</div><div className="sub">{error}</div><button type="button" className="btn blue" onClick={() => void reload()}>Coba lagi</button></div></div>
        ) : page === "akun" ? (
          <AkunView
            session={session}
            childrenList={children}
            kid={kid}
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
          <QrView qr={qr} kid={kid} next={nextSess} onBack={() => setPage("main")} />
        ) : tab === "home" ? (
          <div className="wrap">
            {header(`Halo, ${session.name}`, `${kid?.preferred_name || kid?.student_name || "Anak"} siap gerak!`)}
            {kidRow}
            <div className="promo" id="promo" onScroll={(e) => {
              const el = e.currentTarget;
              const i = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
              if (i !== promo) setPromo(i);
            }}>
              {NEWS.map((n) => (
                <button key={n.id} type="button" className={`slide ${n.cls}`} onClick={() => setSheet({ type: "news", item: n })}>
                  <span className="tg">{n.tag}</span>
                  <h2>{n.t}</h2>
                  <p>{n.x}</p>
                </button>
              ))}
            </div>
            <div className="dots">
              {NEWS.map((n, i) => (
                <button key={n.id} type="button" className={`dot ${i === promo ? "on" : ""}`} aria-label={`Info ${i + 1}`} onClick={() => {
                  const el = document.getElementById("promo");
                  if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
                  setPromo(i);
                }} />
              ))}
            </div>

            {nextSess ? (
              <div className="card hero next">
                <span className="c1" /><span className="c2" />
                <span className="pill">{nextSess.session_date === today ? "Hari ini" : `${dayShort(nextSess.session_date)} ${dayNum(nextSess.session_date)}`} · {nextSess.start_time}</span>
                <h2>{nextSess.topic || nextSess.level_name}</h2>
                <div className="sub">{nextSess.program_name} · {nextSess.level_name}{nextSess.room_name ? ` · ${nextSess.room_name}` : ""}</div>
                <div style={{ marginTop: 8 }}>
                  {nextSess.session_date === today ? (
                    <button type="button" className="btn navy" disabled={busy} onClick={() => void openQr()}>Tunjukkan QR check-in</button>
                  ) : (
                    <button type="button" className="btn navy" onClick={() => { setTab("jadwal"); setJTab("next"); }}>Lihat jadwal</button>
                  )}
                </div>
              </div>
            ) : (
              <div className="card hero next">
                <span className="c1" /><span className="c2" />
                <h2>Belum ada jadwal</h2>
                <div className="sub">
                  {programLabels.length ? "Belum ada sesi terbit untuk program anak ini." : "Pilih paket agar jadwal program muncul."}
                </div>
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn navy" onClick={() => { setTab("jadwal"); setJTab("book"); }}>Booking paket</button>
                </div>
              </div>
            )}

            <div className="card">
              <div className="row">
                <div className="sec">Perlu perhatian</div>
                {todoItems.length ? <span className="chip bad">{todoItems.length}</span> : <span className="chip ok">Beres</span>}
              </div>
              {todoItems.length === 0 ? (
                <div className="sub">Semua sudah beres. Tidak ada yang perlu dilakukan.</div>
              ) : todoItems.map((item) => (
                <div className="todo" key={item.title}>
                  <span className="mk" style={{ background: item.color }} />
                  <div className="tx">
                    <div className="t">{item.title}</div>
                    <div className="sub">{item.sub}</div>
                  </div>
                  {item.action}
                </div>
              ))}
            </div>

            <div className="card">
              <div className="row">
                <div className="sec">Kehadiran bulan ini</div>
                <span className="chip ok">{monthSessions.filter((s) => s.attendance_status === "present").length} hadir</span>
              </div>
              <div className="dots7">
                {monthSessions.length === 0 ? (
                  <span className="sub">Belum ada sesi bulan ini.</span>
                ) : monthSessions.map((s) => (
                  <span
                    key={`${s.slot_id}-${s.session_date}`}
                    className={`ad ${s.attendance_status === "present" ? "hz" : s.attendance_status === "absent" ? "iz" : ""}`}
                    title={`${s.session_date} ${s.start_time}`}
                  >
                    {dayNum(s.session_date)}
                  </span>
                ))}
              </div>
              <div className="sub">Hijau hadir, merah absen/izin, abu-abu belum berlangsung.</div>
            </div>
          </div>
        ) : tab === "jadwal" ? (
          <div className="wrap">
            {header(programLabels[0] ? `Program · ${programLabels[0]}` : "Jadwal program anak", "Jadwal")}
            {kidRow}
            <div className="seg">
              <button type="button" className={jTab === "next" ? "on" : ""} onClick={() => setJTab("next")}>Mendatang</button>
              <button type="button" className={jTab === "hist" ? "on" : ""} onClick={() => setJTab("hist")}>Riwayat</button>
              <button type="button" className={jTab === "book" ? "on" : ""} onClick={() => setJTab("book")}>Booking</button>
            </div>

            {jTab === "next" && (
              <>
                <div className="card" style={{ background: "var(--coral)", border: 0, color: "#10283C" }}>
                  <div className="row">
                    <div>
                      <div className="t">Booking makeup</div>
                      <div className="sub" style={{ color: "#10283C" }}>Cari tanggal, pilih slot, lalu ajukan ke CS</div>
                    </div>
                    <button
                      type="button"
                      className="btn white sm"
                      onClick={() => setSheet({ type: "makeup", slots: makeupSlots })}
                    >
                      Booking makeup
                    </button>
                  </div>
                </div>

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
                    <div className="sub">Tidak ada jadwal di minggu ini.</div>
                    <button type="button" className="btn blue sm" onClick={() => setJTab("book")}>Booking paket</button>
                  </div>
                ) : upcoming.map((s) => (
                  <SessionCard key={`${s.slot_id}-${s.session_date}`} s={s} today={today} mode="next" onRate={() => setSheet({ type: "rate", session: s })} />
                ))}
              </>
            )}

            {jTab === "hist" && (
              history.length === 0 ? (
                <div className="card flat"><div className="sub">Belum ada riwayat sesi.</div></div>
              ) : history.map((s) => (
                <SessionCard key={`${s.slot_id}-${s.session_date}`} s={s} today={today} mode="hist" onRate={() => setSheet({ type: "rate", session: s })} />
              ))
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
            {header("Invoice dari dashboard admin", "Tagihan")}
            {kidRow}
            <div className="card mini sun" style={{ padding: 16 }}>
              <div className="k">Perlu dibayar</div>
              <div className="big">{formatRp(unpaid.reduce((a, b) => a + Number(b.total_amount) - Number(b.paid_amount), 0))}</div>
              <div className="s">{unpaid.length ? `${unpaid.length} tagihan belum dibayar` : "Semua tagihan sudah beres"}</div>
            </div>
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
            ) : paid.map((b) => (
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
            ))}
          </div>
        ) : (
          <div className="wrap">
            {header("Perkembangan anak", "Report")}
            {kidRow}
            <div className="card">
              <div className="lbl">Skala perkembangan</div>
              <div className="scale" style={{ marginTop: 8 }}>
                {LV.map((x, i) => (
                  <div key={x}><i style={{ background: `var(--l${i})` }} />{x}</div>
                ))}
              </div>
            </div>
            <div className="card flat">
              <div className="sec">Belum ada report</div>
              <div className="sub">Tampilan Report dipertahankan. Integrasi data report akan menyusul.</div>
            </div>
          </div>
        )}
      </div>

      {page === "main" && (
        <div className="navw">
          <nav className="nav">
            {TABS.map((t) => (
              <button key={t.id} type="button" className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
                <NavIcon id={t.id} />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}

      {sheet && (
        <SheetView
          sheet={sheet}
          session={session}
          kid={kid}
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
          onSavedKid={async () => { setSheet(null); await reload(); }}
          onSavedPick={async () => { setSheet(null); await reload(); }}
        />
      )}

      <div className={`toast ${toast ? "show" : ""}`} role="status">{toast}</div>
    </div>
  );
}

function SessionCard({
  s, today, mode, onRate,
}: {
  s: ParentBoardSession;
  today: string;
  mode: "next" | "hist";
  onRate: () => void;
}) {
  return (
    <div className="card">
      <div className="row">
        <div className="date">
          <div className={`dbox ${s.session_date === today && mode === "next" ? "today" : ""}`}>
            <span>{dayShort(s.session_date)}</span>
            <b>{dayNum(s.session_date)}</b>
            <span>{monthShort(s.session_date)}</span>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="t">{s.topic || s.level_name}</div>
            <div className="sub">{s.start_time} · {s.program_name} · {s.level_name}</div>
          </div>
        </div>
        {sessionChip(s, today)}
      </div>
      {mode === "hist" && (s.attendance_status === "present" || s.status === "done") && (
        s.rating ? (
          <div className="row">
            <span className="sub">Sesi {"★".repeat(s.rating.session_stars)}</span>
            <span className="sub">Coach {"★".repeat(s.rating.coach_stars)}</span>
          </div>
        ) : (
          <button type="button" className="btn blue sm" onClick={onRate}>Beri rating</button>
        )
      )}
    </div>
  );
}

function AkunView({
  session, childrenList, kid, onBack, onPick, onAddKid, onAddPick, onDeletePick, onCs, onSignOut,
}: {
  session: ParentAppSession;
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
      <button type="button" className="back" onClick={onBack}>‹ Kembali</button>
      <h1>Akun dan anak</h1>
      <div className="card">
        <div className="row">
          <div>
            <div className="t">{session.name}</div>
            <div className="sub">{session.phone || session.email || "—"}</div>
          </div>
          <span className="chip">Parent</span>
        </div>
        <button type="button" className="btn line" onClick={onSignOut}>Keluar</button>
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
                <div className="sub">{c.room_name || "Program mengikuti data admin"}</div>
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
      <div className="card flat">
        <div className="t">Butuh bantuan?</div>
        <div className="sub">CS membantu jadwal, tagihan, atau data anak.</div>
        <button type="button" className="btn line" onClick={onCs}>Hubungi CS</button>
      </div>
    </div>
  );
}

function QrView({
  qr, kid, next, onBack,
}: {
  qr: ParentCheckinQr | null;
  kid: ParentAppChild | null;
  next: ParentBoardSession | null;
  onBack: () => void;
}) {
  return (
    <div className="qr">
      <span className="o1" /><span className="o2" /><span className="o3" />
      <div className="wrap">
        <button type="button" className="back" onClick={onBack}>‹ Kembali</button>
        <div className="t" style={{ fontSize: 18 }}>Check-in</div>
        <div>
          <h1 style={{ fontSize: 28 }}>Hai, {kid?.preferred_name || kid?.student_name || "Anak"}!</h1>
          <div style={{ fontSize: 13, opacity: 0.9, marginTop: 4 }}>Tunjukkan ke kakak CS ya</div>
        </div>
        <div className="qrbox" style={{ padding: 24, textAlign: "center", color: "#10283C", fontWeight: 800, wordBreak: "break-all" }}>
          {qr?.qr_payload || "QR tidak tersedia"}
        </div>
        <div className="cd">{qr ? `Berlaku s.d. ${new Date(qr.expires_at).toLocaleTimeString("id-ID")}` : "—"}</div>
        <div className="qinfo">
          <div><small>Sesi</small><b>{next ? `${next.start_time} · ${next.level_name}` : "Tidak ada sesi"}</b></div>
          <div><small>Anak</small><b>{kid?.preferred_name || kid?.student_name || "—"}</b></div>
        </div>
      </div>
    </div>
  );
}

function SheetView({
  sheet, session, kid, busy, onClose, onToast, setBusy, onReload, onRated, onMakeup, onSavedKid, onSavedPick,
}: {
  sheet: Exclude<Sheet, null>;
  session: ParentAppSession;
  kid: ParentAppChild | null;
  busy: boolean;
  onClose: () => void;
  onToast: (m: string) => void;
  setBusy: (v: boolean) => void;
  onReload: () => Promise<void>;
  onRated: (s: ParentBoardSession, stars: number, coach: number, note: string) => Promise<void>;
  onMakeup: (s: ParentBoardSession) => Promise<void>;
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
  const [makeupQuery, setMakeupQuery] = useState("");

  const filteredMakeup = useMemo(() => {
    if (sheet.type !== "makeup") return [];
    const q = makeupQuery.trim().toLowerCase();
    const list = !q
      ? sheet.slots
      : sheet.slots.filter((s) => {
          const blob = [
            s.session_date,
            s.day_name,
            s.start_time,
            s.level_name,
            s.program_name,
            s.topic,
            dayNum(s.session_date),
            monthShort(s.session_date),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return blob.includes(q) || s.session_date.includes(q);
        });
    return list.slice(0, 6);
  }, [sheet, makeupQuery]);

  return (
    <div className="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-label="Lembar aksi" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <div className="sec">
            {sheet.type === "rate" && "Rating sesi"}
            {sheet.type === "makeup" && "Booking makeup"}
            {sheet.type === "pay" && sheet.invoice.package_label}
            {sheet.type === "addKid" && "Tambah anak"}
            {sheet.type === "addPick" && "Tambah penjemput"}
            {sheet.type === "cs" && "Hubungi CS"}
            {sheet.type === "news" && sheet.item.tag}
          </div>
          <button type="button" className="chip" style={{ border: 0 }} onClick={onClose}>Tutup</button>
        </div>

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
          </>
        )}

        {sheet.type === "makeup" && (
          <>
            <label className="f">
              Cari tanggal / kelas
              <input
                type="search"
                className="makeup-search"
                value={makeupQuery}
                onChange={(e) => {
                  setMakeupQuery(e.target.value);
                  setPickSlot(null);
                }}
                placeholder="Contoh: 19, 19 Nov, Kamis, Teen"
                autoFocus
              />
            </label>
            <div className="sub">
              Ketik untuk menyaring. Maks. 6 pilihan ditampilkan agar tombol Ajukan tetap terlihat.
            </div>
            {sheet.slots.length === 0 ? (
              <div className="sub">Tidak ada slot makeup tersedia.</div>
            ) : filteredMakeup.length === 0 ? (
              <div className="sub">Tidak ada hasil untuk pencarian ini.</div>
            ) : (
              <div className="makeup-list">
                {filteredMakeup.map((s) => (
                  <button
                    key={`${s.slot_id}-${s.session_date}`}
                    type="button"
                    className={`opt ${pickSlot?.slot_id === s.slot_id && pickSlot.session_date === s.session_date ? "on" : ""}`}
                    onClick={() => setPickSlot(s)}
                  >
                    <div>
                      <div className="t">{s.day_name} {dayNum(s.session_date)} {monthShort(s.session_date)} · {s.start_time}</div>
                      <span>{s.program_name} · {s.level_name}</span>
                    </div>
                    <span className="chip mute">{s.session_date}</span>
                  </button>
                ))}
              </div>
            )}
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
              Ajukan makeup
            </button>
          </>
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
          </>
        )}

        {sheet.type === "addPick" && (
          <>
            <label className="f">Nama<input value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="f">Hubungan<input value={rel} onChange={(e) => setRel(e.target.value)} placeholder="Ibu / Ayah / ..." /></label>
            <label className="f">Nomor HP<input type="tel" value={hp} onChange={(e) => setHp(e.target.value)} /></label>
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
          </>
        )}

        {sheet.type === "cs" && (
          <>
            <div className="card flat">
              <div className="t">Hubungi Front Desk / CS</div>
              <div className="sub">Fitur chat belum terhubung. Silakan hubungi center secara langsung.</div>
            </div>
            <button type="button" className="btn blue" onClick={onClose}>Tutup</button>
          </>
        )}
      </div>
    </div>
  );
}
