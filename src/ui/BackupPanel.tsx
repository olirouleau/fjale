import { useState } from 'react'
import { parseBackup, type ImportMode, type UserBackup } from '../domain/backup'
import type { UserRepository } from '../data/repository'

export function BackupPanel({ repository, onImport }: { repository: UserRepository; onImport: () => void }) {
  const [backup, setBackup] = useState<UserBackup>()
  const [filename, setFilename] = useState('')
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function download() {
    setPending(true)
    setError('')
    setMessage('')
    try {
      const data = await repository.exportData()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `fjale-backup-${data.exportedAt.slice(0, 10)}.json`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Backup downloaded.')
    } catch { setError('Could not create the backup.') } finally { setPending(false) }
  }

  async function selectFile(file: File | undefined) {
    setBackup(undefined)
    setConfirmReplace(false)
    setError('')
    setMessage('')
    if (!file) return
    setPending(true)
    try {
      setBackup(parseBackup(JSON.parse(await file.text()) as unknown))
      setFilename(file.name)
    } catch { setError('This file is not a valid, supported Fjalë backup. Nothing was imported.') }
    finally { setPending(false) }
  }

  async function restore(mode: ImportMode) {
    if (!backup || (mode === 'replace' && !confirmReplace)) return
    setPending(true)
    setError('')
    try {
      const added = await repository.importData(backup, mode)
      setBackup(undefined)
      setConfirmReplace(false)
      setMessage(mode === 'replace' ? 'Local data replaced with the backup.' :
        `${added} new records imported. Existing records were kept.`)
      onImport()
    } catch { setError('Could not import the backup. Try again.') } finally { setPending(false) }
  }

  return <section className="panel quiz backup-panel" aria-labelledby="backup-title">
    <h2 id="backup-title">Data backup</h2>
    <p>Download or restore your lesson progress, saved vocabulary, favorites, and review history.</p>
    <div className="lesson-actions">
      <button className="option" disabled={pending} onClick={() => void download()}>Download backup</button>
      <label className="backup-file">Choose backup file
        <input type="file" accept=".json,application/json" disabled={pending} onChange={(event) => {
          void selectFile(event.target.files?.[0])
          event.target.value = ''
        }} />
      </label>
    </div>
    {backup && <div className="backup-preview">
      <h3>{filename}</h3>
      <p>{backup.progress.length} completed lessons · {backup.flashcards.length} words · {backup.attempts.length} attempts · {backup.reviews.length} reviews</p>
      <button className="primary" disabled={pending} onClick={() => void restore('merge')}>Merge backup</button>
      <p>Merging adds missing records and keeps existing records with the same ID.</p>
      <label className="backup-confirm">
        <input type="checkbox" checked={confirmReplace} disabled={pending}
          onChange={(event) => setConfirmReplace(event.target.checked)} />
        Replace all current lesson and review data with this backup
      </label>
      <div className="lesson-actions">
        <button className="option" disabled={!confirmReplace || pending} onClick={() => void restore('replace')}>
          Confirm replacement
        </button>
        <button className="back" disabled={pending} onClick={() => { setBackup(undefined); setConfirmReplace(false); setError('') }}>Cancel import</button>
      </div>
    </div>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
