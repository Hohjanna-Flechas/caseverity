export type RiskLevel = "low" | "medium" | "high";

export type CaseStatus =
  | "received"
  | "validated"
  | "assessing"
  | "ready_for_review"
  | "more_information_required"
  | "approved"
  | "rejected"
  | "failed";

export type CreditApplicationRequest = {
  application_id: string;
  applicant_id: string;
  created_at: string;

  requested_amount: number;
  credit_duration_months: number;
  credit_purpose: string;

  age: number;
  employment_status: string;
  employment_duration: string;

  existing_credit_count: number;
  savings_status: string;
  installment_commitments: string;
  housing_status: string;

  credit_history: string;
  guarantor_status: string;
};

export type RiskAssessmentResponse = {
  risk_score: number;
  risk_level: RiskLevel;
  risk_factors: string[];
  assessment_source: string;
  assessed_at: string;
};

export type ReviewCaseResponse = {
  case_id: string;
  status: CaseStatus;
  created_at: string;
  updated_at: string;
};

export type SubmitApplicationResponse = {
  application_id: string;
  risk_assessment: RiskAssessmentResponse;
  review_case: ReviewCaseResponse;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

export async function submitApplication(
  application: CreditApplicationRequest,
): Promise<SubmitApplicationResponse> {
  const response = await fetch(`${API_BASE_URL}/applications`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(application),
  });

  if (!response.ok) {
    const errorBody: unknown = await response.json();

    let message = `Request failed with status ${response.status}`;

    if (
      typeof errorBody === "object" &&
      errorBody !== null &&
      "detail" in errorBody &&
      typeof errorBody.detail === "string"
    ) {
      message = errorBody.detail;
    }

    throw new ApiError(message, response.status);
  }

  return response.json() as Promise<SubmitApplicationResponse>;
}