import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import type {
  AtlasEntity,
  AtlasEvent,
  AtlasRelationship,
  AtlasSource,
} from '../../shared/study_atlas.js'

// Loaded once on the server. Only the selected results are sent to the browser.
export const theographic: {
  entities: AtlasEntity[]
  relationships: AtlasRelationship[]
  events: AtlasEvent[]
} = JSON.parse(
  gunzipSync(await readFile(app.makePath('resources/bible/theographic/atlas.json.gz'))).toString(
    'utf8'
  )
)
export const theographicSources: AtlasSource[] = [
  {
    id: 'theographic',
    title: 'Theographic Bible Metadata',
    url: 'https://github.com/robertrouse/theographic-bible-metadata',
    attribution:
      'Robert Rouse / Viz.Bible and contributors. People and verse tagging draw on STEPBible TIPNR (CC BY 4.0), Marshall Genealogy, and Complete Bible Genealogy.',
    usage:
      'Adapted JSON export, revision 8100f4704f12. Theographic data and its adapted catalog are CC BY-SA 4.0; license at /licenses/theographic.txt. Source identities are retained. Imported relationships and dictionary interpretations have not been independently verified.',
  },
  {
    id: 'easton',
    title: 'Easton’s Bible Dictionary (1897)',
    url: 'https://www.ccel.org/ccel/easton/ebd2.html',
    attribution: 'M. G. Easton, via the Christian Classics Ethereal Library and Theographic.',
    usage:
      'Public-domain dictionary text. Source-linked articles are displayed as plain text; historical wording and interpretations are retained.',
  },
  {
    id: 'openbible',
    title: 'OpenBible.info Bible Geocoding',
    url: 'https://www.openbible.info/geo/',
    attribution:
      'OpenBible.info and Theographic contributors; Theographic also uses Recogito-linked gazetteers.',
    usage:
      'Source coordinates are approximate locators. Unlocated points and records with identified location disputes are not plotted. See Theographic’s bibliography and data-quality ledger for source limitations.',
  },
  {
    id: 'theographic-chronology',
    title: 'Theographic chronology & dates',
    url: 'https://github.com/robertrouse/theographic-bible-metadata/blob/8100f4704f1284e179e01011f3b062f7d7ec6788/docs/chronology-and-dates.md',
    attribution:
      'Floyd Nolen Jones, The Chronology of the Old Testament; Acts dates supplied to Theographic by Todd Atwood.',
    usage:
      'A source-specific chronology, not a historical consensus. Astronomical years are converted to BCE/CE (year 0 = 1 BCE). Known record-level issues are shown alongside events.',
  },
]
