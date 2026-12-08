type CaseCardProps = {
  caseId: string;
  purpose: string;
  requestedAmount: number;
  riskLevel: "low" | "medium" | "high";
  status: string;
};

function formatLabel(value: string) {
  const normalizedValue = value.replaceAll("_", " ");

  return (
    normalizedValue.charAt(0).toUpperCase() +
    normalizedValue.slice(1)
  );
}

function CaseCard({
  caseId,
  purpose,
  requestedAmount,
  riskLevel,
  status,
}: CaseCardProps) {
  return (
    <article className="case-card">
      <div className="case-card__header">
        <div>
          <p className="case-card__label">Review case</p>
          <h2>{caseId}</h2>
        </div>

        <span className={`risk-badge risk-badge--${riskLevel}`}>
          {riskLevel}
        </span>
      </div>

      <dl className="case-card__details">
        <div>
          <dt>Purpose</dt>
          <dd>{formatLabel(purpose)}</dd>
        </div>

        <div>
          <dt>Requested amount</dt>
          <dd>${requestedAmount.toLocaleString()}</dd>
        </div>

        <div>
          <dt>Status</dt>
          <dd>{formatLabel(status)}</dd>
        </div>
      </dl>
    </article>
  );
}

export default CaseCard;