import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.string('recovery_hash', 64).nullable()
    })
    this.schema.createTable('account_sessions', (table) => {
      table.increments('id')
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.string('token_hash', 64).notNullable().unique()
      table.string('device', 200).notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('last_used_at').notNullable()
      // Sessions have no automatic expiry; deleting the row revokes the token.
      table.index(['user_id'])
    })
    this.schema.createTable('account_attempts', (table) => {
      table.string('key', 64).primary()
      table.integer('count').notNullable()
      table.bigInteger('window_start').notNullable().index()
    })
  }

  async down() {
    this.schema.dropTable('account_attempts')
    this.schema.dropTable('account_sessions')
    this.schema.alterTable('users', (table) => table.dropColumn('recovery_hash'))
  }
}
