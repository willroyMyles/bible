import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { Bundler } from '@adonisjs/assembler'

function nextVersion(version: string) {
  const match = /^(\d+\.\d+)\.(\d+)$/.exec(version)
  if (!match) throw new Error(`Expected a major.minor.patch version, got ${version}`)
  return `${match[1]}.${Number(match[2]) + 1}`
}

// Vite needs the version before compilation, but only a completed build should advance it.
export function prepareVersion({ cwd }: Bundler) {
  const pkg = JSON.parse(readFileSync(new URL('package.json', cwd), 'utf8'))
  process.env.BIBLE_BUILD_VERSION = nextVersion(pkg.version)
}

export function saveVersion({ cwd, ui }: Bundler) {
  const source = new URL('package.json', cwd)
  const pkg = JSON.parse(readFileSync(source, 'utf8'))
  const version = process.env.BIBLE_BUILD_VERSION
  if (nextVersion(pkg.version) !== version) {
    throw new Error('Package version changed during the build. Please rebuild.')
  }

  pkg.version = version
  const json = JSON.stringify(pkg, null, 2) + '\n'
  writeFileSync(new URL('build/package.json', cwd), json)
  const temporary = new URL(`package.json.${process.pid}.tmp`, cwd)
  writeFileSync(temporary, json)
  renameSync(temporary, source)
  ui.logger.success(`Bible v${version}`)
}
