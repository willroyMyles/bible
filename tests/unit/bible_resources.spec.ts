import { test } from '@japa/runner'
import { FreeUseBibleApi } from 'free-use-bible-api'
import { BibleResources } from '#services/bible_resources'
import { helloaoResponse, translationFixture } from '../helpers/helloao.js'
import { bookCatalog } from '../../shared/bible_catalog.js'

test.group('Free Use Bible API integration', (group) => {
  group.each.setup(() => {
    const original = globalThis.fetch
    globalThis.fetch = async (input) => helloaoResponse(String(input))
    return () => {
      globalThis.fetch = original
    }
  })

  test('real SDK maps text, verse gaps, headings, footnotes and chapter audio', async ({
    assert,
  }) => {
    const service = new BibleResources()
    const data = await service.chapter('translation', 'BSB', 'john', '3')
    assert.equal(data.source.name, 'Berean Standard Bible')
    assert.equal(data.reference, 'John 3')
    assert.deepEqual(
      data.verses.map((v) => v.number),
      [1, 3, 16]
    )
    assert.equal(data.verses[0].heading, 'Jesus and Nicodemus')
    assert.include(data.verses[2].text, 'For God so loved the world')
    assert.include(data.verses[1].footnotes[0], 'born from above')
    assert.lengthOf(data.audio, 3)
    assert.equal(data.audio[0].url, 'https://audio.bible.helloao.org/api/BSB/JHN/3/audio/david.mp3')
    assert.equal(data.source.licenseUrl, 'https://berean.bible/')
  })

  test('commentary attribution and original-language grammar reach the reader', async ({
    assert,
  }) => {
    const service = new BibleResources()
    const commentary = await service.chapter('commentary', 'tyndale', 'john', '3')
    assert.include(commentary.source.licenseUrl!, '/by-sa/4.0/')
    assert.include(commentary.source.licenseNotes!, 'format to JSON')
    assert.include(commentary.verses[0].text, 'Nicodemus')
    const words = await service.chapter('interlinear', 'bsb-interlinear', 'john', '3')
    assert.equal(words.verses[0].words![0].text, 'Ἦν')
    assert.equal(words.verses[0].words![0].strongs, 'G1510')
    assert.include(words.verses[0].words![0].parsing!, 'Imperfect')
    assert.equal(words.verses[0].words![0].pos, 1)
    assert.equal(words.verses[0].words![0].bsbPos, 2)
    assert.equal(words.verses[0].words![0].parsingCode, 'V-IIA-3S')
    assert.include(words.verses[0].words![0].parsingFull!, 'Imperfect')
  })

  test('all 66 app book IDs map to unique USFM paths, including numbered books', async ({
    assert,
  }) => {
    const paths: string[] = []
    globalThis.fetch = async (input) => {
      paths.push(new URL(String(input)).pathname)
      return Response.json(translationFixture)
    }
    const service = new BibleResources()
    const api = new FreeUseBibleApi({ useCache: false })
    // Only the catalog is stubbed; chapter requests still pass through the SDK.
    api.getAvailableTranslations = async () => ({ translations: [translationFixture.translation] })
    const mapped = new BibleResources(api)
    for (const book of bookCatalog) await mapped.chapter('translation', 'BSB', book.id, '1')
    assert.equal(new Set(paths).size, 66)
    assert.include(paths, '/api/BSB/PSA/1.json')
    assert.include(paths, '/api/BSB/SNG/1.json')
    assert.include(paths, '/api/BSB/1JN/1.json')
    assert.equal(paths.at(-1), '/api/BSB/REV/1.json')
    await assert.rejects(() => service.chapter('translation', 'BSB', 'john', '22'))
  })

  test('invalid input is rejected before network access', async ({ assert }) => {
    let requests = 0
    globalThis.fetch = async () => {
      requests++
      throw new Error('Unexpected network')
    }
    const service = new BibleResources()
    for (const args of [
      ['translation', '../BSB', 'john', '3'],
      ['translation', 'BSB', 'john', '0'],
      ['translation', 'BSB', 'unknown', '1'],
      ['translation', 'BSB', 'john', '22'],
      ['translation', 'BSB', 'john', ['3']],
      [['translation'], 'BSB', 'john', '3'],
      ['interlinear', 'other', 'john', '3'],
    ])
      await assert.rejects(() => service.chapter(...(args as [unknown, unknown, unknown, unknown])))
    await assert.rejects(() => service.catalog('invalid'))
    assert.equal(requests, 0)
  })

  test('in-flight downloads and successful responses are cached; failures can retry', async ({
    assert,
  }) => {
    let calls = 0
    let fail = true
    globalThis.fetch = async (input) => {
      calls++
      if (String(input).includes('/JHN/') && fail) return new Response(null, { status: 503 })
      return helloaoResponse(String(input))
    }
    const service = new BibleResources()
    const load = () => service.chapter('translation', 'BSB', 'john', '3')
    const failures = await Promise.allSettled([load(), load()])
    assert.isTrue(failures.every((result) => result.status === 'rejected'))
    assert.equal(calls, 2)
    fail = false
    await Promise.all([load(), load()])
    await load()
    assert.equal(calls, 3)
  })

  test('missing chapters and timeouts produce recoverable errors', async ({ assert }) => {
    const service = new BibleResources()
    try {
      await service.chapter('translation', 'BSB', 'genesis', '1')
      assert.fail('Expected 404')
    } catch (error) {
      assert.propertyVal(error, 'status', 404)
    }
    globalThis.fetch = async (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true }
        )
      })
    const timed = new BibleResources(new FreeUseBibleApi({ useCache: false }), 10)
    try {
      await timed.catalog('translation')
      assert.fail('Expected timeout')
    } catch (error) {
      assert.propertyVal(error, 'status', 503)
      assert.include((error as Error).message, 'bundled Bible')
    }
  })

  test('unsafe external URLs are excluded while attribution is retained', async ({ assert }) => {
    const unsafe = structuredClone(translationFixture)
    unsafe.translation.website = 'javascript:alert(1)'
    unsafe.translation.licenseUrl = 'data:text/html,unsafe'
    unsafe.translation.licenseNotice = 'Required attribution'
    unsafe.thisChapterAudioLinks.bad = 'javascript:alert(1)'
    globalThis.fetch = async (input) =>
      String(input).includes('/JHN/') ? Response.json(unsafe) : helloaoResponse(String(input))
    const service = new BibleResources()
    const data = await service.chapter('translation', 'BSB', 'john', '3')
    assert.isNull(data.source.website)
    assert.isNull(data.source.licenseUrl)
    assert.equal(data.source.licenseNotice, 'Required attribution')
    assert.lengthOf(data.audio, 3)
  })
})
