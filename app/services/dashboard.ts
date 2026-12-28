import db from '@adonisjs/lucid/services/db'
import { readFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import type { DashboardLibrary, Metric } from '../../shared/dashboard.js'

const metrics = (values: [string, number | null][]): Metric[] =>
  values.map(([label, value]) => ({ label, value }))
type Inventory = Pick<DashboardLibrary, 'translations' | 'groups'>
let bundled: Promise<Inventory> | undefined
async function bundledLibrary(): Promise<Inventory> {
  try {
    return JSON.parse(await readFile(app.publicPath('assets/inventory.json'), 'utf8'))
  } catch (error) {
    if (app.inProduction || (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const generator = await import('./inventory.js')
    return generator.bundledLibrary()
  }
}
export function inventory() {
  bundled ??= bundledLibrary().catch((error) => {
    bundled = undefined
    throw error
  })
  return bundled
}
export async function dashboardLibrary(): Promise<DashboardLibrary> {
  const library = await inventory()
  let namesAvailable = true
  let namesUpdatedAt: string | null = null
  let names: Metric[]
  try {
    const row = await db
      .connection('names')
      .from('bible_names')
      .select(
        db.raw(
          'count(*) as total, count(meaning_data) as meanings, count(hebrew_data) as hebrew, count(distinct name) as distinct_names, max(imported_at) as updated'
        )
      )
      .timeout(2500, { cancel: true })
      .first()
    namesUpdatedAt = row.updated ? new Date(row.updated).toISOString() : null
    names = metrics([
      ['Imported names', Number(row.total)],
      ['Distinct name spellings', Number(row.distinct_names)],
      ['Names with a Hebrew spelling', Number(row.hebrew)],
      ['Names with verified meaning records', Number(row.meanings)],
      ['Names without verified meanings', Number(row.total) - Number(row.meanings)],
    ])
  } catch {
    namesAvailable = false
    names = metrics([
      ['Imported names', null],
      ['Distinct name spellings', null],
      ['Names with a Hebrew spelling', null],
      ['Names with verified meaning records', null],
      ['Names without verified meanings', null],
    ])
  }
  return {
    ...library,
    groups: [
      ...library.groups,
      {
        title: 'Names library',
        description: namesAvailable
          ? 'Hebrew spellings are counted separately. Verified meaning records come from Behind the Name and may describe uncertain origins.'
          : 'Names database unavailable. Other metrics remain available; these counts are unknown, not zero.',
        metrics: names,
      },
    ],
    namesAvailable,
    namesUpdatedAt,
  }
}
