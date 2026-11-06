import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import { findNameMeaning } from '#services/name_meanings'

export default class EnrichNames extends BaseCommand {
  static commandName = 'names:meanings'
  static description = 'Apply reviewed Behind the Name meanings to the saved Bible names'
  static options: CommandOptions = { startApp: true }

  async run() {
    let matched = 0
    let total = 0
    await db.connection('names').transaction(async (trx) => {
      const rows = await trx.from('bible_names').select('id', 'name', 'source_data').forUpdate()
      total = rows.length
      for (const row of rows) {
        const meaning = findNameMeaning(row.name, row.source_data)
        if (meaning) matched++
        await trx
          .from('bible_names')
          .where('id', row.id)
          .update({ meaning_data: meaning ? JSON.stringify(meaning) : null })
      }
    })
    this.logger.success(
      `Added sourced meanings or explicit uncertainty notes to ${matched.toLocaleString()} of ${total.toLocaleString()} names. ${(
        total - matched
      ).toLocaleString()} have no verified personal-name match.`
    )
  }
}
