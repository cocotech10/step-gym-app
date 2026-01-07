export interface SubAspect {
  key: string;
  label: string;
}

export interface SubAspectCategory {
  key: string;
  label: string;
  subAspects: SubAspect[];
}

export const SUB_ASPECT_CATEGORIES: SubAspectCategory[] = [
  {
    key: "body_management",
    label: "Body Management",
    subAspects: [
      { key: "balance_static", label: "Balance Static" },
      { key: "balance_dynamic", label: "Balance Dynamic" },
      { key: "rolling", label: "Rolling" },
      { key: "hanging", label: "Hanging" },
      { key: "posture", label: "Posture" },
    ],
  },
  {
    key: "locomotor_skills",
    label: "Locomotor Skills",
    subAspects: [
      { key: "running", label: "Running" },
      { key: "jumping", label: "Jumping" },
      { key: "hopping", label: "Hopping" },
      { key: "skipping", label: "Skipping" },
    ],
  },
  {
    key: "object_control",
    label: "Object Control",
    subAspects: [
      { key: "throwing", label: "Throwing" },
      { key: "catching", label: "Catching" },
      { key: "kicking", label: "Kicking" },
      { key: "visual_motor_coordination", label: "Visual Motor Coordination" },
    ],
  },
  {
    key: "social_emotional",
    label: "Social & Emotional",
    subAspects: [
      { key: "self_awareness", label: "Self-Awareness" },
      { key: "self_management_regulation", label: "Self-Management/Regulation" },
      { key: "social_awareness", label: "Social Awareness" },
      { key: "relationship_skills", label: "Relationship Skills" },
    ],
  },
];

export const getSubAspectLabel = (key: string): string => {
  for (const category of SUB_ASPECT_CATEGORIES) {
    const subAspect = category.subAspects.find((sa) => sa.key === key);
    if (subAspect) return subAspect.label;
  }
  return key;
};

export const getCategoryForSubAspect = (subAspectKey: string): string | null => {
  for (const category of SUB_ASPECT_CATEGORIES) {
    if (category.subAspects.some((sa) => sa.key === subAspectKey)) {
      return category.key;
    }
  }
  return null;
};
