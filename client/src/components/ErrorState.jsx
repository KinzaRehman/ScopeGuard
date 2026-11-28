export default function ErrorState({ message, onRetry, fallbackNote }) {
  return (
    <div className="state-block error-state" role="alert">
      <h2>Could not reach the server</h2>
      <p>{message || 'The ScopeGuard API did not respond. Check that the server is running, then try again.'}</p>
      {fallbackNote ? <p>{fallbackNote}</p> : null}
      {onRetry ? (
        <button type="button" className="btn btn-primary" onClick={onRetry}>Retry</button>
      ) : null}
    </div>
  )
}
