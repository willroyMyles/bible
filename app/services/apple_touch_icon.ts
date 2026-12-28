import { readFileSync } from 'node:fs'

// iOS may fetch the icon outside Safari's session when pinning a local HTTPS site.
// Embed the PNG so Home Screen installation needs no separate request.
const png = readFileSync(new URL('../../public/apple-touch-icon.png', import.meta.url))
export const appleTouchIcon = `data:image/png;base64,${png.toString('base64')}`
