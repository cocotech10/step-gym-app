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
      academic_red_dates: {
        Row: {
          academic_year_id: string
          classes_affected: number
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          impact_applied: boolean
          kind: string
          makeup_deadline: string | null
          makeup_issued: number
          name: string
          notify_parents: boolean
          sessions_cancelled: number
          start_date: string
          students_affected: number
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          classes_affected?: number
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          impact_applied?: boolean
          kind: string
          makeup_deadline?: string | null
          makeup_issued?: number
          name: string
          notify_parents?: boolean
          sessions_cancelled?: number
          start_date: string
          students_affected?: number
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          classes_affected?: number
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          impact_applied?: boolean
          kind?: string
          makeup_deadline?: string | null
          makeup_issued?: number
          name?: string
          notify_parents?: boolean
          sessions_cancelled?: number
          start_date?: string
          students_affected?: number
          updated_at?: string
        }
        Relationships: []
      }
      academic_terms: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by: string | null
          duration_months: number
          end_date: string
          id: string
          name: string
          report_day: string
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by?: string | null
          duration_months: number
          end_date: string
          id?: string
          name: string
          report_day: string
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by?: string | null
          duration_months?: number
          end_date?: string
          id?: string
          name?: string
          report_day?: string
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      academic_years: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_active: boolean
          name: string
          start_date: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_active?: boolean
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      holiday_programs: {
        Row: {
          academic_year_id: string
          branch_id: string
          capacity: number | null
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          name: string
          start_date: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          branch_id: string
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          branch_id?: string
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      makeup_credits: {
        Row: {
          branch_id: string | null
          created_at: string
          expires_at: string
          id: string
          red_date_id: string | null
          source_date: string | null
          source_name: string | null
          status: string
          student_id: string
          term_id: string | null
          updated_at: string
          used_at: string | null
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          red_date_id?: string | null
          source_date?: string | null
          source_name?: string | null
          status?: string
          student_id: string
          term_id?: string | null
          updated_at?: string
          used_at?: string | null
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          red_date_id?: string | null
          source_date?: string | null
          source_name?: string | null
          status?: string
          student_id?: string
          term_id?: string | null
          updated_at?: string
          used_at?: string | null
        }
        Relationships: []
      }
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
      branch_class_assets: {
        Row: {
          branch_class_id: string
          created_at: string
          id: string
          name: string
          quantity: number
          updated_at: string
        }
        Insert: {
          branch_class_id: string
          created_at?: string
          id?: string
          name: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          branch_class_id?: string
          created_at?: string
          id?: string
          name?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_class_assets_branch_class_id_fkey"
            columns: ["branch_class_id"]
            isOneToOne: false
            referencedRelation: "branch_classes"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_classes: {
        Row: {
          branch_id: string
          capacity: number
          created_at: string
          id: string
          room_id: string
          updated_at: string
        }
        Insert: {
          branch_id: string
          capacity?: number
          created_at?: string
          id?: string
          room_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string
          capacity?: number
          created_at?: string
          id?: string
          room_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_classes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branch_classes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_operating_hours: {
        Row: {
          branch_id: string
          close_time: string | null
          day_of_week: number
          id: string
          is_closed: boolean
          open_time: string | null
        }
        Insert: {
          branch_id: string
          close_time?: string | null
          day_of_week: number
          id?: string
          is_closed?: boolean
          open_time?: string | null
        }
        Update: {
          branch_id?: string
          close_time?: string | null
          day_of_week?: number
          id?: string
          is_closed?: boolean
          open_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "branch_operating_hours_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_supplies: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          name: string
          quantity: number
          updated_at: string
        }
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          name: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          name?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_supplies_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          phone: string | null
          region_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          region_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          region_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_assessment_snapshots: {
        Row: {
          assessed_on: string
          config_version_id: string
          created_at: string
          id: string
          level_id: string
          scores: Json
          student_id: string
        }
        Insert: {
          assessed_on?: string
          config_version_id: string
          created_at?: string
          id?: string
          level_id: string
          scores?: Json
          student_id: string
        }
        Update: {
          assessed_on?: string
          config_version_id?: string
          created_at?: string
          id?: string
          level_id?: string
          scores?: Json
          student_id?: string
        }
        Relationships: []
      }
      curriculum_level_enrollments: {
        Row: {
          config_version_id: string | null
          created_at: string
          ended_at: string | null
          id: string
          level_id: string
          started_at: string
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          config_version_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          level_id: string
          started_at?: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          config_version_id?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          level_id?: string
          started_at?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      curriculum_level_versions: {
        Row: {
          age_max_months: number | null
          age_min_months: number | null
          capacity: number | null
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          level_id: string
          notes: string | null
          ratio_mode: string | null
          ratio_students: number | null
          ratio_teachers: number | null
          stage_id: string | null
        }
        Insert: {
          age_max_months?: number | null
          age_min_months?: number | null
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          effective_from: string
          id?: string
          level_id: string
          notes?: string | null
          ratio_mode?: string | null
          ratio_students?: number | null
          ratio_teachers?: number | null
          stage_id?: string | null
        }
        Update: {
          age_max_months?: number | null
          age_min_months?: number | null
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          level_id?: string
          notes?: string | null
          ratio_mode?: string | null
          ratio_students?: number | null
          ratio_teachers?: number | null
          stage_id?: string | null
        }
        Relationships: []
      }
      curriculum_levels: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          program_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          program_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          program_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      curriculum_programs: {
        Row: {
          branch_class_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          id: string
          is_active: boolean
          name: string
          start_date: string | null
          updated_at: string
        }
        Insert: {
          branch_class_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          name: string
          start_date?: string | null
          updated_at?: string
        }
        Update: {
          branch_class_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      curriculum_stages: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      curriculum_test_items: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          unit: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      curriculum_version_items: {
        Row: {
          id: string
          sort_order: number
          test_item_id: string
          version_id: string
        }
        Insert: {
          id?: string
          sort_order?: number
          test_item_id: string
          version_id: string
        }
        Update: {
          id?: string
          sort_order?: number
          test_item_id?: string
          version_id?: string
        }
        Relationships: []
      }
      curriculum_version_norms: {
        Row: {
          gender: string
          id: string
          max_value: number | null
          min_value: number | null
          test_item_id: string
          version_id: string
        }
        Insert: {
          gender: string
          id?: string
          max_value?: number | null
          min_value?: number | null
          test_item_id: string
          version_id: string
        }
        Update: {
          gender?: string
          id?: string
          max_value?: number | null
          min_value?: number | null
          test_item_id?: string
          version_id?: string
        }
        Relationships: []
      }
      curriculum_version_report_sections: {
        Row: {
          id: string
          is_visible: boolean
          name: string
          sort_order: number
          version_id: string
        }
        Insert: {
          id?: string
          is_visible?: boolean
          name: string
          sort_order?: number
          version_id: string
        }
        Update: {
          id?: string
          is_visible?: boolean
          name?: string
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      curriculum_lp: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          level_id: string
          month: string
          program_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          level_id: string
          month: string
          program_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          level_id?: string
          month?: string
          program_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      curriculum_lp_versions: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          lp_id: string
          snapshot: Record<string, unknown> | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from: string
          id?: string
          lp_id: string
          snapshot?: Record<string, unknown> | null
          status: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          lp_id?: string
          snapshot?: Record<string, unknown> | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      curriculum_lp_weeks: {
        Row: {
          id: string
          intentional_repeat: boolean
          monday_date: string
          repeat_reason: string
          title: string
          version_id: string
          week_index: number
        }
        Insert: {
          id?: string
          intentional_repeat?: boolean
          monday_date: string
          repeat_reason?: string
          title?: string
          version_id: string
          week_index: number
        }
        Update: {
          id?: string
          intentional_repeat?: boolean
          monday_date?: string
          repeat_reason?: string
          title?: string
          version_id?: string
          week_index?: number
        }
        Relationships: []
      }
      curriculum_lp_slots: {
        Row: {
          activity_id: string | null
          activity_version_id: string | null
          duration_min: number
          id: string
          is_locked: boolean
          name: string
          needs_replace: boolean
          psy_checker_name: string
          slot_key: string
          sort_order: number
          week_id: string
        }
        Insert: {
          activity_id?: string | null
          activity_version_id?: string | null
          duration_min?: number
          id?: string
          is_locked?: boolean
          name: string
          needs_replace?: boolean
          psy_checker_name?: string
          slot_key: string
          sort_order?: number
          week_id: string
        }
        Update: {
          activity_id?: string | null
          activity_version_id?: string | null
          duration_min?: number
          id?: string
          is_locked?: boolean
          name?: string
          needs_replace?: boolean
          psy_checker_name?: string
          slot_key?: string
          sort_order?: number
          week_id?: string
        }
        Relationships: []
      }
      curriculum_lp_settings: {
        Row: {
          deadline_day: number
          deadline_hour: number
          deadline_minute: number
          id: string
          reminder_days_before: number
          timezone: string
        }
        Insert: {
          deadline_day?: number
          deadline_hour?: number
          deadline_minute?: number
          id: string
          reminder_days_before?: number
          timezone?: string
        }
        Update: {
          deadline_day?: number
          deadline_hour?: number
          deadline_minute?: number
          id?: string
          reminder_days_before?: number
          timezone?: string
        }
        Relationships: []
      }
      curriculum_lp_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: Record<string, unknown> | null
          id: string
          late: boolean
          lp_id: string | null
          version_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: Record<string, unknown> | null
          id?: string
          late?: boolean
          lp_id?: string | null
          version_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: Record<string, unknown> | null
          id?: string
          late?: boolean
          lp_id?: string | null
          version_id?: string | null
        }
        Relationships: []
      }
      blueprint_stages: {
        Row: {
          age_label: string
          age_max_years: number | null
          age_min_years: number | null
          code: string
          created_at: string
          curriculum_stage_id: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          age_label: string
          age_max_years?: number | null
          age_min_years?: number | null
          code: string
          created_at?: string
          curriculum_stage_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          age_label?: string
          age_max_years?: number | null
          age_min_years?: number | null
          code?: string
          created_at?: string
          curriculum_stage_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      blueprint_stage_versions: {
        Row: {
          assessment_mode: string
          assessment_note: string | null
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          stage_id: string
        }
        Insert: {
          assessment_mode: string
          assessment_note?: string | null
          created_at?: string
          created_by?: string | null
          effective_from: string
          id?: string
          stage_id: string
        }
        Update: {
          assessment_mode?: string
          assessment_note?: string | null
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          stage_id?: string
        }
        Relationships: []
      }
      blueprint_session_slots: {
        Row: {
          duration_min: number
          id: string
          is_locked: boolean
          name: string
          slot_key: string | null
          sort_order: number
          version_id: string
        }
        Insert: {
          duration_min?: number
          id?: string
          is_locked?: boolean
          name: string
          slot_key?: string | null
          sort_order?: number
          version_id: string
        }
        Update: {
          duration_min?: number
          id?: string
          is_locked?: boolean
          name?: string
          slot_key?: string | null
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      blueprint_required_rules: {
        Row: {
          checker_name: string
          detail: string
          id: string
          sort_order: number
          version_id: string
        }
        Insert: {
          checker_name: string
          detail?: string
          id?: string
          sort_order?: number
          version_id: string
        }
        Update: {
          checker_name?: string
          detail?: string
          id?: string
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      blueprint_guard_groups: {
        Row: {
          group_key: string
          id: string
          minimum: number
          version_id: string
        }
        Insert: {
          group_key: string
          id?: string
          minimum?: number
          version_id: string
        }
        Update: {
          group_key?: string
          id?: string
          minimum?: number
          version_id?: string
        }
        Relationships: []
      }
      blueprint_group_criteria: {
        Row: {
          checker_name: string
          detail: string
          group_id: string
          id: string
          sort_order: number
        }
        Insert: {
          checker_name: string
          detail?: string
          group_id: string
          id?: string
          sort_order?: number
        }
        Update: {
          checker_name?: string
          detail?: string
          group_id?: string
          id?: string
          sort_order?: number
        }
        Relationships: []
      }
      blueprint_transition_criteria: {
        Row: {
          checker_name: string
          detail: string
          id: string
          sort_order: number
          version_id: string
        }
        Insert: {
          checker_name: string
          detail?: string
          id?: string
          sort_order?: number
          version_id: string
        }
        Update: {
          checker_name?: string
          detail?: string
          id?: string
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      blueprint_stage_lp_refs: {
        Row: {
          id: string
          lesson_id: string | null
          published_at: string
          stage_id: string
        }
        Insert: {
          id?: string
          lesson_id?: string | null
          published_at?: string
          stage_id: string
        }
        Update: {
          id?: string
          lesson_id?: string | null
          published_at?: string
          stage_id?: string
        }
        Relationships: []
      }
      norm_versions: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          status: string
        }
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          created_at?: string
          created_by?: string | null
          effective_from: string
          id?: string
          status: string
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          status?: string
        }
        Relationships: []
      }
      norm_test_items: {
        Row: {
          direction: string
          id: string
          name: string
          sort_order: number
          unit: string
          valid_max: number
          valid_min: number
          version_id: string
        }
        Insert: {
          direction: string
          id?: string
          name: string
          sort_order?: number
          unit?: string
          valid_max: number
          valid_min: number
          version_id: string
        }
        Update: {
          direction?: string
          id?: string
          name?: string
          sort_order?: number
          unit?: string
          valid_max?: number
          valid_min?: number
          version_id?: string
        }
        Relationships: []
      }
      norm_age_groups: {
        Row: {
          id: string
          max_months: number
          min_months: number
          name: string
          sort_order: number
          version_id: string
        }
        Insert: {
          id?: string
          max_months: number
          min_months: number
          name: string
          sort_order?: number
          version_id: string
        }
        Update: {
          id?: string
          max_months?: number
          min_months?: number
          name?: string
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      norm_star_bands: {
        Row: {
          age_group_id: string
          gender: string
          id: string
          lower_value: number
          star: number
          test_item_id: string
          upper_value: number
          version_id: string
        }
        Insert: {
          age_group_id: string
          gender: string
          id?: string
          lower_value: number
          star: number
          test_item_id: string
          upper_value: number
          version_id: string
        }
        Update: {
          age_group_id?: string
          gender?: string
          id?: string
          lower_value?: number
          star?: number
          test_item_id?: string
          upper_value?: number
          version_id?: string
        }
        Relationships: []
      }
      norm_status_labels: {
        Row: {
          id: string
          label: string
          max_score: number
          min_score: number
          mode: string
          sort_order: number
          version_id: string
        }
        Insert: {
          id?: string
          label: string
          max_score: number
          min_score: number
          mode: string
          sort_order?: number
          version_id: string
        }
        Update: {
          id?: string
          label?: string
          max_score?: number
          min_score?: number
          mode?: string
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      norm_observation_items: {
        Row: {
          id: string
          name: string
          score_1_desc: string
          score_2_desc: string
          score_3_desc: string
          sort_order: number
          version_id: string
        }
        Insert: {
          id?: string
          name: string
          score_1_desc?: string
          score_2_desc?: string
          score_3_desc?: string
          sort_order?: number
          version_id: string
        }
        Update: {
          id?: string
          name?: string
          score_1_desc?: string
          score_2_desc?: string
          score_3_desc?: string
          sort_order?: number
          version_id?: string
        }
        Relationships: []
      }
      norm_assessment_refs: {
        Row: {
          assessed_on: string
          created_at: string
          id: string
          version_id: string
        }
        Insert: {
          assessed_on?: string
          created_at?: string
          id?: string
          version_id: string
        }
        Update: {
          assessed_on?: string
          created_at?: string
          id?: string
          version_id?: string
        }
        Relationships: []
      }
      asset_kinds: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          kind: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          kind: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      library_settings: {
        Row: {
          id: string
          min_sesi_feedback_ditampilkan: number
        }
        Insert: {
          id?: string
          min_sesi_feedback_ditampilkan?: number
        }
        Update: {
          id?: string
          min_sesi_feedback_ditampilkan?: number
        }
        Relationships: []
      }
      library_activities: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      library_activity_versions: {
        Row: {
          activity_id: string
          created_at: string
          created_by: string | null
          description: string
          duration_max_range: number | null
          duration_min: number
          duration_min_range: number | null
          id: string
          name: string
          version_no: number
        }
        Insert: {
          activity_id: string
          created_at?: string
          created_by?: string | null
          description?: string
          duration_max_range?: number | null
          duration_min?: number
          duration_min_range?: number | null
          id?: string
          name: string
          version_no: number
        }
        Update: {
          activity_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          duration_max_range?: number | null
          duration_min?: number
          duration_min_range?: number | null
          id?: string
          name?: string
          version_no?: number
        }
        Relationships: []
      }
      library_activity_slots: {
        Row: {
          id: string
          slot_key: string
          version_id: string
        }
        Insert: {
          id?: string
          slot_key: string
          version_id: string
        }
        Update: {
          id?: string
          slot_key?: string
          version_id?: string
        }
        Relationships: []
      }
      library_activity_stages: {
        Row: {
          id: string
          stage_id: string
          version_id: string
        }
        Insert: {
          id?: string
          stage_id: string
          version_id: string
        }
        Update: {
          id?: string
          stage_id?: string
          version_id?: string
        }
        Relationships: []
      }
      library_activity_criteria: {
        Row: {
          checker_name: string
          id: string
          version_id: string
        }
        Insert: {
          checker_name: string
          id?: string
          version_id: string
        }
        Update: {
          checker_name?: string
          id?: string
          version_id?: string
        }
        Relationships: []
      }
      library_activity_tools: {
        Row: {
          asset_kind_id: string
          id: string
          qty_mode: string
          quantity: number | null
          version_id: string
        }
        Insert: {
          asset_kind_id: string
          id?: string
          qty_mode: string
          quantity?: number | null
          version_id: string
        }
        Update: {
          asset_kind_id?: string
          id?: string
          qty_mode?: string
          quantity?: number | null
          version_id?: string
        }
        Relationships: []
      }
      library_activity_tags: {
        Row: {
          id: string
          tag: string
          version_id: string
        }
        Insert: {
          id?: string
          tag: string
          version_id: string
        }
        Update: {
          id?: string
          tag?: string
          version_id?: string
        }
        Relationships: []
      }
      library_activity_lp_refs: {
        Row: {
          activity_id: string
          created_at: string
          id: string
          is_published: boolean
          lesson_id: string | null
          needs_recheck: boolean
          slot_needs_replace: boolean
          version_id: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          id?: string
          is_published?: boolean
          lesson_id?: string | null
          needs_recheck?: boolean
          slot_needs_replace?: boolean
          version_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          id?: string
          is_published?: boolean
          lesson_id?: string | null
          needs_recheck?: boolean
          slot_needs_replace?: boolean
          version_id?: string
        }
        Relationships: []
      }
      library_activity_feedback: {
        Row: {
          activity_id: string
          id: string
          no_count: number
          partial_count: number
          period_end: string
          period_start: string
          session_count: number
          yes_count: number
        }
        Insert: {
          activity_id: string
          id?: string
          no_count?: number
          partial_count?: number
          period_end: string
          period_start: string
          session_count?: number
          yes_count?: number
        }
        Update: {
          activity_id?: string
          id?: string
          no_count?: number
          partial_count?: number
          period_end?: string
          period_start?: string
          session_count?: number
          yes_count?: number
        }
        Relationships: []
      }
      discount_applications: {
        Row: {
          amount_off: number
          application_kind: string
          approval_status: string
          approved_by: string | null
          base_amount: number
          benefit_type: string
          benefit_value: number
          created_at: string
          created_by: string | null
          discount_id: string
          id: string
          invoice_id: string
          promo_code_id: string | null
        }
        Insert: {
          amount_off?: number
          application_kind: string
          approval_status?: string
          approved_by?: string | null
          base_amount?: number
          benefit_type: string
          benefit_value: number
          created_at?: string
          created_by?: string | null
          discount_id: string
          id?: string
          invoice_id: string
          promo_code_id?: string | null
        }
        Update: {
          amount_off?: number
          application_kind?: string
          approval_status?: string
          approved_by?: string | null
          base_amount?: number
          benefit_type?: string
          benefit_value?: number
          created_at?: string
          created_by?: string | null
          discount_id?: string
          id?: string
          invoice_id?: string
          promo_code_id?: string | null
        }
        Relationships: []
      }
      discount_conditions: {
        Row: {
          condition_kind: string
          created_at: string
          discount_id: string
          end_date: string | null
          id: string
          start_date: string | null
          value_amount: number | null
          value_int: number | null
        }
        Insert: {
          condition_kind: string
          created_at?: string
          discount_id: string
          end_date?: string | null
          id?: string
          start_date?: string | null
          value_amount?: number | null
          value_int?: number | null
        }
        Update: {
          condition_kind?: string
          created_at?: string
          discount_id?: string
          end_date?: string | null
          id?: string
          start_date?: string | null
          value_amount?: number | null
          value_int?: number | null
        }
        Relationships: []
      }
      discount_targets: {
        Row: {
          branch_id: string | null
          created_at: string
          discount_id: string
          id: string
          package_id: string | null
          program_id: string | null
          region_id: string | null
          target_kind: string
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          discount_id: string
          id?: string
          package_id?: string | null
          program_id?: string | null
          region_id?: string | null
          target_kind: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          discount_id?: string
          id?: string
          package_id?: string | null
          program_id?: string | null
          region_id?: string | null
          target_kind?: string
        }
        Relationships: []
      }
      discounts: {
        Row: {
          apply_mode: string
          approved_at: string | null
          approved_by: string | null
          benefit_type: string
          benefit_value: number
          created_at: string
          created_by: string | null
          description: string | null
          how_to_use: string | null
          id: string
          max_discount_amount: number | null
          name: string
          status: string
          terms_and_conditions: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          apply_mode: string
          approved_at?: string | null
          approved_by?: string | null
          benefit_type: string
          benefit_value: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          how_to_use?: string | null
          id?: string
          max_discount_amount?: number | null
          name: string
          status?: string
          terms_and_conditions?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          apply_mode?: string
          approved_at?: string | null
          approved_by?: string | null
          benefit_type?: string
          benefit_value?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          how_to_use?: string | null
          id?: string
          max_discount_amount?: number | null
          name?: string
          status?: string
          terms_and_conditions?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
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
          invoice_item_id: string | null
          line_kind: string
          name_snapshot: string | null
          package_id: string | null
          price_version_id: string | null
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
          invoice_item_id?: string | null
          line_kind?: string
          name_snapshot?: string | null
          package_id?: string | null
          price_version_id?: string | null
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
          invoice_item_id?: string | null
          line_kind?: string
          name_snapshot?: string | null
          package_id?: string | null
          price_version_id?: string | null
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
          discount_id: string | null
          promo_code_id: string | null
          discount_amount: number
          discount_name_snapshot: string | null
          discount_approval_status: string | null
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
          discount_id?: string | null
          promo_code_id?: string | null
          discount_amount?: number
          discount_name_snapshot?: string | null
          discount_approval_status?: string | null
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
          discount_id?: string | null
          promo_code_id?: string | null
          discount_amount?: number
          discount_name_snapshot?: string | null
          discount_approval_status?: string | null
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
      package_price_change_log: {
        Row: {
          action: string
          branch_id: string
          changed_at: string
          changed_by: string | null
          effective_from: string | null
          id: string
          new_amount: number | null
          notes: string | null
          old_amount: number | null
          package_id: string
          price_version_id: string | null
        }
        Insert: {
          action: string
          branch_id: string
          changed_at?: string
          changed_by?: string | null
          effective_from?: string | null
          id?: string
          new_amount?: number | null
          notes?: string | null
          old_amount?: number | null
          package_id: string
          price_version_id?: string | null
        }
        Update: {
          action?: string
          branch_id?: string
          changed_at?: string
          changed_by?: string | null
          effective_from?: string | null
          id?: string
          new_amount?: number | null
          notes?: string | null
          old_amount?: number | null
          package_id?: string
          price_version_id?: string | null
        }
        Relationships: []
      }
      package_price_versions: {
        Row: {
          amount: number
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          branch_id: string
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          currency: string
          effective_from: string
          id: string
          notes: string | null
          package_id: string
        }
        Insert: {
          amount: number
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          branch_id: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_from: string
          id?: string
          notes?: string | null
          package_id: string
        }
        Update: {
          amount?: number
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          branch_id?: string
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_from?: string
          id?: string
          notes?: string | null
          package_id?: string
        }
        Relationships: []
      }
      package_programs: {
        Row: {
          created_at: string
          id: string
          package_id: string
          room_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          package_id: string
          room_id: string
        }
        Update: {
          created_at?: string
          id?: string
          package_id?: string
          room_id?: string
        }
        Relationships: []
      }
      package_purchase_lines: {
        Row: {
          created_at: string
          credits_granted: number
          effective_from_snapshot: string | null
          id: string
          line_kind: string
          name_snapshot: string
          package_id: string
          price_version_id: string | null
          purchase_id: string
          quantity: number
          total_price: number
          unit_price: number
          validity_days_snapshot: number | null
        }
        Insert: {
          created_at?: string
          credits_granted?: number
          effective_from_snapshot?: string | null
          id?: string
          line_kind: string
          name_snapshot: string
          package_id: string
          price_version_id?: string | null
          purchase_id: string
          quantity?: number
          total_price: number
          unit_price: number
          validity_days_snapshot?: number | null
        }
        Update: {
          created_at?: string
          credits_granted?: number
          effective_from_snapshot?: string | null
          id?: string
          line_kind?: string
          name_snapshot?: string
          package_id?: string
          price_version_id?: string | null
          purchase_id?: string
          quantity?: number
          total_price?: number
          unit_price?: number
          validity_days_snapshot?: number | null
        }
        Relationships: []
      }
      package_purchases: {
        Row: {
          branch_id: string
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string | null
          purchased_at: string
          student_id: string
          subtotal: number
          total_amount: number
        }
        Insert: {
          branch_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string | null
          purchased_at?: string
          student_id: string
          subtotal?: number
          total_amount?: number
        }
        Update: {
          branch_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string | null
          purchased_at?: string
          student_id?: string
          subtotal?: number
          total_amount?: number
        }
        Relationships: []
      }
      packages: {
        Row: {
          created_at: string
          created_by: string | null
          credits: number
          description: string | null
          id: string
          is_active: boolean
          kind: string
          linked_membership_package_id: string | null
          name: string
          sale_end: string | null
          sale_start: string | null
          updated_at: string
          validity_days: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          credits?: number
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          linked_membership_package_id?: string | null
          name: string
          sale_end?: string | null
          sale_start?: string | null
          updated_at?: string
          validity_days?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credits?: number
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          linked_membership_package_id?: string | null
          name?: string
          sale_end?: string | null
          sale_start?: string | null
          updated_at?: string
          validity_days?: number | null
        }
        Relationships: []
      }
      price_change_broadcast_recipients: {
        Row: {
          broadcast_id: string
          created_at: string
          email: string | null
          id: string
          parent_detail_id: string | null
          parent_name: string
          phone: string | null
          student_id: string | null
        }
        Insert: {
          broadcast_id: string
          created_at?: string
          email?: string | null
          id?: string
          parent_detail_id?: string | null
          parent_name: string
          phone?: string | null
          student_id?: string | null
        }
        Update: {
          broadcast_id?: string
          created_at?: string
          email?: string | null
          id?: string
          parent_detail_id?: string | null
          parent_name?: string
          phone?: string | null
          student_id?: string | null
        }
        Relationships: []
      }
      price_change_broadcasts: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          message: string
          package_id: string
          previewed_at: string | null
          price_version_id: string | null
          recipient_count: number
          sent_at: string | null
          sent_by: string | null
          status: string
        }
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          message: string
          package_id: string
          previewed_at?: string | null
          price_version_id?: string | null
          recipient_count?: number
          sent_at?: string | null
          sent_by?: string | null
          status?: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          message?: string
          package_id?: string
          previewed_at?: string | null
          price_version_id?: string | null
          recipient_count?: number
          sent_at?: string | null
          sent_by?: string | null
          status?: string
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
      promo_code_redemptions: {
        Row: {
          amount_applied: number
          created_at: string
          discount_id: string
          id: string
          invoice_id: string
          promo_code_id: string
          released_at: string | null
          status: string
          student_id: string
        }
        Insert: {
          amount_applied?: number
          created_at?: string
          discount_id: string
          id?: string
          invoice_id: string
          promo_code_id: string
          released_at?: string | null
          status?: string
          student_id: string
        }
        Update: {
          amount_applied?: number
          created_at?: string
          discount_id?: string
          id?: string
          invoice_id?: string
          promo_code_id?: string
          released_at?: string | null
          status?: string
          student_id?: string
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string
          discount_id: string
          id: string
          is_active: boolean
          quota_total: number | null
          quota_used: number
          referrer_student_id: string | null
          updated_at: string
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          code: string
          created_at?: string
          discount_id: string
          id?: string
          is_active?: boolean
          quota_total?: number | null
          quota_used?: number
          referrer_student_id?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          discount_id?: string
          id?: string
          is_active?: boolean
          quota_total?: number | null
          quota_used?: number
          referrer_student_id?: string | null
          updated_at?: string
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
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
      regions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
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
      student_package_balances: {
        Row: {
          branch_id: string
          created_at: string
          credits_granted: number
          expires_at: string | null
          id: string
          package_id: string
          price_version_id: string | null
          purchase_id: string | null
          purchase_line_id: string | null
          purchased_at: string
          remaining_credits: number
          status: string
          student_id: string
          unit_price_snapshot: number
          updated_at: string
        }
        Insert: {
          branch_id: string
          created_at?: string
          credits_granted?: number
          expires_at?: string | null
          id?: string
          package_id: string
          price_version_id?: string | null
          purchase_id?: string | null
          purchase_line_id?: string | null
          purchased_at: string
          remaining_credits?: number
          status?: string
          student_id: string
          unit_price_snapshot?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          credits_granted?: number
          expires_at?: string | null
          id?: string
          package_id?: string
          price_version_id?: string | null
          purchase_id?: string | null
          purchase_line_id?: string | null
          purchased_at?: string
          remaining_credits?: number
          status?: string
          student_id?: string
          unit_price_snapshot?: number
          updated_at?: string
        }
        Relationships: []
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
      biz_today: { Args: never; Returns: string }
      expire_student_package_balances: { Args: never; Returns: undefined }
      finalize_invoice_payment: {
        Args: { p_invoice_id: string; p_payment_method: string; p_paid_date: string }
        Returns: Json
      }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      calculate_norm_star: {
        Args: {
          p_dob: string
          p_gender: string
          p_item_id: string
          p_test_date: string
          p_value: number
        }
        Returns: Json
      }
      is_staff_user: { Args: never; Returns: boolean }
      release_promo_quota: { Args: { p_invoice_id: string }; Returns: Json }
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
