import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'

// Comments on one flag. Visibility follows the same rule as team notes:
// internal (own org only) or shared (both deal parties). External
// counterparties can only post shared comments.
export default function FlagComments({ flagId }) {
  const { user, canComment } = useAuth()
  const [comments, setComments] = useState([])
  const [text, setText] = useState('')
  const [visibility, setVisibility] = useState('shared')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api.getFlagComments(flagId)
      .then((data) => { if (!cancelled) setComments(Array.isArray(data) ? data : []) })
      .catch(() => { if (!cancelled) setComments([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [flagId])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!text.trim()) return
    setMessage('')
    try {
      const saved = await api.addFlagComment(flagId, { text: text.trim(), visibility })
      setComments((prev) => [...prev, saved])
      setText('')
      setMessage('Comment added.')
    } catch (err) {
      setMessage(`Could not save the comment: ${err.message || 'server error'}.`)
    }
  }

  return (
    <section aria-label={`Comments on ${flagId}`} className="comments">
      <h4>Comments</h4>
      {loading ? <p>Loading comments...</p> : comments.length === 0 ? (
        <p className="muted">No comments yet.</p>
      ) : (
        <ul className="note-list">
          {comments.map((c) => (
            <li key={c.commentId || c.id}>
              <p><strong>{c.authorName || c.author}</strong> · {c.visibility === 'shared' ? 'Shared with both sides' : 'Internal: your organisation only'}{c.createdAt ? ` · ${new Date(c.createdAt).toLocaleString()}` : ''}</p>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      )}
      {canComment ? (
        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor={`comment-${flagId}`}>Add a comment</label>
            <textarea id={`comment-${flagId}`} rows="2" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <fieldset>
            <legend>Who can see this comment</legend>
            <div className="radio-row">
              <label><input type="radio" name={`vis-${flagId}`} value="shared" checked={visibility === 'shared'} onChange={() => setVisibility('shared')} /> Shared: both sides</label>
              {user?.role !== 'external' ? (
                <label><input type="radio" name={`vis-${flagId}`} value="internal" checked={visibility === 'internal'} onChange={() => setVisibility('internal')} /> Internal: your organisation only</label>
              ) : null}
            </div>
          </fieldset>
          <p><button type="submit" className="btn btn-secondary" disabled={!text.trim()}>Post comment</button></p>
          {message ? <p role="status">{message}</p> : null}
        </form>
      ) : (
        <p className="muted">Your role is read-only, so you cannot comment on flags.</p>
      )}
    </section>
  )
}
