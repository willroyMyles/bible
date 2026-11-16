import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { syncDevotionals } from '#services/devotionals'

export default class SyncDevotionals extends BaseCommand {
  static commandName = 'devotionals:sync'
  static description = 'Import Impactus devotional previews and searchable metadata'
  static options: CommandOptions = { startApp: true }

  @flags.boolean({ description: 'Import the full archive instead of the latest 30 posts' })
  declare archive: boolean

  async run() {
    try {
      const count = await syncDevotionals(this.archive ? 'archive' : 'latest')
      this.logger.success(`Saved ${count.toLocaleString()} devotional previews.`)
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Import failed.')
      this.exitCode = 1
    }
  }
}
