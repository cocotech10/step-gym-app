import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { parseStarThresholds, type StarThreshold } from "@/lib/fmsAutoConvert";

export type { StarThreshold };

export interface FMSSubAspect {
  key: string;
  label: string;
  description: string | null;
  sort_order: number;
  auto_convert: boolean;
  score_unit: string | null;
  star_thresholds: StarThreshold[];
}

export interface FMSCategory {
  id: string;
  key: string;
  label: string;
  sort_order: number;
  subAspects: FMSSubAspect[];
}

export interface AspectData {
  aspect: string;
  categoryKey: string;
  subAspects: {
    key: string; // used as rating key: `${subAspectKey}_rating` style — now just the sub_aspect_key
    subAspectKey: string;
    name: string;
    description: string | null;
    autoConvert: boolean;
    scoreUnit: string | null;
    starThresholds: StarThreshold[];
  }[];
}

export function useFMSData() {
  const [categories, setCategories] = useState<FMSCategory[]>([]);
  const [aspectsData, setAspectsData] = useState<AspectData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const [catRes, subRes] = await Promise.all([
      supabase.from("fms_categories").select("*").order("sort_order"),
      supabase.from("fms_sub_aspects").select("*").order("sort_order"),
    ]);

    const cats = catRes.data || [];
    const subs = subRes.data || [];

    const fmsCategories: FMSCategory[] = cats.map((cat) => ({
      id: cat.id,
      key: cat.key,
      label: cat.label,
      sort_order: cat.sort_order,
      subAspects: subs
        .filter((s) => s.category_id === cat.id)
        .map((s) => ({
          key: s.key,
          label: s.label,
          description: s.description,
          sort_order: s.sort_order,
          auto_convert: s.auto_convert ?? false,
          score_unit: s.score_unit ?? null,
          star_thresholds: parseStarThresholds(s.star_thresholds),
        })),
    }));

    setCategories(fmsCategories);

    // Build aspects data for evaluation pages
    const aspects: AspectData[] = fmsCategories.map((cat) => ({
      aspect: cat.label,
      categoryKey: cat.key,
      subAspects: cat.subAspects.map((sub) => ({
        key: sub.key, // generic key for ratings storage
        subAspectKey: sub.key,
        name: sub.label,
        description: sub.description,
        autoConvert: sub.auto_convert,
        scoreUnit: sub.score_unit,
        starThresholds: sub.star_thresholds,
      })),
    }));

    setAspectsData(aspects);
    setLoading(false);
  };

  const refetch = () => fetchData();

  return { categories, aspectsData, loading, refetch };
}

// Helper to get sub-aspect label from categories
export function getSubAspectLabelFromCategories(categories: FMSCategory[], key: string): string {
  for (const cat of categories) {
    const sub = cat.subAspects.find((s) => s.key === key);
    if (sub) return sub.label;
  }
  return key;
}

// Helper to get category key for a sub-aspect
export function getCategoryForSubAspectFromCategories(categories: FMSCategory[], subAspectKey: string): string | null {
  for (const cat of categories) {
    if (cat.subAspects.some((s) => s.key === subAspectKey)) {
      return cat.key;
    }
  }
  return null;
}
