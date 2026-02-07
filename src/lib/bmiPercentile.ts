/**
 * WHO BMI-for-age percentile calculation for children aged 2-19 years
 * Based on WHO Child Growth Standards and CDC Growth Charts
 * 
 * Reference: WHO Child Growth Standards - BMI for age
 * https://www.who.int/tools/child-growth-standards/standards/body-mass-index-for-age-bmi-for-age
 */

// WHO BMI-for-age LMS parameters (simplified data for ages 2-19)
// L = Box-Cox power, M = Median, S = Coefficient of variation
// Data points for key ages (interpolated for intermediate values)
const WHO_BMI_DATA = {
  male: [
    // [age in years, L, M, S]
    [2, -0.63, 16.4, 0.09],
    [3, -0.74, 15.8, 0.09],
    [4, -0.83, 15.5, 0.09],
    [5, -0.91, 15.3, 0.09],
    [6, -0.98, 15.3, 0.10],
    [7, -1.03, 15.4, 0.10],
    [8, -1.08, 15.7, 0.11],
    [9, -1.12, 16.0, 0.11],
    [10, -1.15, 16.5, 0.12],
    [11, -1.17, 17.0, 0.12],
    [12, -1.19, 17.6, 0.13],
    [13, -1.20, 18.2, 0.13],
    [14, -1.21, 18.9, 0.13],
    [15, -1.22, 19.5, 0.13],
    [16, -1.23, 20.1, 0.13],
    [17, -1.24, 20.6, 0.13],
    [18, -1.25, 21.0, 0.13],
    [19, -1.26, 21.4, 0.13],
  ],
  female: [
    // [age in years, L, M, S]
    [2, -0.63, 16.1, 0.09],
    [3, -0.71, 15.6, 0.09],
    [4, -0.79, 15.3, 0.09],
    [5, -0.86, 15.2, 0.10],
    [6, -0.92, 15.3, 0.10],
    [7, -0.97, 15.5, 0.11],
    [8, -1.01, 15.8, 0.11],
    [9, -1.04, 16.3, 0.12],
    [10, -1.06, 16.8, 0.12],
    [11, -1.08, 17.4, 0.13],
    [12, -1.09, 18.0, 0.13],
    [13, -1.10, 18.6, 0.13],
    [14, -1.10, 19.1, 0.13],
    [15, -1.10, 19.5, 0.13],
    [16, -1.10, 19.8, 0.14],
    [17, -1.10, 20.1, 0.14],
    [18, -1.10, 20.4, 0.14],
    [19, -1.10, 20.6, 0.14],
  ],
};

/**
 * Calculate age in years from date of birth to measurement date
 */
export function calculateAgeInYears(dateOfBirth: string, measurementDate: string): number {
  const dob = new Date(dateOfBirth);
  const measureDate = new Date(measurementDate);
  
  let age = measureDate.getFullYear() - dob.getFullYear();
  const monthDiff = measureDate.getMonth() - dob.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && measureDate.getDate() < dob.getDate())) {
    age--;
  }
  
  // Add fractional year based on months
  const totalMonths = (measureDate.getFullYear() - dob.getFullYear()) * 12 + 
                      (measureDate.getMonth() - dob.getMonth());
  return totalMonths / 12;
}

/**
 * Interpolate LMS values for a specific age
 */
function getLMSForAge(ageYears: number, gender: "Male" | "Female"): { L: number; M: number; S: number } | null {
  const data = gender === "Male" ? WHO_BMI_DATA.male : WHO_BMI_DATA.female;
  
  // Clamp age to valid range (2-19 years)
  if (ageYears < 2 || ageYears > 19) {
    return null;
  }
  
  // Find the two data points to interpolate between
  let lower = data[0];
  let upper = data[data.length - 1];
  
  for (let i = 0; i < data.length - 1; i++) {
    if (ageYears >= data[i][0] && ageYears <= data[i + 1][0]) {
      lower = data[i];
      upper = data[i + 1];
      break;
    }
  }
  
  // Linear interpolation
  const ratio = (ageYears - lower[0]) / (upper[0] - lower[0]);
  
  return {
    L: lower[1] + ratio * (upper[1] - lower[1]),
    M: lower[2] + ratio * (upper[2] - lower[2]),
    S: lower[3] + ratio * (upper[3] - lower[3]),
  };
}

/**
 * Calculate Z-score using LMS method
 * Z = ((BMI/M)^L - 1) / (L * S)
 */
function calculateZScore(bmi: number, L: number, M: number, S: number): number {
  if (L === 0) {
    return Math.log(bmi / M) / S;
  }
  return (Math.pow(bmi / M, L) - 1) / (L * S);
}

/**
 * Convert Z-score to percentile using standard normal distribution
 */
