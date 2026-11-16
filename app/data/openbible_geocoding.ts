import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import type { OpenBiblePlace } from '../../shared/openbible_geocoding.js'
import type { AtlasSource } from '../../shared/study_atlas.js'

export const openBiblePlaces: OpenBiblePlace[] = JSON.parse(
  gunzipSync(
    await readFile(app.makePath('resources/bible/openbible-geocoding/places.json.gz'))
  ).toString('utf8')
)

export const openBibleGeocodingSource: AtlasSource = {
  id: 'openbible-geocoding',
  title: 'OpenBible.info Bible Geocoding Data',
  url: 'https://github.com/openbibleinfo/Bible-Geocoding-Data',
  attribution: 'OpenBible.info, CC BY 4.0. Source revision 7eb18a5ee62f.',
  usage:
    'Adapted place names, resolved coordinates, source confidence, and KJV verse links. Alternative identifications remain separate; region points do not define boundaries. License: /licenses/openbible-geocoding.txt.',
}
