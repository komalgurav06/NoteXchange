import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import { removeNoteRating, updateNoteRating } from '../../api/notes'
import { Badge } from '../ui'
import { isNoteOwner } from '../../utils/notes'
import { textButtonClass } from '../../utils/styles'

function StarIcon({ filled }) {
  return (
    <svg aria-hidden="true" className={`h-6 w-6 ${filled ? 'text-warning' : 'text-fg-muted'}`} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.2" viewBox="0 0 20 20">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.446a1 1 0 0 0-.363 1.118l1.287 3.957c.3.922-.755 1.688-1.538 1.118l-3.367-2.446a1 1 0 0 0-1.176 0l-3.367 2.446c-.783.57-1.838-.196-1.538-1.118l1.287-3.957a1 1 0 0 0-.363-1.118L2.039 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.31-3.958Z" />
    </svg>
  )
}

function computeStars(avg) {
  const full = Math.floor(avg)
  const stars = []
  for (let i = 0; i < 5; i += 1) {
    stars.push(i < full)
  }
  return stars
}

export default function NoteRating({ note, user, onUpdate }) {
  const owner = isNoteOwner(note, user)
  const [rating, setRating] = useState(note && note.my_rating ? note.my_rating : null)
  const [average, setAverage] = useState(note && note.rating_average ? Number(note.rating_average) : 0)
  const [count, setCount] = useState(note && note.rating_count ? Number(note.rating_count) : 0)
  const [hover, setHover] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const abortRef = useRef(null)

  useEffect(() => {
    setRating(note && note.my_rating ? note.my_rating : null)
    setAverage(note && note.rating_average ? Number(note.rating_average) : 0)
    setCount(note && note.rating_count ? Number(note.rating_count) : 0)
    setError('')
    setHover(0)
  }, [note && note.id])

  useEffect(() => {
    return function() {
      if (abortRef.current) {
        abortRef.current.abort()
      }
    }
  }, [])

  const starsDisplay = useMemo(function() { return computeStars(average) }, [average])
  const displayValue = hover || rating || 0

  async function submit(value) {
    if (owner || saving || inFlight.current) {
      return
    }
    inFlight.current = true
    setSaving(true)
    setError('')
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const response = await updateNoteRating(note.id, value)
      const data = response && response.data ? response.data : null
      setRating(data && data.my_rating ? data.my_rating : value)
      setAverage(data && typeof data.rating_average !== 'undefined' ? Number(data.rating_average) : average)
      setCount(data && typeof data.rating_count !== 'undefined' ? Number(data.rating_count) : count)
      if (onUpdate) {
        onUpdate(data)
      }
    } catch (requestError) {
      if (requestError && requestError.name === 'AbortError') {
        return
      }
      if (requestError instanceof ApiError) {
        if (requestError.status === 403) {
          setError('You cannot rate your own note.')
        } else if (requestError.status === 404) {
          setError('Note not found.')
        } else if (requestError.status === 429) {
          setError('Too many requests. Please wait a moment and try again.')
        } else {
          setError(requestError.message || 'Rating could not be saved.')
        }
      } else {
        setError('Unable to reach the server. Check your connection and try again.')
      }
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  async function remove() {
    if (owner || saving || inFlight.current) {
      return
    }
    inFlight.current = true
    setSaving(true)
    setError('')
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const response = await removeNoteRating(note.id)
      const data = response && response.data ? response.data : null
      setRating(data && data.my_rating ? data.my_rating : null)
      setAverage(data && typeof data.rating_average !== 'undefined' ? Number(data.rating_average) : 0)
      setCount(data && typeof data.rating_count !== 'undefined' ? Number(data.rating_count) : 0)
      if (onUpdate) {
        onUpdate(data)
      }
    } catch (requestError) {
      if (requestError && requestError.name === 'AbortError') {
        return
      }
      if (requestError instanceof ApiError) {
        if (requestError.status === 404) {
          setError('Rating not found.')
        } else if (requestError.status === 429) {
          setError('Too many requests. Please wait a moment and try again.')
        } else {
          setError(requestError.message || 'Rating could not be removed.')
        }
      } else {
        setError('Unable to reach the server. Check your connection and try again.')
      }
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  return (
    <section className="nx-panel" aria-live="polite">
      <div className="nx-panel-head">
        <div>
          <p className="nx-eyebrow">Community feedback</p>
          <h2 className="nx-panel-title mt-1">Ratings</h2>
        </div>
        <Badge tone={count > 0 ? 'brand' : 'neutral'}>
          {count > 0 ? `${count} rating${count === 1 ? '' : 's'}` : 'Not rated yet'}
        </Badge>
      </div>
      <div className="nx-panel__body">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-0.5" aria-label={count > 0 ? 'Rated ' + average.toFixed(1) + ' out of 5 from ' + count + ' ratings' : 'No ratings yet'}>
            {starsDisplay.map(function(filled, idx) {
              return <StarIcon filled={filled} key={idx} />
            })}
          </div>
          <p className="text-sm font-semibold text-fg">
            {count > 0 ? average.toFixed(1) + ' / 5 (' + count + (count === 1 ? ' rating)' : ' ratings)') : 'No ratings yet'}
          </p>
        </div>
        {owner ? <p className="nx-hint mt-3">You cannot rate your own note</p> : null}
        {!owner ? (
          <div className="mt-4 border-t border-line pt-4">
            <fieldset className="flex flex-col gap-3" disabled={saving}>
              <legend className="nx-label">Your rating</legend>
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Rate this note">
                {[1,2,3,4,5].map(function(value) {
                  const checked = rating === value
                  const active = displayValue >= value
                  return (
                    <label key={value} className="cursor-pointer rounded-card focus-within:outline-none focus-within:ring-2 focus-within:ring-brand-500" onMouseEnter={function(){ setHover(value) }} onMouseLeave={function(){ setHover(0) }}>
                      <input type="radio" name="note-rating" value={value} checked={checked} disabled={saving} className="sr-only" aria-label={value + ' out of 5'} onChange={function(){ submit(value) }} />
                      <span className={active ? 'inline-flex h-9 w-9 items-center justify-center rounded-card bg-warning-soft text-warning ring-1 ring-warning/30 transition hover:bg-warning-soft focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2' : 'inline-flex h-9 w-9 items-center justify-center rounded-card bg-surface-subtle text-fg-muted ring-1 ring-line transition hover:bg-surface-raised hover:text-fg focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2'}>
                        <svg aria-hidden="true" className="h-6 w-6" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.2" viewBox="0 0 20 20">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.446a1 1 0 0 0-.363 1.118l1.287 3.957c.3.922-.755 1.688-1.538 1.118l-3.367-2.446a1 1 0 0 0-1.176 0l-3.367 2.446c-.783.57-1.838-.196-1.538-1.118l1.287-3.957a1 1 0 0 0-.363-1.118L2.039 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.31-3.958Z" />
                        </svg>
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
            {rating ? <button type="button" className={`${textButtonClass} mt-2`} onClick={remove} disabled={saving}>Remove my rating</button> : null}
            {saving ? <p className="nx-hint mt-2" aria-live="polite">Saving rating...</p> : null}
            {error ? <p className="nx-field-error mt-2" role="alert" aria-live="polite">{error}</p> : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}