function zScoreToPercentile(z: number): number {
  // Using the error function approximation for CDF
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  
  const sign = z < 0 ? -1 : 1;
  z = Math.abs(z) / Math.sqrt(2);
  
  const t = 1.0 / (1.0 + p * z);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);
  
  return Math.round((0.5 * (1.0 + sign * y)) * 1000) / 10; // Round to 1 decimal
}

export interface BMIPercentileResult {
  bmi: number;
  percentile: number;
  zScore: number;
  category: BMICategory;
}

export type BMICategory = 
  | "Underweight"
  | "Healthy Weight"
  | "Overweight"
  | "Obesity"
  | "Severe Obesity";

/**
 * Get BMI category based on percentile (WHO/CDC standards for children)
 */
export function getBMICategoryFromPercentile(percentile: number, bmi: number): BMICategory {
  // Calculate 120% of 95th percentile threshold (approximately BMI 30-35 range depending on age)
  // For simplicity, we use BMI >= 35 as one criteria for severe obesity
  
  if (percentile < 5) {
    return "Underweight";
  } else if (percentile < 85) {
    return "Healthy Weight";
  } else if (percentile < 95) {
    return "Overweight";
  } else {
    // 95th percentile or greater - need to check for severe obesity
    // Severe obesity: 120% of 95th percentile OR BMI >= 35
    if (bmi >= 35) {
      return "Severe Obesity";
    }
    // Note: For precise 120% of 95th percentile calculation, we would need 
    // the actual 95th percentile BMI value for the age/gender, which varies.
    // Using a simplified check: if percentile is very high (>99) AND BMI is elevated
    if (percentile >= 99 && bmi >= 30) {
      return "Severe Obesity";
    }
    return "Obesity";
  }
}

/**
 * Get badge styling for BMI category
 */
export function getBMICategoryStyle(category: BMICategory): {
  variant: "default" | "secondary" | "destructive" | "outline";
  className?: string;
} {
  switch (category) {
    case "Underweight":
      return { variant: "secondary" };
    case "Healthy Weight":
      return { variant: "default" };
    case "Overweight":
      return { variant: "outline", className: "border-orange-500 text-orange-600" };
    case "Obesity":
      return { variant: "destructive" };
    case "Severe Obesity":
      return { variant: "destructive", className: "bg-red-700 hover:bg-red-800" };
  }
}

/**
 * Calculate BMI percentile for a child based on WHO standards
 * 
 * @param heightCm - Height in centimeters
 * @param weightKg - Weight in kilograms
 * @param dateOfBirth - Child's date of birth (YYYY-MM-DD)
 * @param measurementDate - Date of measurement (YYYY-MM-DD)
 * @param gender - "Male" or "Female"
 * @returns BMI percentile result or null if calculation not possible
 */
export function calculateBMIPercentile(
  heightCm: number | null,
  weightKg: number | null,
  dateOfBirth: string | null,
  measurementDate: string,
  gender: string | null
): BMIPercentileResult | null {
  // Validate inputs
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) {
    return null;
  }
  
  if (!dateOfBirth || !gender) {
    return null;
  }
  
  // Normalize gender
  const normalizedGender = gender.toLowerCase() === "male" ? "Male" : "Female";
  
  // Calculate BMI
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  
  // Calculate age
  const ageYears = calculateAgeInYears(dateOfBirth, measurementDate);
  
  // Get LMS parameters
  const lms = getLMSForAge(ageYears, normalizedGender);
  
  if (!lms) {
    // Age out of range (< 2 or > 19), return basic BMI without percentile
    return null;
  }
  
  // Calculate Z-score and percentile
  const zScore = calculateZScore(bmi, lms.L, lms.M, lms.S);
  const percentile = zScoreToPercentile(zScore);
  
  // Get category based on percentile
  const category = getBMICategoryFromPercentile(percentile, bmi);
  
  return {
    bmi,
    percentile: Math.max(0.1, Math.min(99.9, percentile)), // Clamp to reasonable range
    zScore,
    category,
  };
}

/**
 * Simple BMI calculation (for when we don't have age/gender data)
 */
export function calculateBMI(heightCm: number | null, weightKg: number | null): number | null {
  if (!heightCm || !weightKg || heightCm <= 0) return null;
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

/**
 * Get adult BMI category (fallback when age is out of range)
 */
export function getAdultBMICategory(bmi: number | null): {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
} {
  if (bmi === null) return { label: "-", variant: "outline" };
  if (bmi < 18.5) return { label: "Underweight", variant: "secondary" };
  if (bmi < 25) return { label: "Normal weight", variant: "default" };
  if (bmi < 30) return { label: "Overweight", variant: "destructive" };
  return { label: "Obese", variant: "destructive" };
}
