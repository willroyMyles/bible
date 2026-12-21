import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('study_copies', (table) => {
      table.integer('user_id').unsigned().primary().references('users.id').onDelete('CASCADE')
      table.string('revision', 36).notNullable()
      table.text('payload').notNullable()
    })
  }
  async down() {
    this.schema.dropTable('study_copies')
  }
}
