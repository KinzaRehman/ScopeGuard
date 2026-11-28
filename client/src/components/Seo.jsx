import { useEffect } from 'react'

export default function Seo({ title, description }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ScopeGuard` : 'ScopeGuard: One contract, both sides, no surprises'
    document.title = fullTitle
    const setMeta = (selector, value) => {
      const el = document.querySelector(selector)
      if (el && value) el.setAttribute('content', value)
    }
    if (description) {
      setMeta('meta[name="description"]', description)
      setMeta('meta[property="og:description"]', description)
      setMeta('meta[name="twitter:description"]', description)
    }
    setMeta('meta[property="og:title"]', fullTitle)
    setMeta('meta[name="twitter:title"]', fullTitle)
  }, [title, description])
  return null
}
