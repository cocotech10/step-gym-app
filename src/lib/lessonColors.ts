// Predefined color palette for lessons - visually distinct and accessible
const LESSON_COLORS = [
  { bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-700 dark:text-blue-300", hover: "hover:bg-blue-200 dark:hover:bg-blue-900/50" },
  { bg: "bg-emerald-100 dark:bg-emerald-900/30", text: "text-emerald-700 dark:text-emerald-300", hover: "hover:bg-emerald-200 dark:hover:bg-emerald-900/50" },
  { bg: "bg-violet-100 dark:bg-violet-900/30", text: "text-violet-700 dark:text-violet-300", hover: "hover:bg-violet-200 dark:hover:bg-violet-900/50" },
  { bg: "bg-amber-100 dark:bg-amber-900/30", text: "text-amber-700 dark:text-amber-300", hover: "hover:bg-amber-200 dark:hover:bg-amber-900/50" },
  { bg: "bg-rose-100 dark:bg-rose-900/30", text: "text-rose-700 dark:text-rose-300", hover: "hover:bg-rose-200 dark:hover:bg-rose-900/50" },
  { bg: "bg-cyan-100 dark:bg-cyan-900/30", text: "text-cyan-700 dark:text-cyan-300", hover: "hover:bg-cyan-200 dark:hover:bg-cyan-900/50" },
  { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-300", hover: "hover:bg-orange-200 dark:hover:bg-orange-900/50" },
  { bg: "bg-teal-100 dark:bg-teal-900/30", text: "text-teal-700 dark:text-teal-300", hover: "hover:bg-teal-200 dark:hover:bg-teal-900/50" },
  { bg: "bg-pink-100 dark:bg-pink-900/30", text: "text-pink-700 dark:text-pink-300", hover: "hover:bg-pink-200 dark:hover:bg-pink-900/50" },
  { bg: "bg-indigo-100 dark:bg-indigo-900/30", text: "text-indigo-700 dark:text-indigo-300", hover: "hover:bg-indigo-200 dark:hover:bg-indigo-900/50" },
  { bg: "bg-lime-100 dark:bg-lime-900/30", text: "text-lime-700 dark:text-lime-300", hover: "hover:bg-lime-200 dark:hover:bg-lime-900/50" },
  { bg: "bg-fuchsia-100 dark:bg-fuchsia-900/30", text: "text-fuchsia-700 dark:text-fuchsia-300", hover: "hover:bg-fuchsia-200 dark:hover:bg-fuchsia-900/50" },
];

// Generate a consistent hash from a string using djb2 algorithm for better distribution
const hashString = (str: string): number => {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) + hash) ^ char; // hash * 33 XOR char
  }
  // Use multiple parts of UUID for more variation
  const parts = str.split('-');
  if (parts.length > 1) {
    // XOR with parsed hex values from different UUID sections for better spread
    const extraHash = parseInt(parts[0], 16) ^ parseInt(parts[parts.length - 1].slice(0, 8), 16);
    hash = hash ^ extraHash;
  }
  return Math.abs(hash);
};

// Get consistent color for a lesson based on its ID
export const getLessonColor = (lessonId: string) => {
  const index = hashString(lessonId) % LESSON_COLORS.length;
  return LESSON_COLORS[index];
};

// Get combined class names for a lesson
export const getLessonColorClasses = (lessonId: string) => {
  const color = getLessonColor(lessonId);
  return `${color.bg} ${color.text} ${color.hover}`;
};
