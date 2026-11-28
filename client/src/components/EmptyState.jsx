export default function EmptyState({ title, message }) {
  return (
    <div className="state-block">
      <h2>{title || 'Nothing here yet'}</h2>
      <p>{message || 'There is no data to show right now.'}</p>
    </div>
  )
}
