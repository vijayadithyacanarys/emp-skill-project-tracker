import { useId, useState } from 'react'
import { uploadEmployees } from '../../api/employeeApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { Button } from '../common/Button'
import { ErrorMessage } from '../common/ErrorMessage'
import { Modal } from '../common/Modal'

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

export function BulkEmployeeUploadModal({
  isOpen,
  onClose,
  onImported,
  roles,
  rolesError,
  onRetryRoles,
}) {
  const fileInputId = useId()
  const [file, setFile] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState(null)
  const [fileError, setFileError] = useState(null)
  const [result, setResult] = useState(null)

  const submitUpload = async () => {
    if (!file) {
      setFileError('Choose an .xlsx file to upload.')
      return
    }

    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setFileError('Only .xlsx files are supported.')
      return
    }

    setIsUploading(true)
    setError(null)
    setFileError(null)

    try {
      const summary = await uploadEmployees(file)
      setResult(summary)
      onImported()
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setIsUploading(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    submitUpload()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={isUploading ? () => {} : onClose}
      title="Bulk employee upload"
      maxWidth="42rem"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isUploading}
          >
            {result ? 'Close' : 'Cancel'}
          </Button>
          {!result && (
            <Button
              type="submit"
              form={`${fileInputId}-form`}
              loading={isUploading}
              disabled={!file}
            >
              Upload file
            </Button>
          )}
        </>
      }
    >
      <div className="bulk-upload">
        <p>
          Upload an Excel workbook. The first worksheet is read. Columns are
          expected in this order:
        </p>
        <code className="bulk-upload__columns">
          name, email, role_ids, experience_years, status
        </code>
        <p>
          Use comma-separated numeric role IDs. Experience may be blank
          (defaults to zero); status may be blank (defaults to active).
        </p>

        {roles.length > 0 && (
          <div className="bulk-upload__roles">
            <strong>Available roles</strong>
            <ul>
              {roles.map((role) => (
                <li key={role.role_id}>
                  {role.role_id}: {role.role_name}
                </li>
              ))}
            </ul>
          </div>
        )}
        {rolesError && (
          <ErrorMessage message={rolesError} onRetry={onRetryRoles} />
        )}

        {!result && (
          <form
            id={`${fileInputId}-form`}
            className="bulk-upload__form"
            onSubmit={handleSubmit}
          >
            <label className="field-label" htmlFor={fileInputId}>
              Excel file (.xlsx)
            </label>
            <input
              id={fileInputId}
              className="field-input"
              type="file"
              accept=".xlsx"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null)
                setFileError(null)
                setError(null)
              }}
              disabled={isUploading}
              aria-invalid={Boolean(fileError)}
              aria-describedby={
                fileError ? `${fileInputId}-error` : undefined
              }
            />
            {fileError && (
              <p
                id={`${fileInputId}-error`}
                className="field-error"
                role="alert"
              >
                {fileError}
              </p>
            )}
          </form>
        )}

        {error && (
          <div className="bulk-upload__failure">
            <ErrorMessage message={error} onRetry={submitUpload} />
            <p>
              Failed imports are rolled back. The API does not provide
              per-row skipped counts or invitation status.
            </p>
          </div>
        )}

        {result && (
          <div className="bulk-upload__result" role="status">
            <h3>{result.message}</h3>
            <p>{result.total_inserted} employees imported.</p>
            <p>Skipped rows: not reported by the API.</p>
            <p>Invitation status: not provided by the API.</p>
          </div>
        )}
      </div>
    </Modal>
  )
}
