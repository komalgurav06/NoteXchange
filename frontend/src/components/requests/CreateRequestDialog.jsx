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
        <div className="nx-modal__header">
          <div className="min-w-0">
            <h2 className="nx-modal__title" id="create-request-title">
              Request notes
            </h2>
            <p className="nx-modal__description">
              Tell classmates what you are looking for. Fields marked with * are required.
            </p>
          </div>
        </div>

        <div className="nx-modal__body space-y-5">
          <div aria-live="polite" className="nx-list">
            {status && <Alert variant={status.variant}>{status.text}</Alert>}

            {created?.id && (
              <p className="text-sm font-medium text-fg-secondary">
                <Link
                  className="nx-link-button"
                  onClick={onClose}
                  to={`/requests/${created.id}`}
                >
                  View the new request
                </Link>
              </p>
            )}

            {duplicate?.id && (
              <div className="nx-panel border-brand-200 bg-brand-50 p-4 text-sm text-fg-secondary">
                <p className="font-semibold text-fg">{duplicate.topic}</p>
                <div className="nx-toolbar mt-3">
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

          <div className="nx-form-grid">
            <div className="nx-field">
              <label className="nx-label" htmlFor="request-department">
                Department *
              </label>
              <select
                aria-invalid={Boolean(errors.department_id)}
                className={fieldClass(Boolean(errors.department_id))}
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

            <div className="nx-field">
              <label className="nx-label" htmlFor="request-semester">
                Semester *
              </label>
              <select
                aria-invalid={Boolean(errors.semester_id)}
                className={fieldClass(Boolean(errors.semester_id))}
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

            <div className="nx-field">
              <label className="nx-label" htmlFor="request-subject">
                Subject *
              </label>
              <select
                aria-describedby={noSubjects ? 'request-subject-hint' : undefined}
                aria-invalid={Boolean(errors.subject_id)}
                className={fieldClass(Boolean(errors.subject_id))}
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
                <p className="nx-hint text-warning" id="request-subject-hint">
                  No subjects are available for this semester.
                </p>
              )}
              {subjectsError && (
                <p className="nx-field-error" role="alert">
                  {subjectsError}
                </p>
              )}
              <FieldError id="request-subject-error" message={errors.subject_id} />
            </div>
          </div>

          <div className="nx-field">
            <div className="flex items-center justify-between gap-3">
              <label className="nx-label" htmlFor="request-topic">
                Topic *
              </label>
              <span className="nx-hint">{topic.length}/150</span>
            </div>
            <input
              aria-describedby={errors.topic ? 'request-topic-error' : undefined}
              aria-invalid={Boolean(errors.topic)}
              className={fieldClass(Boolean(errors.topic))}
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

          <div className="nx-field">
            <div className="flex items-center justify-between gap-3">
              <label className="nx-label" htmlFor="request-description">
                Description (optional)
              </label>
              <span className="nx-hint">{description.length}/500</span>
            </div>
            <textarea
              aria-describedby={errors.description ? 'request-description-error' : undefined}
              aria-invalid={Boolean(errors.description)}
              className={fieldClass(Boolean(errors.description))}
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

        <div className="nx-modal__footer">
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
