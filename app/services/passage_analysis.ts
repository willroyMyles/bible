import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { readChapter } from '#services/bible_reader'
import { passageEntries } from '#services/study_atlas'
import { passageAnalysis, type Commentary } from '../../shared/analyze_passage.js'

const commentary: Commentary = JSON.parse(
  gunzipSync(await readFile(app.makePath('resources/bible/analysis/commentary.json.gz'))).toString(
    'utf8'
  )
)

export const readPassageAnalysis = passageAnalysis(readChapter, commentary, passageEntries)
