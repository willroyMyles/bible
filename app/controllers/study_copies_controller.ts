import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { randomUUID } from 'node:crypto'
import { accountCopyLimit, parseBackup } from '../../shared/study_backup.js'

export default class StudyCopiesController {
  async show({ account, response }: HttpContext) {
    const row = await db.from('study_copies').where('user_id', account!.userId).first()
    return response.ok({
      userId: account!.userId,
      revision: row?.revision ?? null,
      copy: row ? JSON.parse(row.payload) : null,
    })
  }

  async update({ account, request, response }: HttpContext) {
    const userId = account!.userId
    const previous = request.input('revision')
    if (request.input('userId') !== userId || (previous !== null && typeof previous !== 'string'))
      return response.conflict({ message: 'Check the account and preview again.' })
    const existing = db.from('study_copies').where('user_id', userId)
    if (request.method() === 'DELETE') {
      if (!previous || !(await existing.where('revision', previous).delete()))
        return response.conflict({ message: 'Preview again.' })
      return response.ok({ removed: true })
    }
    const input = request.input('payload')
    if (typeof input !== 'string' || Buffer.byteLength(input) > accountCopyLimit)
      return response.badRequest({ message: 'Use a file for larger backups.' })
    let payload: string
    try {
      payload = JSON.stringify(parseBackup(JSON.parse(input)))
    } catch {
      return response.badRequest({ message: 'Invalid study data.' })
    }
    if (Buffer.byteLength(payload) > accountCopyLimit)
      return response.badRequest({ message: 'Use a file for larger backups.' })
    const revision = randomUUID()
    // SQLite's last insert ID can refer to a previous insert when a conflict is ignored.
    // RETURNING acknowledges only the row written by this request.
    const rows = previous
      ? await db.rawQuery(
          'UPDATE study_copies SET revision = ?, payload = ? WHERE user_id = ? AND revision = ? RETURNING revision',
          [revision, payload, userId, previous]
        )
      : await db.rawQuery(
          'INSERT INTO study_copies (user_id, revision, payload) VALUES (?, ?, ?) ON CONFLICT(user_id) DO NOTHING RETURNING revision',
          [userId, revision, payload]
        )
    if (!rows.length)
      return response.conflict({ message: 'The account copy changed. Preview again.' })
    return response.ok({ revision })
  }
}
