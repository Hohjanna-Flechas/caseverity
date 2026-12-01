import "./App.css";

import CaseCard from "./components/CaseCard";
import SystemStatusCard from "./components/SystemStatusCard";

function App() {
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
            value="Frontend foundation ready"
          />
        </header>

        <section className="case-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Review queue</p>
              <h2>Cases requiring review</h2>
            </div>

            <span className="case-count">1 case</span>
          </div>

          <CaseCard
            caseId="CASE-APP-0001"
            purpose="Education"
            requestedAmount={6000}
            riskLevel="medium"
            status="Ready for review"
          />
        </section>
      </section>
    </main>
  );
}

export default App;