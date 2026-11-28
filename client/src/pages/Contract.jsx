import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Seo from '../components/Seo.jsx'
import Loading from '../components/Loading.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { api, loadWithFallback, demoNotesFor } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { demoContract } from '../lib/demoFallback.js'
import { formatUSD } from '../lib/format.js'

export default function Contract() {
  const { user, canCreateNote } = useAuth()
  const navigate = useNavigate()
  const [contract, setContract] = useState(null)
  const [notes, setNotes] = useState([])
  const [isFallback, setIsFallback] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [clause, setClause] = useState('3.1')
  const [visibility, setVisibility] = useState('shared')
  const [noteText, setNoteText] = useState('')
  const [noteMsg, setNoteMsg] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [c, n] = await Promise.all([
        loadWithFallback(() => api.getContract(), demoContract),
        loadWithFallback(() => api.getNotes(), demoNotesFor(user)),
      ])
      setContract(c.data)
      setNotes(Array.isArray(n.data) ? n.data : demoNotesFor(user))
      setIsFallback(c.isFallback || n.isFallback)
      if (c.isFallback || n.isFallback) setError(c.error || n.error)
    } catch (err) {
      if (err && err.status === 401) { navigate('/signin', { replace: true }); return }
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [user, navigate])

  useEffect(() => { load() }, [load])

  async function handleAddNote(e) {
    e.preventDefault()
    if (!noteText.trim()) return
    // The author is the signed-in user, never a free-text choice.
    const note = { clause, text: noteText.trim(), visibility }
    setSaving(true)
    setNoteMsg('')
    if (isFallback) {
      setNotes((prev) => [...prev, { ...note, id: `note-local-${Date.now()}`, author: user?.name || 'You', orgId: user?.orgId }])
      setNoteText('')
      setNoteMsg('Note added to the demo view only. The server is unreachable, so it was not saved.')
      setSaving(false)
      return
    }
    try {
      const saved = await api.addNote(note)
      const savedNote = saved && typeof saved === 'object' ? { ...note, ...saved } : note
      setNotes((prev) => [...prev, savedNote])
      setNoteText('')
      setNoteMsg('Note added.')
    } catch (err) {
      setNoteMsg(`Could not save the note: ${err.message || 'server error'}. It was not saved.`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (<><Seo title="Contract" description="The Northside Agency and Bright Retail contract: terms, clauses, and team notes." /><h1 tabIndex={-1}>Contract</h1><Loading label="Loading contract" /></>)
  if (!contract) return (<><Seo title="Contract" description="The Northside Agency and Bright Retail contract." /><h1 tabIndex={-1}>Contract</h1><EmptyState title="No contract data" message="No contract data is available right now." /></>)

  return (
    <div>
      <Seo title="Contract" description="The Northside Agency and Bright Retail contract: terms, clauses, and team notes." />
      <nav className="breadcrumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">Contract</li></ol></nav>
      <h1 tabIndex={-1}>Contract</h1>
      <p className="lead">{contract.seller} (seller) and {contract.buyer} (buyer), {contract.title || 'Marketing SOW'}, {contract.term}. Total contract value: {formatUSD(contract.totalValue ?? 180000)}.</p>
      {isFallback ? (
        <div className="demo-banner" role="status"><p><strong>Demo data:</strong> the server could not be reached, so this page is showing the bundled demo data.</p></div>
      ) : null}
      {isFallback && error ? <ErrorState message="The API is unreachable, so the demo is showing bundled demo data below." onRetry={load} /> : null}

      <section aria-labelledby="terms-heading">
        <h2 id="terms-heading">Terms table</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">Term</th><th scope="col">Contract value</th><th scope="col">Clause</th></tr></thead>
            <tbody>
              {(contract.terms || []).map((t, i) => (
                <tr key={i}><th scope="row">{t.term}</th><td>{t.value}</td><td>{t.clause}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="clauses-heading">
        <h2 id="clauses-heading">Clause text</h2>
        {(contract.clauses || []).map((c) => (
          <article className="card" key={c.clause}>
            <h3>Clause {c.clause}: {c.title}</h3>
            <p>{c.text}</p>
          </article>
        ))}
      </section>

      <section aria-labelledby="notes-heading">
        <h2 id="notes-heading">Team notes</h2>
        <p>Both teams add notes so the shared understanding of the contract is written down, not just remembered. The flag engine checks invoices against the contract text plus these notes. <strong>Shared</strong> notes are visible to both sides. <strong>Internal</strong> notes stay inside your organisation and are never shown to the counterparty.</p>
        {notes.length === 0 ? <EmptyState title="No team notes yet" message="Add the first team note below." /> : (
          <ul className="note-list">
            {notes.map((n, i) => (
              <li key={n.id || i}>
                <p><strong>Note on Clause {n.clause}</strong> ({n.author || 'Team'}) · {n.visibility === 'shared' ? 'Shared with both sides' : 'Internal: your organisation only'}</p>
                <p>{n.text}</p>
              </li>
            ))}
          </ul>
        )}

        {canCreateNote ? (
          <>
            <h3>Add a team note</h3>
            <form onSubmit={handleAddNote}>
              <label htmlFor="note-clause">Clause</label>
              <select id="note-clause" value={clause} onChange={(e) => setClause(e.target.value)}>
                {['2.1', '2.2', '2.4', '3.1', '3.3', '3.4', '4.2', '5.1', '6.1', '7.2'].map((c) => (<option key={c} value={c}>Clause {c}</option>))}
              </select>
              <fieldset>
                <legend>Who can see this note</legend>
                <div className="radio-row">
                  <label><input type="radio" name="note-visibility" value="shared" checked={visibility === 'shared'} onChange={() => setVisibility('shared')} /> Shared: both sides</label>
                  <label><input type="radio" name="note-visibility" value="internal" checked={visibility === 'internal'} onChange={() => setVisibility('internal')} /> Internal: your organisation only</label>
                </div>
              </fieldset>
              <label htmlFor="note-text">Note (as {user?.name || 'you'})</label>
              <textarea id="note-text" rows="4" value={noteText} onChange={(e) => setNoteText(e.target.value)} required placeholder="Write what was agreed, in plain words." />
              <p><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Add note'}</button></p>
              {noteMsg ? <p role="status">{noteMsg}</p> : null}
            </form>
          </>
        ) : (
          <p className="muted">Your role is read-only for notes, so you cannot add one. Ask a Project Manager, Finance Lead, or Org Admin on your team.</p>
        )}
      </section>
    </div>
  )
}
