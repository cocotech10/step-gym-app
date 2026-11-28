import type { GymPackage, PackagePriceVersion } from "@/types/database";

/** Tanggal bisnis lokal (WIB-aware via browser timezone). */
export function localISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysISO(isoDate: string, days: number) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return localISODate(dt);
}

/** Senin minggu yang memuat `dateISO` (lokal). */
export function mondayOf(dateISO: string) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const dow = date.getDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  date.setDate(date.getDate() + offset);
  return localISODate(date);
}

/** Minggu dari Senin `mondayISO`. */
export function sundayOf(mondayISO: string) {
  return addDaysISO(mondayISO, 6);
}

export function formatRp(n: number | string | null | undefined) {
  const value = Number(n ?? 0);
  return `Rp ${value.toLocaleString("id-ID")}`;
}

/** Ambil digit saja dari ketikan/tempel (450000, Rp. 450.000, 450.000). */
export function digitsFromRpInput(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/^0+(?=\d)/, "").slice(0, 12);
}

/** Tampilkan ketikan 450000 sebagai Rp. 450.000 */
export function formatRpInput(digits: string) {
  if (!digits) return "";
  const n = Number(digits);
  if (!Number.isFinite(n)) return "";
  return `Rp. ${n.toLocaleString("id-ID")}`;
}

export function parseAmount(raw: string) {
  const digits = digitsFromRpInput(raw);
  if (!digits) return NaN;
  return Number(digits);
}

export function formatDateId(isoDate: string | null | undefined) {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function isPackageOnSale(pkg: Pick<GymPackage, "is_active" | "sale_start" | "sale_end">, asOf: string) {
  if (!pkg.is_active) return false;
  if (pkg.sale_start && asOf < pkg.sale_start) return false;
  if (pkg.sale_end && asOf > pkg.sale_end) return false;
  return true;
}

/**
 * Pilih versi harga yang berlaku:
 * effective_from paling akhir yang sudah lewat/hari ini, tidak dibatalkan, sudah approved.
 * Jika tanggal efektif sama, yang dibuat paling akhir menang.
 */
export function pickPriceVersion(
  versions: PackagePriceVersion[],
  packageId: string,
  branchId: string,
  asOf: string,
): PackagePriceVersion | null {
  const eligible = versions.filter(
    (v) =>
      v.package_id === packageId &&
      v.branch_id === branchId &&
      !v.cancelled_at &&
      v.approval_status === "approved" &&
      v.effective_from <= asOf,
  );
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => {
    if (a.effective_from !== b.effective_from) {
      return a.effective_from < b.effective_from ? 1 : -1;
    }
    return a.created_at < b.created_at ? 1 : -1;
  });
  return eligible[0];
}

export function nextScheduledVersion(
  versions: PackagePriceVersion[],
  packageId: string,
  branchId: string,
  asOf: string,
): PackagePriceVersion | null {
  const upcoming = versions.filter(
    (v) =>
      v.package_id === packageId &&
      v.branch_id === branchId &&
      !v.cancelled_at &&
      v.approval_status === "approved" &&
      v.effective_from > asOf,
  );
  if (upcoming.length === 0) return null;
  upcoming.sort((a, b) => {
    if (a.effective_from !== b.effective_from) {
      return a.effective_from < b.effective_from ? -1 : 1;
    }
    return a.created_at < b.created_at ? -1 : 1;
  });
  return upcoming[0];
}

export type BillLine = {
  package_id: string;
  line_kind: "package" | "membership_fee";
  name: string;
  quantity: number;
  unit_price: number;
  credits: number;
  validity_days: number | null;
  price_version_id: string;
  effective_from: string;
};

export function lineTotal(line: Pick<BillLine, "quantity" | "unit_price">) {
  return line.quantity * line.unit_price;
}

export function invoiceTotals(lines: BillLine[]) {
  const subtotal = lines.reduce((sum, line) => sum + lineTotal(line), 0);
  const credits = lines.reduce((sum, line) => sum + line.credits * line.quantity, 0);
  return { subtotal, total: subtotal, credits };
}

/**
 * Contoh angka:
 * Paket Kids 8 sesi, Cabang A
 *   1 Sep  : Rp 500.000  (versi v1)
 *   1 Okt  : Rp 550.000  (versi v2, dijadwalkan)
 * Membership (registration fee) Cabang A: Rp 150.000
 *
 * Beli 30 Sep  → paket 500.000 + membership 150.000 = 650.000 (snapshot v1)
 * Beli 1 Okt   → paket 550.000 + membership 150.000 = 700.000 (snapshot v2)
 * Invoice 30 Sep tidak berubah setelah v2 aktif.
 * Saldo 8 sesi dari pembelian 30 Sep tetap 8, tidak ikut harga baru.
 *
 * Paket holiday sale_start=20 Des, sale_end=5 Jan, harga berubah 1 Jan:
 *   19 Des tidak tampil / tidak bisa dibeli
 *   20–31 Des memakai harga sebelum 1 Jan
 *   1–5 Jan memakai harga baru
 *   6 Jan tidak tampil / tidak bisa dibeli
 */
export const PRICE_SELECTION_EXAMPLE = {
  oldPackage: 500_000,
  newPackage: 550_000,
  membership: 150_000,
  totalBefore: 650_000,
  totalAfter: 700_000,
};

export function kindLabel(kind: string) {
  return kind === "membership_fee" ? "Membership" : "Paket kelas";
}

export function balanceStatusLabel(status: string) {
  if (status === "expired") return "Kedaluwarsa";
  if (status === "depleted") return "Habis";
  return "Aktif";
}

export function defaultBroadcastMessage(opts: {
  packageName: string;
  branchName: string;
  oldAmount: number | null;
  newAmount: number;
  effectiveFrom: string;
}) {
  const oldStr = opts.oldAmount == null ? "belum ditetapkan" : formatRp(opts.oldAmount);
  return `Halo, harga ${opts.packageName} di cabang ${opts.branchName} akan berubah dari ${oldStr} menjadi ${formatRp(opts.newAmount)} mulai ${formatDateId(opts.effectiveFrom)}. Tagihan yang sudah terbit tidak berubah.`;
}
