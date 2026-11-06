import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('bible_names', (table) => {
      table.increments('id')
      table.string('source_key', 64).notNullable().unique()
      table.text('name').notNullable().index()
      // Preserve all source fields, including nested references and future additions.
      table.jsonb('source_data').notNullable()
      table.text('source_url').notNullable()
      table.timestamp('imported_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable('bible_names')
  }
}
