import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('devotional_settings', (table) => {
      table.string('source').primary()
      table.integer('page_size').notNullable().defaultTo(24)
      table.integer('preview_length').notNullable().defaultTo(240)
      table.boolean('show_images').notNullable().defaultTo(true)
      table.integer('source_total').nullable()
      table.string('last_synced_at').nullable()
      table.string('archive_synced_at').nullable()
      table.text('last_error').nullable()
      table.string('lock_token').nullable()
      table.bigInteger('lock_until').notNullable().defaultTo(0)
    })
    this.schema.createTable('devotionals', (table) => {
      table.increments('id')
      table.string('source').notNullable()
      table.integer('source_id').notNullable()
      table.unique(['source', 'source_id'])
      table.text('title').notNullable()
      table.string('slug').notNullable()
      table.text('excerpt').notNullable()
      table.string('published_date').notNullable().index()
      table.string('published_at').notNullable()
      table.string('modified_at').notNullable()
      table.integer('author_id').nullable().index()
      table.text('author').nullable()
      table.text('author_url').nullable()
      table.text('source_url').notNullable()
      table.text('api_url').notNullable()
      table.text('image_url').nullable()
      table.text('image_alt').notNullable()
      table.text('scripture').notNullable()
      table.text('theme').nullable()
      table.text('terms').notNullable()
      table.text('source_metadata').notNullable()
      table.text('search_text').notNullable()
      table.string('imported_at').notNullable()
    })
    this.schema.createTable('devotional_terms', (table) => {
      table
        .integer('devotional_id')
        .notNullable()
        .references('id')
        .inTable('devotionals')
        .onDelete('CASCADE')
      table.string('kind').notNullable()
      table.integer('term_id').notNullable()
      table.string('name').notNullable()
      table.primary(['devotional_id', 'kind', 'term_id'])
      table.index(['kind', 'term_id', 'devotional_id'])
    })
    this.defer(async (db) => {
      await db.table('devotional_settings').insert({ source: 'impactus' })
    })
  }

  async down() {
    this.schema.dropTable('devotional_terms')
    this.schema.dropTable('devotionals')
    this.schema.dropTable('devotional_settings')
  }
}
