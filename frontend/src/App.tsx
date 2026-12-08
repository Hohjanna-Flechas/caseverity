import { useState } from "react";

import "./App.css";

import {
  ApiError,
  submitApplication,
  type CreditApplicationRequest,
  type SubmitApplicationResponse,
} from "./api/applications";
import CaseCard from "./components/CaseCard";
import SystemStatusCard from "./components/SystemStatusCard";

function App() {
  const [result, setResult] =
    useState<SubmitApplicationResponse | null>(null);
  const [submittedApplication, setSubmittedApplication] =
    useState<CreditApplicationRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmitApplication() {
    setIsSubmitting(true);
    setError(null);
    setResult(null);

    const requestId = Date.now();

    const application: CreditApplicationRequest = {
      application_id: `APP-UI-${requestId}`,
      applicant_id: `SYNTH-UI-${requestId}`,
      created_at: new Date().toISOString(),

      requested_amount: 6000,
      credit_duration_months: 24,
      credit_purpose: "education",

      age: 32,
      employment_status: "employed",
      employment_duration: "3_years",

      existing_credit_count: 1,
      savings_status: "moderate",
      installment_commitments: "low",
      housing_status: "rent",

      credit_history: "good",
      guarantor_status: "none",
    };

    try {
      const response = await submitApplication(application);

      setSubmittedApplication(application);
      setResult(response);

      setResult(response);
    } catch (caughtError) {
      if (caughtError instanceof ApiError) {
        setError(
          `${caughtError.status}: ${caughtError.message}`,
        );
      } else {
        setError("Unable to connect to CaseVerity API.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="dashboard">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">
              AI-assisted decision review platform
            </p>

            <h1>CaseVerity</h1>

            <p className="hero-copy">
              Review cases with clear risk, policy, and human decision context.
            </p>
          </div>

          <SystemStatusCard
            label="System status"
            value={
              result
                ? "API connection verified"
                : "Frontend foundation ready"
            }
          />
        </header>

        <section className="case-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Review queue</p>
              <h2>Cases requiring review</h2>
            </div>

            <span className="case-count">
              {result ? "1 case" : "0 cases"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSubmitApplication}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Submitting..."
              : "Submit synthetic application"}
          </button>

          {error && (
            <p role="alert">
              {error}
            </p>
          )}

          {result && submittedApplication && (
            <CaseCard
              caseId={result.review_case.case_id}
              purpose={submittedApplication.credit_purpose}
              requestedAmount={submittedApplication.requested_amount}
              riskLevel={result.risk_assessment.risk_level}
              status={result.review_case.status}
            />
          )}
        </section>
      </section>
    </main>
  );
}

export default App;