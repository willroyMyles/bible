import vine from '@vinejs/vine'
const email = () => vine.string().trim().toLowerCase().email().maxLength(254)
const password = () => vine.string().confirmed()
export const signupValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(1).maxLength(100),
    email: email(),
    password: password(),
  })
)
export const loginValidator = vine.compile(vine.object({ email: email(), password: vine.string() }))
export const resetValidator = vine.compile(
  vine.object({
    email: email(),
    code: vine.string().trim().minLength(1).maxLength(100),
    password: password(),
  })
)
export const profileValidator = vine.compile(
  vine.object({
    name: vine.string().trim().minLength(1).maxLength(100),
    email: email(),
    current_password: vine.string(),
  })
)
export const passwordValidator = vine.compile(
  vine.object({ current_password: vine.string(), password: password() })
)
export const confirmValidator = vine.compile(vine.object({ current_password: vine.string() }))
