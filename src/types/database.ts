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
  student?: Student;
}

export interface InvoiceLineItem {
  id: string;
  invoice_id: string;
  invoice_item_id: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  total_price: number;
  attendance_credits: number;
  created_at: string;
  invoice_item?: InvoiceItem;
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
  role: 'super_admin' | 'administrator' | 'teacher';
  status: 'active' | 'inactive';
  employee_code: string | null;
  joining_date: string | null;
  photo_url: string | null;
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
  staff_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_category: 'BABY' | 'TODDLER' | 'KIDS' | 'PRETEEN';
  notes: string | null;
  created_at: string;
  staff?: Staff;
}

export interface ScheduleTimeSlot {
  id: string;
  start_time: string;
  end_time: string;
  sort_order: number;
  created_at: string;
}

export interface ScheduleEvent {
  id: string;
  name: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  class_categories: string[];
  color: string;
  created_at: string;
}
