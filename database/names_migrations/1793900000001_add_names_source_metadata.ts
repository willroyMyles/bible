import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('bible_names', (table) => {
      table.jsonb('source_meta').notNullable().defaultTo('{}')
    })
  }

  async down() {
    this.schema.alterTable('bible_names', (table) => table.dropColumn('source_meta'))
  }
}
