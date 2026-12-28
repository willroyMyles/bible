import { workspaceKey, workspaceOwner } from '~/lib/workspace'
import { useState, useContext } from 'react'
import { ReaderSession } from '~/hooks/use_update_toast'
import { Link } from '@adonisjs/inertia/react'
import { downloadStudy, studyMarkdown } from '~/lib/study_export'
import { updateStudy, useStudy } from '~/hooks/use_study'
import { STUDY_PLAN_STORAGE, parsePlanProgress } from '../../shared/study_plans.js'
import {
  accountCopyLimit,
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
    plans: parsePlanProgress(localStorage.getItem(workspaceKey(STUDY_PLAN_STORAGE))),
    places: parsePlaces(JSON.parse(localStorage.getItem(workspaceKey(atlasKey)) ?? '{}')),
  }
}
function summary({ study, places, plans }: StudyBackup) {
  return [
    study.chains.filter((chain) => chain.links.length).length + ' link chains',
    study.notebook.length + ' notes',
    study.annotations.length + ' annotations',
    study.questions.length + ' questions',
    study.sermons.length + ' sermons',
    study.history.length + ' reading entries',
    study.readingItems.filter((item) => item.kind === 'bookmark').length + ' bookmarks',
    study.readingItems.filter((item) => item.kind === 'queue').length + ' queued passages',
    Object.keys(plans).length + ' plans',
    Object.keys(places).length + ' saved places',
  ].join(' · ')
}
async function restore(merged: StudyBackup, preferences: boolean) {
  const changes = [
    [STUDY_PLAN_STORAGE, JSON.stringify(merged.plans)],
    [atlasKey, JSON.stringify(merged.places)],
  ].map(([key, next]) => ({ key, next, before: localStorage.getItem(workspaceKey(key)) }))
  try {
    for (const { key, next } of changes) localStorage.setItem(workspaceKey(key), next)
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
      if (localStorage.getItem(workspaceKey(key)) !== next) continue
      if (before === null) localStorage.removeItem(workspaceKey(key))
      else localStorage.setItem(workspaceKey(key), before)
    }
    throw error
  }
  localStorage.removeItem(workspaceKey('bible-reader:last-passage'))
  window.dispatchEvent(new StorageEvent('storage', { key: workspaceKey(STUDY_PLAN_STORAGE) }))
}
type Preview = {
  size: number
  copy: StudyBackup | null
  revision: string | null
  userId: number
  local: string
}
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
  const { account } = useContext(ReaderSession)
  const [backup, setBackup] = useState<StudyBackup | null>(null)
  const [preferences, setPreferences] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [message, setMessage] = useState('')
  const [lastBackup, setLastBackup] = useState(() => {
    try {
      return localStorage.getItem(workspaceKey('bible-last-backup'))
    } catch {
      return null
    }
  })
  function backedUp(kind: string) {
    const value = kind + ' · ' + new Date().toLocaleString()
    setLastBackup(value)
    try {
      localStorage.setItem(workspaceKey('bible-last-backup'), value)
    } catch {}
  }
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
        {account?.email ?? 'Signed out'} ·{' '}
        {workspaceOwner()
          ? account
            ? 'Separate account workspace'
            : 'Guest workspace'
          : 'Shared browser workspace'}
      </p>
      <p>Last backup on this device · {lastBackup ?? 'No recorded export or sync'}</p>
      <p>
        JSON includes links, notes, annotations, questions and answers, sermons, history, reading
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
              backedUp('JSON export requested')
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
        Study workspace size before merging ·{' '}
        {(new Blob([JSON.stringify(data)]).size / 1048576).toFixed(2)} MiB. Account copies include
        plans and places and can be up to {accountCopyLimit / 1048576} MiB.
      </p>
      <p>
        Use Shared device mode in Account settings to separate work after sign-out. Sync merges all
        study data listed above with a copy stored on the server. It keeps this browser’s reading
        preferences. Deleted notes stay removed unless edited later. Cleared marks stay cleared
        until marked again. Other deleted items may return when merged.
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
                const copy = remote.copy ? parseBackup(remote.copy) : null
                const size = new Blob([
                  copy ? JSON.stringify(mergeBackup(JSON.parse(local), copy)) : local,
                ]).size
                setPreview({
                  size,
                  userId: account.id,
                  revision: remote.revision,
                  copy,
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
              <p>Combined size · {(preview.size / 1048576).toFixed(2)} MiB</p>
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
                    if (new Blob([payload]).size > accountCopyLimit)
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
                    backedUp('Account sync')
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
