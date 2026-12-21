import { useState } from 'react'
import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { downloadStudy, studyMarkdown } from '~/lib/study_export'
import { updateStudy, useStudy } from '~/hooks/use_study'
import { STUDY_PLAN_STORAGE, parsePlanProgress } from '../../shared/study_plans.js'
import {
  parsePlaces,
  parseBackup,
  mergeBackup,
  type StudyBackup,
} from '../../shared/study_backup.js'
import { mergeStudyBackup, parseStudyBackup, type StudyData } from '../../shared/reader_study.js'

const atlasKey = 'bible.atlas.places.v1'
function capture(study: StudyData): StudyBackup {
  return {
    version: 2,
    study,
    plans: parsePlanProgress(localStorage.getItem(STUDY_PLAN_STORAGE)),
    places: parsePlaces(JSON.parse(localStorage.getItem(atlasKey) ?? '{}')),
  }
}
function summary({ study, places, plans }: StudyBackup) {
  return [
    study.notebook.length + ' pages',
    study.annotations.length + ' annotations',
    study.questions.length + ' questions',
    study.sermons.length + ' sermons',
    study.history.length + ' reading entries',
    Object.keys(plans).length + ' plans',
    Object.keys(places).length + ' saved places',
  ].join(' · ')
}
async function restore(merged: StudyBackup, preferences: boolean) {
  const changes = [
    [STUDY_PLAN_STORAGE, JSON.stringify(merged.plans)],
    [atlasKey, JSON.stringify(merged.places)],
  ].map(([key, next]) => ({ key, next, before: localStorage.getItem(key) }))
  try {
    for (const { key, next } of changes) localStorage.setItem(key, next)
    const saved = await updateStudy(
      (current) =>
        parseStudyBackup({
          ...mergeStudyBackup(current, merged.study),
          preferences: preferences ? merged.study.preferences : current.preferences,
        }),
      'import'
    )
    if (!saved) throw new Error('Could not save this backup. Check available browser storage.')
  } catch (error) {
    for (const { key, next, before } of changes) {
      if (localStorage.getItem(key) !== next) continue
      if (before === null) localStorage.removeItem(key)
      else localStorage.setItem(key, before)
    }
    throw error
  }
  localStorage.removeItem('bible-reader:last-passage')
  window.dispatchEvent(new StorageEvent('storage', { key: STUDY_PLAN_STORAGE }))
}
type Preview = { copy: StudyBackup | null; revision: string | null; userId: number; local: string }
async function accountRequest(method: string = 'GET', body?: object) {
  const token = document.cookie
    .split('; ')
    .find((c) => c.startsWith('XSRF-TOKEN='))
    ?.slice(11)
  const response = await fetch('/account/study-copy', {
    method,
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
    },
    body: JSON.stringify(body),
    redirect: 'error',
  })
  if (response.status === 409)
    throw new Error('The account or its saved copy changed. Preview again.')
  if (!response.ok)
    throw new Error('Unable to access the account copy. Check your sign-in or use a file backup.')
  return response.json()
}

