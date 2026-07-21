/** Why a feature matters to users or the business. */
export interface BusinessValue {
  description: string;
}

/** An actionable suggestion to strengthen a feature. */
export interface FutureImprovement {
  description: string;
}

/** A documented application feature. */
export interface Feature {
  name: string;
  description: string;
  /** Primary framework associated with this feature (e.g. "Next.js"). */
  framework: string;
  /** Confidence in the range 0–1 (1 = very high certainty). */
  confidenceScore: number;
  businessValue: BusinessValue;
  mainFiles: string[];
  relatedRoutes: string[];
  dependencies: string[];
  futureImprovements: FutureImprovement[];
}

/** Response payload containing documented features. */
export interface FeatureResponse {
  features: Feature[];
}
