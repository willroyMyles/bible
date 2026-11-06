import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('bible_names', (table) => {
      table.jsonb('meaning_data').nullable()
    })
  }

  async down() {
    this.schema.alterTable('bible_names', (table) => table.dropColumn('meaning_data'))
  }
}
