import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface EnabledSubAspect {
  category: string;
  sub_aspect_key: string;
}

export interface EnabledSubAspectsMap {
  [category: string]: Set<string>;
}

// Map from category key to database table name
export const CATEGORY_TO_TABLE: Record<string, string> = {
  body_management: "student_progress_body_management",
  locomotor_skills: "student_progress_locomotor_skills",
  object_control: "student_progress_object_control",
  social_emotional: "student_progress_social_emotional",
};

// Map from sub_aspect_key to the rating column name in the database
export const SUB_ASPECT_TO_RATING_KEY: Record<string, string> = {
  // Body Management
  balance_static: "balance_static_rating",
  balance_dynamic: "balance_dynamic_rating",
  rolling: "rolling_rating",
  hanging: "hanging_rating",
  posture: "posture_rating",
  // Locomotor Skills
  running: "running_rating",
  jumping: "jumping_rating",
  hopping: "hopping_rating",
  skipping: "skipping_rating",
  // Object Control
  throwing: "throwing_rating",
  catching: "catching_rating",
  kicking: "kicking_rating",
  visual_motor_coordination: "visual_motor_coordination_rating",
  // Social & Emotional
  self_awareness: "self_awareness_rating",
  self_management_regulation: "self_management_regulation_rating",
  social_awareness: "social_awareness_rating",
  relationship_skills: "relationship_skills_rating",
};

interface UseRoomSubAspectsOptions {
  roomId: string | null;
  periodStartDate?: string;
  periodEndDate?: string;
}

export function useRoomSubAspects({ roomId, periodStartDate, periodEndDate }: UseRoomSubAspectsOptions) {
  const [enabledSubAspects, setEnabledSubAspects] = useState<EnabledSubAspectsMap>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSubAspects = async () => {
      if (!roomId) {
        setEnabledSubAspects({});
        return;
      }

      setLoading(true);

      try {
        // Step 1: Get all lessons scheduled in this room within the date range
        let query = supabase
          .from("room_lessons")
          .select("lesson_id")
          .eq("room_id", roomId);

        // Filter by date range if provided
        if (periodStartDate && periodEndDate) {
          query = query
            .gte("lesson_date", periodStartDate)
            .lte("lesson_date", periodEndDate);
        }

        const { data: roomLessons, error: roomLessonsError } = await query;

        if (roomLessonsError) {
          console.error("Error fetching room lessons:", roomLessonsError);
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        if (!roomLessons || roomLessons.length === 0) {
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        // Get unique lesson IDs
        const lessonIds = [...new Set(roomLessons.map((rl) => rl.lesson_id).filter(Boolean))];

        if (lessonIds.length === 0) {
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        // Step 2: Get all activities from these lessons that have objectives
        const { data: lessonActivities, error: activitiesError } = await supabase
          .from("lesson_activities")
          .select("objective")
          .in("lesson_id", lessonIds)
          .not("objective", "is", null);

        if (activitiesError) {
          console.error("Error fetching lesson activities:", activitiesError);
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        if (!lessonActivities || lessonActivities.length === 0) {
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        // Get unique objective titles/names from lesson activities
        const objectiveTitles = [...new Set(lessonActivities.map((la) => la.objective).filter(Boolean))];

        if (objectiveTitles.length === 0) {
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        // Step 3: Get objective IDs from the titles
        const { data: objectives, error: objectivesError } = await supabase
          .from("objectives")
          .select("id, title")
          .in("title", objectiveTitles);

        if (objectivesError) {
          console.error("Error fetching objectives:", objectivesError);
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        if (!objectives || objectives.length === 0) {
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        const objectiveIds = objectives.map((o) => o.id);

        // Step 4: Get all sub-aspects from these objectives
        const { data: subAspects, error: subAspectsError } = await supabase
          .from("objective_sub_aspects")
          .select("category, sub_aspect_key")
          .in("objective_id", objectiveIds);

        if (subAspectsError) {
          console.error("Error fetching sub-aspects:", subAspectsError);
          setEnabledSubAspects({});
          setLoading(false);
          return;
        }

        // Build the enabled sub-aspects map
        const enabledMap: EnabledSubAspectsMap = {};
        (subAspects || []).forEach((sa) => {
          if (!enabledMap[sa.category]) {
            enabledMap[sa.category] = new Set();
          }
          enabledMap[sa.category].add(sa.sub_aspect_key);
        });

        setEnabledSubAspects(enabledMap);
      } catch (error) {
        console.error("Error in fetchSubAspects:", error);
        setEnabledSubAspects({});
      } finally {
        setLoading(false);
      }
    };

    fetchSubAspects();
  }, [roomId, periodStartDate, periodEndDate]);

  // Helper function to check if a sub-aspect is enabled
  const isSubAspectEnabled = (category: string, subAspectKey: string): boolean => {
    // Map the table name to category key if needed
    const categoryKey = Object.entries(CATEGORY_TO_TABLE).find(
      ([, tableName]) => tableName === category
    )?.[0] || category;

    // Map the rating key to sub_aspect_key if needed
    const subAspectKeyClean = Object.entries(SUB_ASPECT_TO_RATING_KEY).find(
      ([, ratingKey]) => ratingKey === subAspectKey
    )?.[0] || subAspectKey;

    return enabledSubAspects[categoryKey]?.has(subAspectKeyClean) || false;
  };

  return {
    enabledSubAspects,
    isSubAspectEnabled,
    loading,
    hasAnySubAspects: Object.keys(enabledSubAspects).length > 0,
  };
}
