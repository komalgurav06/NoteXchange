import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createRequest, upvoteRequest } from '../../api/requests'
import { fetchSubjects } from '../../api/subjects'
import Alert from '../Alert'
import FieldError from '../FieldError'
import Modal from '../Modal'
import { messageForError } from '../../utils/errors'
import {
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../utils/styles'

function serverFieldErrors(error) {
  const result = {}

  for (const [field, messages] of Object.entries(error?.errors ?? {})) {
    if (Array.isArray(messages) && messages.length > 0) {
      result[field] = messages[0]
    }
  }

  return result
}

export default function CreateRequestDialog({
  open,
  onClose,
  departments,
  departmentsLoading,
  onCreated,
}) {
  const navigate = useNavigate()
  const [departmentId, setDepartmentId] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [topic, setTopic] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [created, setCreated] = useState(null)
  const [duplicate, setDuplicate] = useState(null)
  const [busy, setBusy] = useState(false)
  const [upvotingDuplicate, setUpvotingDuplicate] = useState(false)
  const [subjects, setSubjects] = useState([])
  const [subjectsLoading, setSubjectsLoading] = useState(false)
  const [subjectsError, setSubjectsError] = useState('')

  const selectedDepartment = departments.find(
    (department) => department.id === departmentId,
  )
  const semesters = selectedDepartment?.semesters ?? []
  const noSubjects =
    Boolean(departmentId && semesterId) &&
    !subjectsLoading &&
    !subjectsError &&
    subjects.length === 0

  useEffect(() => {
    if (!open) {
      return undefined
    }

    setDepartmentId('')
    setSemesterId('')
    setSubjectId('')
    setTopic('')
    setDescription('')
    setErrors({})
    setStatus(null)
    setCreated(null)
    setDuplicate(null)
    setSubjects([])
    setSubjectsError('')
  }, [open])

  useEffect(() => {
    if (!open || !departmentId || !semesterId) {
      setSubjects([])
      setSubjectsError('')
      setSubjectsLoading(false)
      return undefined
    }

    let active = true

    setSubjectsLoading(true)
    setSubjectsError('')

    fetchSubjects({ department_id: departmentId, semester_id: semesterId })
      .then((response) => {
        if (active) {
          setSubjects(response?.data ?? [])
        }
      })
      .catch((error) => {
        if (active) {
          setSubjects([])
          setSubjectsError(messageForError(error, 'Subjects could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setSubjectsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [open, departmentId, semesterId])

  function validate() {
    const nextErrors = {}
    const trimmedTopic = topic.trim()

    if (trimmedTopic.length < 3) {
      nextErrors.topic = 'Topic must be at least 3 characters.'
    }

    if (!subjectId) {
      nextErrors.subject_id = 'Choose a subject.'
    }

    if (description.length > 500) {
      nextErrors.description = 'Description must be 500 characters or fewer.'
    }

    setErrors(nextErrors)

    return Object.keys(nextErrors).length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (busy || !validate()) {
      return
    }

    setBusy(true)
    setStatus(null)
    setCreated(null)
    setDuplicate(null)

    const payload = {
      subject_id: subjectId,
      topic: topic.trim(),
    }

    if (description.trim()) {
      payload.description = description.trim()
    }

    try {
      const response = await createRequest(payload)
      const request = response?.data

      setCreated(request)
      setStatus({ variant: 'success', text: 'Request created.' })
      setErrors({})
      setTopic('')
      setDescription('')
      setSubjectId('')
      onCreated?.(request)
    } catch (error) {
      if (error?.status === 409) {
        setDuplicate({
          id: error.data?.existing_id,
          topic: error.data?.topic || error.message,
        })
        setStatus({ variant: 'warning', text: 'A similar request already exists' })
      } else if (error?.status === 429) {
        setStatus({
          variant: 'error',
          text: "You have reached today's request limit, please try again tomorrow.",
        })
      } else if (error?.status === 422) {
        setErrors(serverFieldErrors(error))
        setStatus({
          variant: 'error',
          text: error.message || 'Please review the highlighted fields.',
        })
      } else {
        setStatus({
          variant: 'error',
          text: messageForError(error, 'Unable to create the request.'),
        })
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleUpvoteDuplicate() {
    if (!duplicate?.id || upvotingDuplicate) {
      return
    }

    setUpvotingDuplicate(true)

    try {
      await upvoteRequest(duplicate.id)
      onClose()
      navigate(`/requests/${duplicate.id}`)
    } catch (error) {
      setStatus({
        variant: 'error',
        text: messageForError(error, 'Unable to upvote the request.'),
      })
    } finally {
      setUpvotingDuplicate(false)
    }
  }

  return (
    <Modal
      labelledBy="create-request-title"
      onClose={() => {
        if (!busy) {
          onClose()
        }
      }}
      open={open}
    >
      <form onSubmit={handleSubmit}>
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2
            className="text-xl font-bold tracking-tight text-slate-950"
            id="create-request-title"
          >
            Request notes
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tell classmates what you are looking for. Fields marked with * are required.
          </p>
        </div>

        <div className="space-y-4 px-5 py-5 sm:px-6">
          <div aria-live="polite" className="space-y-3">
            {status && <Alert variant={status.variant}>{status.text}</Alert>}

            {created?.id && (
              <p className="text-sm font-medium text-slate-700">
                <Link
                  className="font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                  onClick={onClose}
                  to={`/requests/${created.id}`}
                >
                  View the new request
                </Link>
              </p>
            )}

            {duplicate?.id && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
                <p className="font-semibold">{duplicate.topic}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    className={secondaryButtonClass}
                    onClick={onClose}
                    to={`/requests/${duplicate.id}`}
                  >
                    Open request
                  </Link>
                  <button
                    className={primaryButtonClass}
                    disabled={upvotingDuplicate}
                    onClick={handleUpvoteDuplicate}
                    type="button"
                  >
                    {upvotingDuplicate ? 'Upvoting...' : 'Upvote it'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="request-department"
              >
                Department *
              </label>
              <select
                aria-invalid={Boolean(errors.department_id)}
                className={`mt-1.5 ${fieldClass(Boolean(errors.department_id))}`}
                data-autofocus=""
                disabled={departmentsLoading}
                id="request-department"
                onChange={(event) => {
                  setDepartmentId(event.target.value)
                  setSemesterId('')
                  setSubjectId('')
                  setErrors((current) => ({
                    ...current,
                    department_id: '',
                    semester_id: '',
                    subject_id: '',
                  }))
                }}
                value={departmentId}
              >
                <option value="">
                  {departmentsLoading ? 'Loading...' : 'Select department'}
                </option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name} ({department.code})
                  </option>
                ))}
              </select>
              <FieldError
                id="request-department-error"
                message={errors.department_id}
              />
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="request-semester"
              >
                Semester *
              </label>
              <select
                aria-invalid={Boolean(errors.semester_id)}
                className={`mt-1.5 ${fieldClass(Boolean(errors.semester_id))}`}
                disabled={!departmentId}
                id="request-semester"
                onChange={(event) => {
                  setSemesterId(event.target.value)
                  setSubjectId('')
                  setErrors((current) => ({
                    ...current,
                    semester_id: '',
                    subject_id: '',
                  }))
                }}
                value={semesterId}
              >
                <option value="">
                  {departmentId ? 'Select semester' : 'Select department first'}
                </option>
                {semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.label || `Semester ${semester.number}`}
                  </option>
                ))}
              </select>
              <FieldError id="request-semester-error" message={errors.semester_id} />
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="request-subject"
              >
                Subject *
              </label>
              <select
                aria-describedby={noSubjects ? 'request-subject-hint' : undefined}
                aria-invalid={Boolean(errors.subject_id)}
                className={`mt-1.5 ${fieldClass(Boolean(errors.subject_id))}`}
                disabled={!departmentId || !semesterId || subjectsLoading}
                id="request-subject"
                onChange={(event) => {
                  setSubjectId(event.target.value)
                  setErrors((current) => ({ ...current, subject_id: '' }))
                }}
                value={subjectId}
              >
                <option value="">
                  {subjectsLoading
                    ? 'Loading subjects...'
                    : departmentId && semesterId
                      ? 'Select subject'
                      : 'Select department and semester'}
                </option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>
              {noSubjects && (
                <p
                  className="mt-1.5 text-xs font-medium text-amber-700"
                  id="request-subject-hint"
                >
                  No subjects are available for this semester.
                </p>
              )}
              {subjectsError && (
                <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                  {subjectsError}
                </p>
              )}
              <FieldError id="request-subject-error" message={errors.subject_id} />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="request-topic"
              >
                Topic *
              </label>
              <span className="text-xs text-slate-500">{topic.length}/150</span>
            </div>
            <input
              aria-describedby={errors.topic ? 'request-topic-error' : undefined}
              aria-invalid={Boolean(errors.topic)}
              className={`mt-1.5 ${fieldClass(Boolean(errors.topic))}`}
              id="request-topic"
              maxLength={150}
              onChange={(event) => {
                setTopic(event.target.value)
                setErrors((current) => ({ ...current, topic: '' }))
              }}
              placeholder="e.g. End-sem notes for Data Structures"
              type="text"
              value={topic}
            />
            <FieldError id="request-topic-error" message={errors.topic} />
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="request-description"
              >
                Description (optional)
              </label>
              <span className="text-xs text-slate-500">{description.length}/500</span>
            </div>
            <textarea
              aria-describedby={errors.description ? 'request-description-error' : undefined}
              aria-invalid={Boolean(errors.description)}
              className={`mt-1.5 ${fieldClass(Boolean(errors.description))}`}
              id="request-description"
              maxLength={500}
              onChange={(event) => {
                setDescription(event.target.value)
                setErrors((current) => ({ ...current, description: '' }))
              }}
              placeholder="Add any chapters, topics or details that would help"
              rows={4}
              value={description}
            />
            <FieldError
              id="request-description-error"
              message={errors.description}
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6">
          <button
            className={secondaryButtonClass}
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button className={primaryButtonClass} disabled={busy} type="submit">
            {busy ? 'Submitting...' : 'Submit request'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
