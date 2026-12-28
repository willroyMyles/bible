/*
|--------------------------------------------------------------------------
| HTTP server entrypoint
|--------------------------------------------------------------------------
|
| The "server.ts" file is the entrypoint for starting the AdonisJS HTTP
| server. Either you can run this file directly or use the "serve"
| command to run this file and monitor file changes
|
*/

await import('reflect-metadata')
const { Ignitor, prettyPrintError } = await import('@adonisjs/core/ignitor')

/**
 * URL to the application root. AdonisJS need it to resolve
 * paths to file and directories for scaffolding commands
 */
const APP_ROOT = new URL('../', import.meta.url)

/**
 * The importer is used to import files in context of the
 * application.
 */
const IMPORTER = (filePath: string) => {
  if (filePath.startsWith('./') || filePath.startsWith('../')) {
    return import(new URL(filePath, APP_ROOT).href)
  }
  return import(filePath)
}

new Ignitor(APP_ROOT, { importer: IMPORTER })
  .tap((app) => {
    app.booting(async () => {
      await import('#start/env')
    })
    app.ready(async () => {
      const { VITE_LAN_HTTPS_URL, LAN_TLS_DIR } = process.env
      if (!app.inDev || !VITE_LAN_HTTPS_URL || !LAN_TLS_DIR) return

      // Keep HTTP for local development and serve the same app over HTTPS on Wi-Fi.
      const { readFile } = await import('node:fs/promises')
      const { createServer } = await import('node:https')
      const server = await app.container.make('server')
      const { hostname, port } = new URL(VITE_LAN_HTTPS_URL)
      const https = createServer(
        {
          key: await readFile(`${LAN_TLS_DIR}/server.key`),
          cert: await readFile(`${LAN_TLS_DIR}/server.pem`),
        },
        server.handle.bind(server)
      )
      https.on('error', (error) => console.error('LAN HTTPS unavailable', error))
      https.listen(Number(port) || 443, hostname)
      app.terminating(() => {
        https.close()
        https.closeAllConnections()
      })
    })
    app.listen('SIGTERM', () => app.terminate())
    app.listenIf(app.managedByPm2, 'SIGINT', () => app.terminate())
  })
  .httpServer()
  .start()
  .catch((error) => {
    process.exitCode = 1
    prettyPrintError(error)
  })
