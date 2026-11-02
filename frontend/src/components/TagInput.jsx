import { useState } from 'react'
import { fieldClass } from '../utils/styles'

const MAX_TAGS = 10
const MAX_TAG_LENGTH = 30

export default function TagInput({ tags, onChange, error, disabled = false }) {
  const [value, setValue] = useState('')
  const [localError, setLocalError] = useState('')

  function addTag(rawValue) {
    const tag = rawValue.toLowerCase().replace(/\s+/g, ' ').trim()

    if (!tag) {
      return
    }

    if (tag.length > MAX_TAG_LENGTH) {
      setLocalError(`Each tag must be ${MAX_TAG_LENGTH} characters or fewer.`)
      return
    }

    if (tags.length >= MAX_TAGS) {
      setLocalError(`You can add up to ${MAX_TAGS} tags.`)
      return
    }

    if (tags.includes(tag)) {
      setLocalError('That tag has already been added.')
      return
    }

    onChange([...tags, tag])
    setValue('')
    setLocalError('')
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag(value)
      return
    }

    if (event.key === 'Backspace' && value === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  const message = error || localError

  return (
    <div>
      <label className="block text-sm font-semibold text-slate-800" htmlFor="tags">
        Tags
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          aria-describedby={message ? 'tags-error' : 'tags-hint'}
          aria-invalid={Boolean(message)}
          className={fieldClass(Boolean(message))}
          disabled={disabled}
          id="tags"
          maxLength={MAX_TAG_LENGTH}
          onChange={(event) => {
            setValue(event.target.value)
            setLocalError('')
          }}
          onKeyDown={handleKeyDown}
          placeholder="Type a tag and press Enter"
          type="text"
          value={value}
        />
        <button
          className="shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled || !value.trim()}
          onClick={() => addTag(value)}
          type="button"
        >
          Add
        </button>
      </div>

      {tags.length > 0 && (
        <ul aria-label="Selected tags" className="mt-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-100"
              key={tag}
            >
              {tag}
              <button
                aria-label={`Remove tag ${tag}`}
                className="rounded-full p-0.5 text-indigo-500 transition hover:bg-indigo-100 hover:text-indigo-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                disabled={disabled}
                onClick={() => onChange(tags.filter((item) => item !== tag))}
                type="button"
              >
                <svg
                  aria-hidden="true"
                  className="h-3 w-3"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      {message ? (
        <p className="mt-1.5 text-sm font-medium text-rose-600" id="tags-error" role="alert">
          {message}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500" id="tags-hint">
          Up to {MAX_TAGS} tags, {MAX_TAG_LENGTH} characters each. Press Enter or comma to
          add. {tags.length}/{MAX_TAGS} used.
        </p>
      )}
    </div>
  )
}
