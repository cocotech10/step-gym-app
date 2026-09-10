export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          exercise_enhanced: string | null
          exercise_raw: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          exercise_enhanced?: string | null
          exercise_raw: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          exercise_enhanced?: string | null
          exercise_raw?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      activity_domains: {
        Row: {
          activity_id: string
          created_at: string
          domain_id: string
          id: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          domain_id: string
          id?: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          domain_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_domains_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_domains_domain_id_fkey"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          created_at: string
          date: string
          end_time: string | null
          id: string
          notes: string | null
          start_time: string | null
          status: string
          student_id: string
        }
        Insert: {
          created_at?: string
          date: string
          end_time?: string | null
          id?: string
          notes?: string | null
          start_time?: string | null
          status: string
          student_id: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string | null
          id?: string
          notes?: string | null
          start_time?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      domains: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      fms_categories: {
        Row: {
          created_at: string
          id: string
          key: string
          label: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      fms_sub_aspects: {
        Row: {
          auto_convert: boolean
          category_id: string
          created_at: string
          description: string | null
          id: string
          key: string
          label: string
          score_unit: string | null
          sort_order: number
          star_thresholds: Json | null
          updated_at: string
        }
        Insert: {
          auto_convert?: boolean
          category_id: string
          created_at?: string
          description?: string | null
          id?: string
          key: string
          label: string
          score_unit?: string | null
          sort_order?: number
          star_thresholds?: Json | null
          updated_at?: string
        }
        Update: {
          auto_convert?: boolean
          category_id?: string
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          label?: string
          score_unit?: string | null
          sort_order?: number
          star_thresholds?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fms_sub_aspects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "fms_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          attendance_credits: number
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string
        }
        Insert: {
          amount: number
          attendance_credits?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string
        }
        Update: {
          amount?: number
          attendance_credits?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoice_line_items: {
        Row: {
          attendance_credits: number
          created_at: string
          discount_percent: number | null
          id: string
          invoice_id: string
          invoice_item_id: string
          quantity: number
          total_price: number
          unit_price: number
        }
        Insert: {
          attendance_credits?: number
          created_at?: string
          discount_percent?: number | null
          id?: string
          invoice_id: string
          invoice_item_id: string
          quantity?: number
          total_price: number
          unit_price: number
        }
        Update: {
          attendance_credits?: number
          created_at?: string
          discount_percent?: number | null
          id?: string
          invoice_id?: string
          invoice_item_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_line_items_invoice_item_id_fkey"
            columns: ["invoice_item_id"]
            isOneToOne: false
            referencedRelation: "invoice_items"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          attendance_credits_total: number
          attendance_credits_used: number
          billing_period_end: string | null
          billing_period_start: string | null
          created_at: string
          created_date: string
          due_date: string
          id: string
          invoice_number: string
          paid_amount: number
          paid_date: string | null
          payment_method: string | null
          status: string
          student_id: string
          subtotal: number
          total_amount: number
          updated_at: string
        }
        Insert: {
          attendance_credits_total?: number
          attendance_credits_used?: number
          billing_period_end?: string | null
          billing_period_start?: string | null
          created_at?: string
          created_date?: string
          due_date: string
          id?: string
          invoice_number: string
          paid_amount?: number
          paid_date?: string | null
          payment_method?: string | null
          status?: string
          student_id: string
          subtotal?: number
          total_amount?: number
          updated_at?: string
        }
        Update: {
          attendance_credits_total?: number
          attendance_credits_used?: number
          billing_period_end?: string | null
          billing_period_start?: string | null
          created_at?: string
          created_date?: string
          due_date?: string
          id?: string
          invoice_number?: string
          paid_amount?: number
          paid_date?: string | null
          payment_method?: string | null
          status?: string
          student_id?: string
          subtotal?: number
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_activities: {
        Row: {
          activity: string | null
          created_at: string
          domain: string | null
          duration: string | null
          id: string
          lesson_id: string
          objective: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          activity?: string | null
          created_at?: string
          domain?: string | null
          duration?: string | null
          id?: string
          lesson_id: string
          objective?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          activity?: string | null
          created_at?: string
          domain?: string | null
          duration?: string | null
          id?: string
          lesson_id?: string
          objective?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_activities_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          period_end_date: string
          period_start_date: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          name: string
          period_end_date: string
          period_start_date: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          period_end_date?: string
          period_start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      objective_sub_aspects: {
        Row: {
          category: string
          created_at: string | null
          id: string
          objective_id: string
          sub_aspect_key: string
        }
        Insert: {
          category: string
          created_at?: string | null
          id?: string
          objective_id: string
          sub_aspect_key: string
        }
        Update: {
          category?: string
          created_at?: string | null
          id?: string
          objective_id?: string
          sub_aspect_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_objective_sub_aspects_objective"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "objectives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objective_sub_aspects_objective_id_fkey"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "objectives"
            referencedColumns: ["id"]
          },
        ]
      }
      objectives: {
        Row: {
          created_at: string
          exercise_enhanced: string | null
          exercise_raw: string
          id: string
          media_urls: string[] | null
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          exercise_enhanced?: string | null
          exercise_raw: string
          id?: string
          media_urls?: string[] | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          exercise_enhanced?: string | null
          exercise_raw?: string
          id?: string
          media_urls?: string[] | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      parent_details: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          parent_type: string
          phone_number: string | null
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          parent_type: string
          phone_number?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          parent_type?: string
          phone_number?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_details_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_evaluation_students: {
        Row: {
          created_at: string
          id: string
          progress_evaluation_id: string
          progress_period_id: string | null
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          progress_evaluation_id: string
          progress_period_id?: string | null
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          progress_evaluation_id?: string
          progress_period_id?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_evaluation_students_progress_evaluation_id_fkey"
            columns: ["progress_evaluation_id"]
            isOneToOne: false
            referencedRelation: "progress_evaluations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_evaluation_students_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: false
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_evaluation_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_evaluations: {
        Row: {
          created_at: string
          description: string | null
          evaluation_date: string
          id: string
          name: string
          room_lesson_id: string | null
          staff_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          evaluation_date?: string
          id?: string
          name: string
          room_lesson_id?: string | null
          staff_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          evaluation_date?: string
          id?: string
          name?: string
          room_lesson_id?: string | null
          staff_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_evaluations_room_lesson_id_fkey"
            columns: ["room_lesson_id"]
            isOneToOne: false
            referencedRelation: "room_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_evaluations_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      room_lessons: {
        Row: {
          created_at: string
          description: string | null
          end_time: string
          id: string
          lesson_date: string
          lesson_id: string | null
          room_id: string
          staff_id: string | null
          start_time: string
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_time: string
          id?: string
          lesson_date: string
          lesson_id?: string | null
          room_id: string
          staff_id?: string | null
          start_time: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_time?: string
          id?: string
          lesson_date?: string
          lesson_id?: string | null
          room_id?: string
          staff_id?: string | null
          start_time?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_lessons_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_lessons_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_lessons_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      room_schedules: {
        Row: {
          class_category: string | null
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          room_id: string
          schedule_month: number
          schedule_year: number
          start_time: string
          week_number: number
        }
        Insert: {
          class_category?: string | null
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          room_id: string
          schedule_month: number
          schedule_year: number
          start_time: string
          week_number?: number
        }
        Update: {
          class_category?: string | null
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          room_id?: string
          schedule_month?: number
          schedule_year?: number
          start_time?: string
          week_number?: number
        }
        Relationships: []
      }
      rooms: {
        Row: {
          capacity: number | null
          created_at: string
          description: string | null
          id: string
          name: string
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          address: string | null
          class_category: string[] | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          employee_code: string | null
          gender: string | null
          id: string
          joining_date: string | null
          name: string
          phone_number: string | null
          photo_url: string | null
          role: string
          status: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          class_category?: string[] | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          employee_code?: string | null
          gender?: string | null
          id?: string
          joining_date?: string | null
          name: string
          phone_number?: string | null
          photo_url?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          class_category?: string[] | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          employee_code?: string | null
          gender?: string | null
          id?: string
          joining_date?: string | null
          name?: string
          phone_number?: string | null
          photo_url?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_rooms: {
        Row: {
          created_at: string
          id: string
          room_id: string
          staff_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          room_id: string
          staff_id: string
        }
        Update: {
          created_at?: string
          id?: string
          room_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_rooms_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_schedules: {
        Row: {
          class_category: string | null
          created_at: string
          day_of_week: number | null
          end_time: string
          event_color: string | null
          event_name: string | null
          id: string
          is_time_slot_marker: boolean | null
          notes: string | null
          schedule_month: number | null
          schedule_year: number | null
          sort_order: number | null
          staff_id: string | null
          start_time: string
          week_number: number
        }
        Insert: {
          class_category?: string | null
          created_at?: string
          day_of_week?: number | null
          end_time: string
          event_color?: string | null
          event_name?: string | null
          id?: string
          is_time_slot_marker?: boolean | null
          notes?: string | null
          schedule_month?: number | null
          schedule_year?: number | null
          sort_order?: number | null
          staff_id?: string | null
          start_time: string
          week_number?: number
        }
        Update: {
          class_category?: string | null
          created_at?: string
          day_of_week?: number | null
          end_time?: string
          event_color?: string | null
          event_name?: string | null
          id?: string
          is_time_slot_marker?: boolean | null
          notes?: string | null
          schedule_month?: number | null
          schedule_year?: number | null
          sort_order?: number | null
          staff_id?: string | null
          start_time?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_schedules_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      student_allergies: {
        Row: {
          allergy_name: string
          category: string | null
          created_at: string
          emergency_action_plan: string | null
          id: string
          parent_notes: string | null
          severity_level: string | null
          student_id: string
          symptoms: string | null
        }
        Insert: {
          allergy_name: string
          category?: string | null
          created_at?: string
          emergency_action_plan?: string | null
          id?: string
          parent_notes?: string | null
          severity_level?: string | null
          student_id: string
          symptoms?: string | null
        }
        Update: {
          allergy_name?: string
          category?: string | null
          created_at?: string
          emergency_action_plan?: string | null
          id?: string
          parent_notes?: string | null
          severity_level?: string | null
          student_id?: string
          symptoms?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_allergies_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_body_measurements: {
        Row: {
          arm_length_cm: number | null
          created_at: string
          height_cm: number | null
          height_sitting_cm: number | null
          id: string
          measurement_date: string
          student_id: string
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          arm_length_cm?: number | null
          created_at?: string
          height_cm?: number | null
          height_sitting_cm?: number | null
          id?: string
          measurement_date?: string
          student_id: string
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          arm_length_cm?: number | null
          created_at?: string
          height_cm?: number | null
          height_sitting_cm?: number | null
          id?: string
          measurement_date?: string
          student_id?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_body_measurements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_health_info: {
        Row: {
          blood_type: string | null
          created_at: string
          id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          blood_type?: string | null
          created_at?: string
          id?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          blood_type?: string | null
          created_at?: string
          id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_health_info_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_body_management: {
        Row: {
          balance_dynamic_rating: number
          balance_static_rating: number
          created_at: string
          hanging_rating: number
          id: string
          notes: string | null
          posture_rating: number
          progress_period_id: string
          rolling_rating: number
          updated_at: string
        }
        Insert: {
          balance_dynamic_rating?: number
          balance_static_rating?: number
          created_at?: string
          hanging_rating?: number
          id?: string
          notes?: string | null
          posture_rating?: number
          progress_period_id: string
          rolling_rating?: number
          updated_at?: string
        }
        Update: {
          balance_dynamic_rating?: number
          balance_static_rating?: number
          created_at?: string
          hanging_rating?: number
          id?: string
          notes?: string | null
          posture_rating?: number
          progress_period_id?: string
          rolling_rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_body_management_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: true
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_category_notes: {
        Row: {
          category_key: string
          created_at: string
          id: string
          notes: string | null
          progress_period_id: string
          updated_at: string
        }
        Insert: {
          category_key: string
          created_at?: string
          id?: string
          notes?: string | null
          progress_period_id: string
          updated_at?: string
        }
        Update: {
          category_key?: string
          created_at?: string
          id?: string
          notes?: string | null
          progress_period_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_category_notes_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: false
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_locomotor_skills: {
        Row: {
          created_at: string
          hopping_rating: number
          id: string
          jumping_rating: number
          notes: string | null
          progress_period_id: string
          running_rating: number
          skipping_rating: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          hopping_rating?: number
          id?: string
          jumping_rating?: number
          notes?: string | null
          progress_period_id: string
          running_rating?: number
          skipping_rating?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          hopping_rating?: number
          id?: string
          jumping_rating?: number
          notes?: string | null
          progress_period_id?: string
          running_rating?: number
          skipping_rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_locomotor_skills_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: true
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_object_control: {
        Row: {
          catching_rating: number
          created_at: string
          id: string
          kicking_rating: number
          notes: string | null
          progress_period_id: string
          throwing_rating: number
          updated_at: string
          visual_motor_coordination_rating: number
        }
        Insert: {
          catching_rating?: number
          created_at?: string
          id?: string
          kicking_rating?: number
          notes?: string | null
          progress_period_id: string
          throwing_rating?: number
          updated_at?: string
          visual_motor_coordination_rating?: number
        }
        Update: {
          catching_rating?: number
          created_at?: string
          id?: string
          kicking_rating?: number
          notes?: string | null
          progress_period_id?: string
          throwing_rating?: number
          updated_at?: string
          visual_motor_coordination_rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_object_control_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: true
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_periods: {
        Row: {
          additional_notes: string | null
          created_at: string
          description: string | null
          id: string
          period_end_date: string
          period_start_date: string
          student_id: string
          updated_at: string
        }
        Insert: {
          additional_notes?: string | null
          created_at?: string
          description?: string | null
          id?: string
          period_end_date: string
          period_start_date: string
          student_id: string
          updated_at?: string
        }
        Update: {
          additional_notes?: string | null
          created_at?: string
          description?: string | null
          id?: string
          period_end_date?: string
          period_start_date?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_periods_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_ratings: {
        Row: {
          category_key: string
          created_at: string
          id: string
          notes: string | null
          progress_period_id: string
          rating: number
          raw_score: number | null
          sub_aspect_key: string
          updated_at: string
        }
        Insert: {
          category_key: string
          created_at?: string
          id?: string
          notes?: string | null
          progress_period_id: string
          rating?: number
          raw_score?: number | null
          sub_aspect_key: string
          updated_at?: string
        }
        Update: {
          category_key?: string
          created_at?: string
          id?: string
          notes?: string | null
          progress_period_id?: string
          rating?: number
          raw_score?: number | null
          sub_aspect_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_ratings_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: false
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_records: {
        Row: {
          created_at: string
          description: string
          id: string
          observation_date: string
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          observation_date: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          observation_date?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_reports: {
        Row: {
          created_at: string
          development_feedback_enhanced: string | null
          development_feedback_raw: string | null
          future_planning_enhanced: string | null
          future_planning_raw: string | null
          id: string
          pdf_url: string | null
          progress_period_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          development_feedback_enhanced?: string | null
          development_feedback_raw?: string | null
          future_planning_enhanced?: string | null
          future_planning_raw?: string | null
          id?: string
          pdf_url?: string | null
          progress_period_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          development_feedback_enhanced?: string | null
          development_feedback_raw?: string | null
          future_planning_enhanced?: string | null
          future_planning_raw?: string | null
          id?: string
          pdf_url?: string | null
          progress_period_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_reports_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: true
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_social_emotional: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          progress_period_id: string
          relationship_skills_rating: number
          self_awareness_rating: number
          self_management_regulation_rating: number
          social_awareness_rating: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          progress_period_id: string
          relationship_skills_rating?: number
          self_awareness_rating?: number
          self_management_regulation_rating?: number
          social_awareness_rating?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          progress_period_id?: string
          relationship_skills_rating?: number
          self_awareness_rating?: number
          self_management_regulation_rating?: number
          social_awareness_rating?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_social_emotional_progress_period_id_fkey"
            columns: ["progress_period_id"]
            isOneToOne: true
            referencedRelation: "student_progress_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      student_schedules: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          invoice_id: string | null
          is_active: boolean | null
          start_time: string
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          invoice_id?: string | null
          is_active?: boolean | null
          start_time: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          invoice_id?: string | null
          is_active?: boolean | null
          start_time?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_schedules_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_schedules_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          admission_number: string | null
          created_at: string
          date_of_birth: string | null
          gender: string | null
          id: string
          photo_url: string | null
          preferred_name: string | null
          registration_date: string | null
          room_id: string | null
          status: string
          student_name: string
          updated_at: string
        }
        Insert: {
          admission_number?: string | null
          created_at?: string
          date_of_birth?: string | null
          gender?: string | null
          id?: string
          photo_url?: string | null
          preferred_name?: string | null
          registration_date?: string | null
          room_id?: string | null
          status?: string
          student_name: string
          updated_at?: string
        }
        Update: {
          admission_number?: string | null
          created_at?: string
          date_of_birth?: string | null
          gender?: string | null
          id?: string
          photo_url?: string | null
          preferred_name?: string | null
          registration_date?: string | null
          room_id?: string | null
          status?: string
          student_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      is_staff_user: { Args: never; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
