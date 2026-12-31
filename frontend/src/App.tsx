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

type ConfirmedSubmission = {
  application: CreditApplicationRequest;
  response: SubmitApplicationResponse;
  receivedAt: Date;
};

type ResubmitNotice = "duplicate" | "unexpected-success";

function describeError(caughtError: unknown) {
  if (caughtError instanceof ApiError) {
    return `${caughtError.status}: ${caughtError.message}`;
  }

  return "Unable to connect to CaseVerity API.";
}

function App() {
  const [confirmed, setConfirmed] =
    useState<ConfirmedSubmission | null>(null);
  const [notice, setNotice] = useState<ResubmitNotice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"new" | "resubmit" | null>(null);

  const isPending = pending !== null;
  const canResubmit =
    confirmed?.response.review_case.status === "ready_for_review";

  async function handleSubmitApplication() {
    setPending("new");
    setError(null);
    setNotice(null);
    setConfirmed(null);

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

      // Only pair the submitted data with a matching, displayable result.
      if (
        response?.application_id !== application.application_id ||
        typeof response.review_case?.case_id !== "string" ||
        !response.review_case.case_id.trim() ||
        typeof response.review_case.status !== "string" ||
        !response.review_case.status.trim() ||
        !["low", "medium", "high"].includes(response.risk_assessment?.risk_level)
      ) {
        setError(
          "Could not verify the submission. Check the original request before trying again.",
        );
        return;
      }

      setConfirmed({ application, response, receivedAt: new Date() });
    } catch (caughtError) {
      setError(describeError(caughtError));
    } finally {
      setPending(null);
    }
  }

  async function handleResubmitApplication() {
    if (!confirmed) {
      return;
    }

    setPending("resubmit");
    setError(null);
    setNotice(null);

    try {
      await submitApplication(confirmed.application);

      // A duplicate should be rejected. Keep the original result.
      setNotice("unexpected-success");
    } catch (caughtError) {
      if (caughtError instanceof ApiError && caughtError.status === 409) {
        setNotice("duplicate");
      } else {
        setError(describeError(caughtError));
      }
    } finally {
      setPending(null);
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
              confirmed && !error
                ? "API connection verified"
                : "Frontend foundation ready"
            }
          />
        </header>

        <section className="case-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Review result</p>
              <h2>Latest submitted case</h2>
            </div>
          </div>

          <p className="data-disclosure">
            <strong>Synthetic data only.</strong> The risk assessment is a
            mock example, not a real analysis.
          </p>

          <div className="actions">
            <button
              type="button"
              className="button button--primary"
              onClick={handleSubmitApplication}
              disabled={isPending}
            >
              {pending === "new"
                ? "Submitting..."
                : "Submit synthetic application"}
            </button>

            {canResubmit && (
              <button
                type="button"
                className="button button--secondary"
                onClick={handleResubmitApplication}
                disabled={isPending}
              >
                {pending === "resubmit"
                  ? "Resubmitting..."
                  : "Resubmit this application"}
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}

          {/* Always mounted so screen readers announce new notices. */}
          <div role="status" aria-label="Resubmission notice">
            {notice === "duplicate" && confirmed && (
              <p className="notice">
                <strong>Already submitted.</strong> The case below is the
                previously confirmed snapshot, received at{" "}
                {confirmed.receivedAt.toLocaleTimeString()}. It has not been
                rechecked.
              </p>
            )}

            {notice === "unexpected-success" && (
              <p className="notice notice--warning">
                <strong>Warning: investigation needed.</strong> The
                resubmission was accepted instead of being rejected as a
                duplicate. The original confirmed result is still shown.
                Report this before resubmitting again.
              </p>
            )}
          </div>

          {confirmed && (
            <CaseCard
              caseId={confirmed.response.review_case.case_id}
              purpose={confirmed.application.credit_purpose}
              requestedAmount={confirmed.application.requested_amount}
              riskLevel={confirmed.response.risk_assessment.risk_level}
              status={confirmed.response.review_case.status}
            />
          )}
        </section>
      </section>
    </main>
  );
}

export default App;
