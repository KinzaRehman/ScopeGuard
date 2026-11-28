export default function Loading({ label = 'Loading' }) {
  return (
    <div className="state-block" role="status" aria-live="polite">
      <p className="spinner" aria-hidden="true">...</p>
      <p>{label}...</p>
    </div>
  )
}