export default function BackupPanel() {
  const { data, saving } = useStudy()
  const { account } = usePage().props
  const [backup, setBackup] = useState<StudyBackup | null>(null)
  const [preferences, setPreferences] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<void>) {
    setMessage('')
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to save your study.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <fieldset className="study-backup study-fieldset" disabled={busy || saving}>
      <h2>Keep a copy of your study</h2>
      <p>
        JSON includes notebook pages, annotations, questions and answers, sermons, history, reading
        preferences, study plans and saved 3D Atlas places. Activity statistics stay in this
        browser. Use Markdown for a readable copy of your notes.
      </p>
      <div className="study-actions">
        <button
          onClick={() =>
            void run(async () => {
              const json = JSON.stringify(capture(data))
              if (new Blob([json]).size > 20 * 1024 * 1024)
                throw new Error('This backup exceeds the 20 MB restore limit.')
              downloadStudy(json, 'bible-study-backup.json', 'application/json')
            })
          }
        >
          Export JSON backup
        </button>
        <button
          onClick={() =>
            downloadStudy(studyMarkdown(data), 'bible-study-notes.md', 'text/markdown')
          }
        >
          Export Markdown
        </button>
      </div>
      <h3>Restore a backup</h3>
      <p>
        Newer edits win. Completed lessons and reading progress combine. Both versions of a changed
        place note are retained. You can also import older notebook files.
      </p>
      <label>
        Choose JSON backup
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            setBackup(null)
            setPreview(null)
            if (file)
              void run(async () => {
                if (file.size > 20 * 1024 * 1024)
                  throw new Error('Choose a backup smaller than 20 MB.')
                setBackup(parseBackup(JSON.parse(await file.text())))
              })
          }}
        />
      </label>
      {backup && (
        <div>
          <p>Ready to merge {summary(backup)}.</p>
          <label className="study-check">
            <input
              type="checkbox"
              checked={preferences}
              onChange={(e) => setPreferences(e.target.checked)}
            />
            Also restore reading preferences
          </label>
          <button
            className="study-primary"
            onClick={() =>
              void run(async () => {
                await restore(mergeBackup(capture(data), backup, preferences), preferences)
                setMessage('Backup merged successfully.')
                setBackup(null)
              })
            }
          >
            Merge backup
          </button>
          <button onClick={() => setBackup(null)}>Cancel import</button>
        </div>
      )}
      <h3>Manual account sync</h3>
      <p>
        Study data stays in this browser after sign-out. Only sync on a personal device. Sync merges
        all study data listed above with a copy stored on the server. It keeps this browser’s
        reading preferences and can bring back deleted items.
      </p>
      {account ? (
        <>
          <button
            onClick={() =>
              void run(async () => {
                setPreview(null)
                setBackup(null)
                const local = JSON.stringify(capture(data))
                const remote = await accountRequest()
                if (remote.userId !== account.id)
                  throw new Error('Your sign-in changed. Refresh before continuing.')
                setPreview({
                  userId: account.id,
                  revision: remote.revision,
                  copy: remote.copy ? parseBackup(remote.copy) : null,
                  local,
                })
              })
            }
          >
            Preview sync
          </button>
          {preview && preview.userId === account.id && (
            <div>
              <p>
                <strong>This browser</strong> · {summary(JSON.parse(preview.local))}
              </p>
              <p>
                <strong>{account.email}</strong> ·{' '}
                {preview.copy ? summary(preview.copy) : 'No saved copy'}
              </p>
              <button
                className="study-primary"
                onClick={() =>
                  void run(async () => {
                    const local = capture(data)
                    if (JSON.stringify(local) !== preview.local)
                      throw new Error('Local changes detected. Preview again.')
                    const merged = preview.copy ? mergeBackup(local, preview.copy) : local
                    const payload = JSON.stringify(merged)
                    const request = { userId: account.id, revision: preview.revision, payload }
                    if (
                      new Blob([payload]).size > 768 * 1024 ||
                      new Blob([JSON.stringify(request)]).size > 1000000
                    )
                      throw new Error('This study is too large for account sync. Use a JSON file.')
                    await accountRequest('POST', request)
                    setPreview(null)
                    try {
                      if (preview.copy) await restore(mergeBackup(capture(data), merged), false)
                    } catch {
                      throw new Error(
                        'Account copy saved. Local restore failed. Free up browser storage and sync again.'
                      )
                    }
                    setMessage('Study synced with ' + account.email + '.')
                  })
                }
              >
                Merge and sync
              </button>
              {preview.copy && (
                <button
                  onClick={() => {
                    if (
                      window.confirm(
                        'Remove the server copy for ' +
                          account.email +
                          '? Local notes will stay on this device.'
                      )
                    )
                      void run(async () => {
                        await accountRequest('DELETE', {
                          userId: account.id,
                          revision: preview.revision,
                        })
                        setPreview(null)
                        setMessage('Account copy removed.')
                      })
                  }}
                >
                  Remove account copy
                </button>
              )}
              <button onClick={() => setPreview(null)}>Cancel</button>
            </div>
          )}
        </>
      ) : (
        <Link className="il" href="/login?next=%2Fstudy-notes%3Ftab%3Dbackup">
          Sign in to sync
        </Link>
      )}
      <p role="status">{busy ? 'Working…' : message}</p>
    </fieldset>
  )
}
