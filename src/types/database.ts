export interface Region {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Branch {
  id: string;
  region_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BranchOperatingHour {
  id: string;
  branch_id: string;
  day_of_week: number;
  open_time: string | null;
  close_time: string | null;
  is_closed: boolean;
}

export interface BranchClass {
  id: string;
  branch_id: string;
  room_id: string;
  capacity: number;
  created_at: string;
  updated_at: string;
  room?: Room | null;
}

export interface BranchClassAsset {
  id: string;
  branch_class_id: string;
  name: string;
  quantity: number;
  created_at: string;
  updated_at: string;
}

export interface ClassTeachingSlot {
  id: string;
  branch_class_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  program_id: string;
  level_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClassSlotStaff {
  id: string;
  slot_id: string;
  staff_id: string;
  role: CoachRosterRole;
  created_at: string;
}

export type BranchSupplyCondition = "baik" | "perlu_perbaikan" | "rusak" | "hilang";

export interface BranchSupply {
  id: string;
  branch_id: string;
  name: string;
  quantity: number;
  condition: BranchSupplyCondition;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BranchSupplyDamageReport {
  id: string;
  branch_id: string;
  branch_supply_id: string;
  quantity: number;
  condition: BranchSupplyCondition;
  note: string | null;
  reported_by: string | null;
  reported_at: string;
  status: "recorded" | "voided";
  created_at: string;
}

export interface Room {
  id: string;
  name: string;
  description: string | null;
  capacity: number;
  created_at: string;
}

export interface Student {
  id: string;
  student_name: string;
  preferred_name: string | null;
  gender: 'male' | 'female' | null;
  room_id: string | null;
  status: 'active' | 'inactive' | 'on_hold';
  date_of_birth: string | null;
  registration_date: string | null;
  admission_number: string | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
  room?: Room;
}

export interface StudentHealthInfo {
  id: string;
  student_id: string;
  blood_type: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudentAllergy {
  id: string;
  student_id: string;
  allergy_name: string;
  category: string | null;
  severity_level: 'mild' | 'moderate' | 'severe' | null;
  symptoms: string | null;
  parent_notes: string | null;
  emergency_action_plan: string | null;
  created_at: string;
}

export interface ParentDetails {
  id: string;
  student_id: string;
  parent_type: 'mother' | 'father';
  name: string;
  email: string | null;
  phone_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  date: string;
  status: 'present' | 'absent';
  start_time: string | null;
  end_time: string | null;
  notes: string | null;
  created_at: string;
  student?: Student;
}

export interface InvoiceItem {
  id: string;
  name: string;
  attendance_credits: number;
  amount: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  student_id: string;
  status: 'paid' | 'due' | 'overdue';
  created_date: string;
  due_date: string;
  billing_period_start: string | null;
  billing_period_end: string | null;
  subtotal: number;
  total_amount: number;
  paid_amount: number;
  attendance_credits_total: number;
  attendance_credits_used: number;
  payment_method: string | null;
  paid_date: string | null;
  created_at: string;
  updated_at: string;
  discount_id?: string | null;
  promo_code_id?: string | null;
  discount_amount?: number;
  discount_name_snapshot?: string | null;
  discount_approval_status?: string | null;
  student?: Student;
}

export interface InvoiceLineItem {
  id: string;
  invoice_id: string;
  invoice_item_id: string | null;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  total_price: number;
  attendance_credits: number;
  created_at: string;
  name_snapshot?: string | null;
  line_kind?: string;
  package_id?: string | null;
  price_version_id?: string | null;
  invoice_item?: InvoiceItem | null;
}

export type PackageKind = "class_package" | "membership_fee";
export type PackageBalanceStatus = "active" | "expired" | "depleted";
export type PriceApprovalStatus = "draft" | "pending_approval" | "approved" | "rejected";
export type PriceChangeAction = "scheduled" | "cancelled" | "broadcast";
export type PurchaseLineKind = "package" | "membership_fee";

export interface GymPackage {
  id: string;
  name: string;
  description: string | null;
  kind: PackageKind;
  credits: number;
  validity_days: number | null;
  sale_start: string | null;
  sale_end: string | null;
  is_active: boolean;
  linked_membership_package_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PackageProgram {
  id: string;
  package_id: string;
  room_id: string;
  created_at: string;
}

export interface PackageProgramLevel {
  id: string;
  package_id: string;
  program_id: string;
  level_id: string;
  created_at: string;
}

export interface PackagePriceVersion {
  id: string;
  package_id: string;
  branch_id: string;
  amount: number;
  currency: string;
  effective_from: string;
  notes: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  approval_status: PriceApprovalStatus;
  approved_at: string | null;
  approved_by: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PackagePriceChangeLog {
  id: string;
  package_id: string;
  branch_id: string;
  price_version_id: string | null;
  old_amount: number | null;
  new_amount: number | null;
  effective_from: string | null;
  action: PriceChangeAction;
  changed_by: string | null;
  changed_at: string;
  notes: string | null;
}

export interface PackagePurchase {
  id: string;
  student_id: string;
  branch_id: string;
  invoice_id: string | null;
  purchased_at: string;
  subtotal: number;
  total_amount: number;
  created_by: string | null;
  created_at: string;
}

export interface PackagePurchaseLine {
  id: string;
  purchase_id: string;
  package_id: string;
  line_kind: PurchaseLineKind;
  name_snapshot: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  credits_granted: number;
  validity_days_snapshot: number | null;
  price_version_id: string | null;
  effective_from_snapshot: string | null;
  created_at: string;
}

export interface StudentPackageBalance {
  id: string;
  student_id: string;
  package_id: string;
  branch_id: string;
  purchase_id: string | null;
  purchase_line_id: string | null;
  credits_granted: number;
  remaining_credits: number;
  unit_price_snapshot: number;
  price_version_id: string | null;
  purchased_at: string;
  expires_at: string | null;
  status: PackageBalanceStatus;
  created_at: string;
  updated_at: string;
}

export interface PriceChangeBroadcast {
  id: string;
  price_version_id: string | null;
  package_id: string;
  branch_id: string;
  message: string;
  recipient_count: number;
  status: "draft" | "sent";
  previewed_at: string | null;
  sent_at: string | null;
  sent_by: string | null;
  created_at: string;
}

export interface PriceChangeBroadcastRecipient {
  id: string;
  broadcast_id: string;
  parent_detail_id: string | null;
  student_id: string | null;
  parent_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
}

export interface StudentSchedule {
  id: string;
  student_id: string;
  invoice_id: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  student?: Student;
}

export interface Staff {
  id: string;
  name: string;
  email: string | null;
  phone_number: string | null;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  role: 'super_admin' | 'administrator' | 'teacher' | 'qd_team' | 'head_of_qd';
  status: 'active' | 'inactive';
  employee_code: string | null;
  joining_date: string | null;
  photo_url: string | null;
  class_category: string[] | null;
  created_at: string;
  updated_at: string;
  rooms?: Room[];
}

export interface StaffRoom {
  id: string;
  staff_id: string;
  room_id: string;
  created_at: string;
  room?: Room;
}

export interface StaffSchedule {
  id: string;
  staff_id: string | null;
  day_of_week: number | null;
  start_time: string;
  end_time: string;
  class_category: string | null;
  notes: string | null;
  event_name: string | null;
  event_color: string | null;
  sort_order: number;
  is_time_slot_marker: boolean;
  created_at: string;
  staff?: Staff;
}

export type AcademicTermStatus = "draft" | "published";
export type AcademicRedKind = "national" | "joint_leave" | "ad_hoc";
export type MakeupCreditStatus = "active" | "used" | "expired" | "cancelled";

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicTerm {
  id: string;
  academic_year_id: string;
  name: string;
  duration_months: 2 | 3;
  start_date: string;
  end_date: string;
  report_day: string;
  status: AcademicTermStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AcademicRedDate {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  kind: AcademicRedKind;
  makeup_deadline: string | null;
  impact_applied: boolean;
  notify_parents: boolean;
  sessions_cancelled: number;
  classes_affected: number;
  students_affected: number;
  makeup_issued: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface HolidayProgram {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  branch_id: string;
  capacity: number | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MakeupCredit {
  id: string;
  student_id: string;
  branch_id: string | null;
  term_id: string | null;
  red_date_id: string | null;
  source_date: string | null;
  source_name: string | null;
  expires_at: string;
  status: MakeupCreditStatus;
  used_at: string | null;
  created_at: string;
  updated_at: string;
}

export type DiscountBenefitType = "percent" | "fixed";
export type DiscountApplyMode = "automatic" | "promo_code" | "manual";
export type DiscountStatus = "draft" | "pending_approval" | "active" | "paused" | "rejected" | "expired";
export type DiscountTargetKind = "all" | "package" | "program" | "branch" | "region";
export type DiscountConditionKind = "new_registrant" | "child_count" | "period" | "min_purchase";
export type DiscountApprovalStatus = "not_required" | "pending" | "approved" | "rejected";

export interface Discount {
  id: string;
  name: string;
  description: string | null;
  how_to_use: string | null;
  terms_and_conditions: string | null;
  benefit_type: DiscountBenefitType;
  benefit_value: number;
  max_discount_amount: number | null;
  apply_mode: DiscountApplyMode;
  status: DiscountStatus;
  valid_from: string | null;
  valid_until: string | null;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiscountTarget {
  id: string;
  discount_id: string;
  target_kind: DiscountTargetKind;
  package_id: string | null;
  program_id: string | null;
  branch_id: string | null;
  region_id: string | null;
  created_at: string;
}

export interface DiscountCondition {
  id: string;
  discount_id: string;
  condition_kind: DiscountConditionKind;
  value_int: number | null;
  value_amount: number | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

export interface PromoCode {
  id: string;
  discount_id: string;
  code: string;
  quota_total: number | null;
  quota_used: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  referrer_student_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiscountApplication {
  id: string;
  invoice_id: string;
  discount_id: string;
  promo_code_id: string | null;
  application_kind: DiscountApplyMode;
  approval_status: DiscountApprovalStatus;
  base_amount: number;
  amount_off: number;
  benefit_type: string;
  benefit_value: number;
  created_by: string | null;
  approved_by: string | null;
  created_at: string;
}

export type RatioMode = "warning" | "block";
export type CurriculumEnrollmentStatus = "active" | "ended";
export type CompletenessState = "empty" | "complete" | "attention";

export interface CurriculumProgram {
  id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  branch_class_id: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurriculumStage {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CurriculumLevel {
  id: string;
  program_id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CurriculumLevelCoach {
  id: string;
  level_id: string;
  staff_id: string;
  role: "lead" | "assistant" | "standby" | "pp";
  created_at: string;
}

export interface CurriculumTestItem {
  id: string;
  name: string;
  unit: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CurriculumLevelVersion {
  id: string;
  level_id: string;
  effective_from: string;
  age_min_months: number | null;
  age_max_months: number | null;
  stage_id: string | null;
  capacity: number | null;
  ratio_teachers: number | null;
  ratio_students: number | null;
  ratio_mode: RatioMode | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CurriculumVersionItem {
  id: string;
  version_id: string;
  test_item_id: string;
  sort_order: number;
}

export interface CurriculumVersionNorm {
  id: string;
  version_id: string;
  test_item_id: string;
  gender: "male" | "female";
  min_value: number | null;
  max_value: number | null;
}

export interface CurriculumReportSection {
  id: string;
  version_id: string;
  name: string;
  is_visible: boolean;
  sort_order: number;
}

export interface CurriculumEnrollment {
  id: string;
  student_id: string;
  level_id: string;
  config_version_id: string | null;
  status: CurriculumEnrollmentStatus;
  started_at: string;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurriculumAssessmentSnapshot {
  id: string;
  student_id: string;
  level_id: string;
  config_version_id: string;
  assessed_on: string;
  scores: Record<string, unknown>;
  created_at: string;
}

export type BlueprintAssessmentMode = "stars_1_5" | "observation_1_2_3";

export interface BlueprintStage {
  id: string;
  code: string;
  name: string;
  age_label: string;
  age_min_years: number | null;
  age_max_years: number | null;
  sort_order: number;
  is_active: boolean;
  curriculum_stage_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlueprintStageVersion {
  id: string;
  stage_id: string;
  effective_from: string;
  assessment_mode: BlueprintAssessmentMode;
  assessment_note: string | null;
  created_by: string | null;
  created_at: string;
}

export type NormVersionStatus = "draft" | "active";
export type NormValueDirection = "higher" | "lower";

export interface NormVersion {
  id: string;
  status: NormVersionStatus;
  effective_from: string;
  created_by: string | null;
  created_at: string;
  activated_by: string | null;
  activated_at: string | null;
}

export interface NormTestItem {
  id: string;
  version_id: string;
  name: string;
  unit: string;
  direction: NormValueDirection;
  valid_min: number;
  valid_max: number;
  sort_order: number;
}

export interface NormAgeGroup {
  id: string;
  version_id: string;
  name: string;
  min_months: number;
  max_months: number;
  sort_order: number;
}

export interface NormStarBand {
  id: string;
  version_id: string;
  test_item_id: string;
  age_group_id: string;
  gender: "male" | "female";
  star: 1 | 2 | 3 | 4 | 5;
  lower_value: number;
  upper_value: number;
}

export interface NormStatusLabel {
  id: string;
  version_id: string;
  mode: BlueprintAssessmentMode;
  min_score: number;
  max_score: number;
  label: string;
  sort_order: number;
}

export interface NormObservationItem {
  id: string;
  version_id: string;
  name: string;
  score_1_desc: string;
  score_2_desc: string;
  score_3_desc: string;
  sort_order: number;
}

export interface NormAssessmentRef {
  id: string;
  version_id: string;
  assessed_on: string;
  created_at: string;
}

export type AssetKindType = "small" | "large";
export type LibraryActivityStatus = "active" | "archived";
export type LibraryToolQtyMode = "fixed" | "per_child" | "present";

export interface AssetKind {
  id: string;
  name: string;
  kind: AssetKindType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LibraryActivity {
  id: string;
  status: LibraryActivityStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LibraryActivityVersion {
  id: string;
  activity_id: string;
  version_no: number;
  name: string;
  description: string;
  duration_min: number;
  duration_min_range: number | null;
  duration_max_range: number | null;
  created_by: string | null;
  created_at: string;
}

export type CurriculumLpVersionStatus = "draft" | "published";
export type CurriculumLpSlotKey = "opening" | "warm" | "skill" | "game" | "psy" | "cool" | "closing";

export interface CurriculumLp {
  id: string;
  program_id: string;
  level_id: string;
  month: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurriculumLpVersion {
  id: string;
  lp_id: string;
  status: CurriculumLpVersionStatus;
  effective_from: string;
  snapshot: Record<string, unknown> | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurriculumLpWeek {
  id: string;
  version_id: string;
  week_index: number;
  monday_date: string;
  title: string;
  intentional_repeat: boolean;
  repeat_reason: string;
}

export interface CurriculumLpSlot {
  id: string;
  week_id: string;
  slot_key: CurriculumLpSlotKey;
  name: string;
  is_locked: boolean;
  duration_min: number;
  activity_id: string | null;
  activity_version_id: string | null;
  psy_checker_name: string;
  needs_replace: boolean;
  sort_order: number;
}

export type FrontDeskLeadStatus =
  | "inquiry"
  | "trial_scheduled"
  | "trial_attended"
  | "member"
  | "not_continuing";

export interface FrontDeskLeadChild {
  id: string;
  lead_id: string;
  name: string;
  age: number;
  sort_order: number;
}

export interface FrontDeskLead {
  id: string;
  contact_name: string;
  whatsapp: string | null;
  email: string | null;
  source_channel: string;
  cs_staff_id: string | null;
  cs_name: string;
  status: FrontDeskLeadStatus;
  sort_order: number;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
  children: FrontDeskLeadChild[];
}

export interface FrontDeskLeadHistory {
  id: string;
  lead_id: string;
  contact_name: string;
  from_status: FrontDeskLeadStatus | null;
  to_status: FrontDeskLeadStatus;
  actor_id: string | null;
  actor_name: string;
  created_at: string;
}

export type ParentUserStatus = "active" | "inactive" | "blocked";
export type ParentRelationship = "ibu" | "ayah" | "wali" | "lainnya";

export interface ParentUser {
  id: string;
  parent_code: string;
  referral_code: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: ParentUserStatus;
  last_login_at: string | null;
  internal_notes: string | null;
  password_plain?: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ParentReferralRedemption {
  id: string;
  owner_parent_user_id: string;
  friend_parent_user_id: string | null;
  friend_student_id: string | null;
  invoice_id: string | null;
  referral_code_snapshot: string;
  owner_sessions_granted: number;
  friend_sessions_granted: number;
  created_at: string;
}

export interface ParentCheckinToken {
  id: string;
  parent_user_id: string;
  student_id: string | null;
  session_id: string | null;
  token: string;
  qr_payload: string;
  child_name: string | null;
  child_first_name: string | null;
  class_name: string | null;
  session_time: string | null;
  pickup_name: string | null;
  expires_at: string;
  used_at: string | null;
  used_by: string | null;
  created_at: string;
}

export interface ParentUserStudent {
  id: string;
  parent_user_id: string;
  student_id: string;
  relationship: ParentRelationship;
  is_primary: boolean;
  notes: string | null;
  created_at: string;
}

export interface StudentPickupContact {
  id: string;
  student_id: string;
  name: string;
  relationship: string;
  contact: string | null;
  sort_order: number;
}

export interface StudentCareNotes {
  student_id: string;
  allergies: string | null;
  injuries: string | null;
  special_needs: string | null;
  updated_at: string;
}

export interface ParentUserAuditLog {
  id: string;
  parent_user_id: string;
  action: string;
  detail: string | null;
  actor_id: string | null;
  actor_name: string;
  created_at: string;
}

export type CoachSessionStatus = "scheduled" | "in_progress" | "done" | "cancelled";
export type CoachRosterRole = "lead" | "assistant" | "standby" | "pp";
export type CoachRaterRole = "lead" | "assistant" | "pp" | "head_coach";
export type CoachPlanAnswer = "ya" | "sebagian" | "tidak";
export type CoachSkillLevel = "belum" | "mulai" | "bisa";
export type CoachIncidentFlag = "ada" | "tidak";
export type CoachAssessmentKind = "trial" | "term";
export type CoachLeaveKind = "izin" | "tukar";
export type CoachLeaveStatus = "pending" | "approved" | "rejected";
export type CoachLeavePeerStatus = "not_required" | "pending_peer" | "accepted" | "rejected";
export type CoachReportStatus = "draft" | "pending_approval" | "approved" | "sent";

export interface CoachLeaveRequest {
  id: string;
  session_id: string;
  counterpart_session_id: string | null;
  staff_id: string;
  kind: CoachLeaveKind;
  reason: string;
  note: string;
  suggested_staff_id: string | null;
  replacement_staff_id: string | null;
  status: CoachLeaveStatus;
  peer_status: CoachLeavePeerStatus;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface CoachOpsSettings {
  id: string;
  checkin_window_before_min: number;
  checkin_window_after_min: number;
  observation_lock_hours: number;
  pickup_alert_after_min: number;
  coach_obs_target_per_week: number;
  qr_ttl_seconds: number;
  updated_at: string;
}

export interface CoachClassSession {
  id: string;
  session_key: string;
  session_date: string;
  start_time: string;
  end_time: string;
  class_category: string | null;
  room_id: string | null;
  branch_id: string | null;
  program_id: string | null;
  level_id: string | null;
  slot_id?: string | null;
  branch_class_id?: string | null;
  lp_week_id?: string | null;
  status: CoachSessionStatus;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoachSessionRoster {
  id: string;
  session_id: string;
  staff_id: string;
  role: CoachRosterRole;
  source: "schedule" | "swap";
  created_at: string;
}

export interface CoachObservation {
  id: string;
  session_id: string;
  rater_role: CoachRaterRole;
  rater_staff_id: string;
  status: "draft" | "submitted";
  incident_flag: CoachIncidentFlag | null;
  submitted_at: string | null;
  locked_at: string | null;
  version_no: number;
  updated_at: string;
  created_at: string;
}
