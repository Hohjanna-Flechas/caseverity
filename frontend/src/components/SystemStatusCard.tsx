type SystemStatusCardProps = {
  label: string;
  value: string;
};

function SystemStatusCard({
  label,
  value,
}: SystemStatusCardProps) {
  return (
    <div className="status-card">
      <span className="status-dot" />

      <div>
        <p className="status-label">{label}</p>
        <p className="status-value">{value}</p>
      </div>
    </div>
  );
}

export default SystemStatusCard;