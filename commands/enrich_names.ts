import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import db from '@adonisjs/lucid/services/db'
import { nameEnrichment } from '#services/bible_names'

export default class EnrichNames extends BaseCommand {
  static commandName = 'names:meanings'
  static description = 'Add Hebrew forms and sourced meanings to saved Bible names'
  static options: CommandOptions = { startApp: true }

  async run() {
    let matched = 0
    let hebrew = 0
    let total = 0
    await db.connection('names').transaction(async (trx) => {
      const rows = await trx.from('bible_names').select('id', 'name', 'source_data').forUpdate()
      total = rows.length
      for (const row of rows) {
        const enrichment = nameEnrichment(row.name, row.source_data)
        if (enrichment.meaning_data) matched++
        if (enrichment.hebrew_data) hebrew++
        await trx.from('bible_names').where('id', row.id).update(enrichment)
      }
    })
    this.logger.success(
      `Updated ${total.toLocaleString()} names. ${hebrew.toLocaleString()} have Hebrew forms and ${matched.toLocaleString()} have Behind the Name entries.`
    )
  }
}
