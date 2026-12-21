import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'
import { mapPassage, mapProfile } from '#services/atlas_study'
import { readReference } from '#services/bible_reader'

test('map passage resolves verse ranges, names, empty maps and invalid input', ({ assert }) => {
  const selected = mapPassage('Luke 2:4–7', 'bsb')!
  assert.equal(selected.verses.length, 4)
  assert.sameMembers(selected.verses[0].places, ['bethlehem', 'nazareth', 'galilee', 'judea'])
  assert.equal(selected.href, '/bible?reference=Luke+2%3A4-7&translation=bsb#verse-4')
  assert.isEmpty(mapPassage('Luke 2:5', 'kjv')!.verses[0].places)
  assert.isAbove(mapPassage('Luke 2', 'kjv')!.verses.length, 7)
  assert.include(mapPassage('Psalms 137:1', 'kjv')!.verses[0].places, 'babylon')
  assert.isNull(mapPassage('Luke 2:4-88', 'kjv'))
  assert.isNull(mapPassage(['invalid'], 'kjv'))
  assert.notInclude(mapPassage('Luke 2:4', 'bad')!.href, 'bad')
})

test('place profiles join events and names without mixing the two Succoths', ({ assert }) => {
  const city = mapProfile('jerusalem')!
  assert.equal(city.entry, 'jerusalem')
  assert.equal(city.identification?.modernName, 'Jerusalem')
  assert.isTrue(city.people.some((p) => p.name === 'Jesus'))
  assert.isNotEmpty(city.events)
  assert.includeMembers(
    city.words.map((w) => w.id),
    ['G2414', 'H3389']
  )
  assert.notEqual(mapProfile('succoth_egypt')!.entry, 'succoth')
  assert.isNull(mapProfile('constructor'))
})

test('all guided stops have scripture and map coordinates', async ({ assert }) => {
  const read = async (name: string) =>
    JSON.parse(await readFile(app.publicPath('atlas-3d/data/' + name + '.json'), 'utf8'))
  const { locations, journeys } = await read('locations')
  const stops = await read('stops')
  const figures = await read('figure-journeys')
  const sites = [...locations, ...figures.locations]
  const ids = new Set(sites.map((p) => p.id))
  assert.equal(ids.size, sites.length)
  for (const site of sites) {
    assert.isTrue(Number.isFinite(site.lat) && Number.isFinite(site.lng), site.id)
  }
  assert.lengthOf(figures.journeys, 19)
  assert.equal(new Set(figures.journeys.map((j: { figure: string }) => j.figure)).size, 15)
  for (const journey of figures.journeys) {
    assert.isAtLeast(journey.stops.length, 2)
    for (const { place, ref } of journey.stops) {
      assert.isTrue(ids.has(place), journey.id + ' · ' + place)
      assert.isNotNull(readReference(ref), ref)
    }
  }
  assert.include(mapPassage('Ezra 8:31', 'kjv')!.verses[0].places, 'ahava')
  assert.isNotNull(mapProfile('ahava'))
  assert.lengthOf(journeys, 12)
  for (const journey of journeys) {
    assert.lengthOf(stops[journey.id], journey.ids.length)
    for (const [index, id] of journey.ids.entries()) {
      assert.isTrue(ids.has(id))
      assert.isNotNull(readReference(stops[journey.id][index]))
    }
  }
  const modern = await read('modern')
  assert.isAbove(modern.lines.length, 50)
  assert.isTrue(modern.cities.some(([name]: string[]) => name === 'Tel Aviv'))
})
