import { readFileSync } from 'node:fs'
import type {
  ApiTranslationBookChapter,
  ApiCommentaryBookChapter,
  ApiDatasetBookChapter,
  ApiAvailableTranslations,
} from 'free-use-bible-api'

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../fixtures/helloao/${name}.json`, import.meta.url), 'utf8'))
export const translationFixture = fixture('chapter') as ApiTranslationBookChapter
export const commentaryFixture = fixture('commentary') as ApiCommentaryBookChapter
export const interlinearFixture = fixture('interlinear') as ApiDatasetBookChapter
export const hebrewInterlinearFixture = fixture('interlinear-hebrew') as ApiDatasetBookChapter
export const catalogFixture = fixture('translations') as ApiAvailableTranslations

/** Exercise the real SDK's URLs and decoding without relying on an external service in CI. */
export function helloaoResponse(url: string) {
  const path = new URL(url).pathname
  const data =
    path === '/api/available_translations.json'
      ? catalogFixture
      : path === '/api/available_commentaries.json'
        ? { commentaries: [commentaryFixture.commentary] }
        : path === '/api/BSB/JHN/3.json'
          ? translationFixture
          : path === '/api/c/tyndale/JHN/3.json'
            ? commentaryFixture
            : path === '/api/d/bsb-interlinear/JHN/3.json'
              ? interlinearFixture
              : path === '/api/d/bsb-interlinear/GEN/1.json'
                ? hebrewInterlinearFixture
                : null
  return data ? Response.json(data) : new Response(null, { status: 404 })
}
