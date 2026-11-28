export default function KpiCard({ label, value, detail, tone }) {
  return (
    <article className={`kpi-card${tone ? ` kpi-${tone}` : ''}`}>
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value}</p>
      {detail ? <p className="kpi-detail">{detail}</p> : null}
    </article>
  )
}
