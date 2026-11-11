import type {
  AtlasEntity,
  AtlasSource,
  AtlasRelationship,
  AtlasEvent,
  AtlasJourney,
  AtlasKind,
} from '../../shared/study_atlas.js'

// Original editorial summaries of the cited KJV passages. IDs identify a person or place,
// never a spelling. No BibleAsk or Theographic records are automatically merged here.
export const atlasVersion = '2026-11-06.1'
export const atlasSources: AtlasSource[] = [
  {
    id: 'kjv',
    title: 'King James Version · bundled text',
    url: 'https://github.com/aruljohn/Bible-kjv',
    attribution: 'Arul John, Bible KJV dataset; individual passage citations below.',
    usage:
      'MIT; license retained in resources/bible/LICENSE. Articles are original editorial summaries, not imported dictionary prose.',
  },
  {
    id: 'getty',
    title: 'Getty Thesaurus of Geographic Names',
    url: 'https://www.getty.edu/research-conservation/tools-databases/vocabularies/tgn/',
    attribution:
      'Getty Research Institute, TGN records 7001388 (Bethlehem), 7001410 (Nazareth), and 7001371 (Jerusalem).',
    usage:
      'Geographic facts only, rounded for orientation; no source articles or map tiles reproduced. See the linked records on each place.',
  },
  {
    id: 'met',
    title: 'The Roman Empire (27 B.C.–393 A.D.)',
    url: 'https://www.metmuseum.org/essays/the-roman-empire-27-b-c-393-a-d',
    attribution: 'Christopher S. Lightfoot, The Metropolitan Museum of Art, 2000.',
    usage: 'Reign dates summarized as historical facts; no article text or images reproduced.',
  },
  {
    id: 'exile',
    title: 'Nebuchadnezzar',
    url: 'https://www.americanbible.org/engage/bible-resources/articles/nebuchadnezzar/',
    attribution: 'American Bible Society, Bible resources.',
    usage:
      'Historical dating reference; no source prose reproduced. This source uses 586 BCE for the destruction.',
  },
  {
    id: 'chronology',
    title: 'Nebuchadnezzar and Jerusalem',
    url: 'https://brill.com/previewpdf/book/9789047420729/Bej.9789004152946.i-1242_044.xml',
    attribution: 'Brill, historical chronology discussion.',
    usage: 'Cited for the alternative 587/586 BCE dating; no source text reproduced.',
  },
  {
    id: 'sinai',
    title: 'Mount Sinai · location discussion',
    url: 'https://www.biblegateway.com/resources/encyclopedia-of-the-bible/Mount-Sinai',
    attribution: 'Encyclopedia of the Bible, hosted by Bible Gateway.',
    usage: 'Cited for uncertainty in location; no encyclopedia prose reproduced.',
  },
]
function entry(
  id: string,
  name: string,
  qualifier: string,
  kind: AtlasKind,
  summary: string,
  references: string[],
  article: string[] = [],
  extra: Partial<AtlasEntity> = {}
): AtlasEntity {
  return {
    id,
    name,
    qualifier,
    kind,
    summary,
    article,
    references,
    sources: ['kjv'],
    aliases: [],
    ...extra,
  }
}
const tgn = (id: string) =>
  `https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=&place=&subjectid=${id}`
export const atlasEntities: AtlasEntity[] = [
  entry(
    'abraham',
    'Abraham',
    'Patriarch; husband of Sarah',
    'person',
    'Called from his country to a land God would show him; Genesis follows his family and the promises made to him.',
    ['Genesis 12:1-9', 'Genesis 17:1-8', 'Genesis 21:1-5'],
    [
      'Genesis presents the promise of land and descendants alongside journeys, household conflict, and covenant. Read the individual episodes in their narrative setting.',
    ],
    { aliases: [{ name: 'Abram', reference: 'Genesis 17:5' }] }
  ),
  entry(
    'sarah',
    'Sarah',
    'Wife of Abraham; mother of Isaac',
    'person',
    'Sarah gives birth to Isaac in the Genesis account after a long period without children.',
    ['Genesis 17:15-19', 'Genesis 21:1-7'],
    [],
    { aliases: [{ name: 'Sarai', reference: 'Genesis 17:15' }] }
  ),
  entry(
    'isaac',
    'Isaac',
    'Son of Abraham and Sarah',
    'person',
    'Isaac is the child of Abraham and Sarah and the father of Esau and Jacob.',
    ['Genesis 21:1-5', 'Genesis 25:19-26']
  ),
  entry(
    'rebekah',
    'Rebekah',
    'Wife of Isaac',
    'person',
    'Genesis tells of Rebekah joining Isaac’s household and later bearing Esau and Jacob.',
    ['Genesis 24:58-67', 'Genesis 25:20-26']
  ),
  entry(
    'jacob',
    'Jacob',
    'Son of Isaac; also called Israel',
    'person',
    'Jacob is the son of Isaac and Rebekah. His sons become the ancestors of the tribes of Israel.',
    ['Genesis 25:24-26', 'Genesis 32:24-30', 'Genesis 35:22-26'],
    [],
    { aliases: [{ name: 'Israel', reference: 'Genesis 32:28' }] }
  ),
  entry(
    'joseph-patriarch',
    'Joseph',
    'Son of Jacob and Rachel',
    'person',
    'Sold by his brothers, Joseph later administers food supplies in Egypt and receives his family during famine.',
    ['Genesis 30:22-24', 'Genesis 37:23-28', 'Genesis 41:39-49', 'Genesis 45:1-11']
  ),
  entry(
    'joseph-mary',
    'Joseph',
    'Husband of Mary',
    'person',
    'Matthew describes Joseph taking Mary as his wife; Luke places him in the journey from Nazareth to Bethlehem.',
    ['Matthew 1:18-25', 'Luke 2:1-7'],
    [
      'This Joseph is distinct from Jacob’s son in Genesis. Matthew’s account attributes Jesus’ conception to the Holy Spirit; Joseph’s household role must not be rendered as a biological father claim.',
    ]
  ),
  entry(
    'mary-jesus',
    'Mary',
    'Mother of Jesus',
    'person',
    'Luke introduces Mary at Nazareth and follows her through the birth of Jesus and the visit to Jerusalem.',
    ['Luke 1:26-38', 'Luke 2:1-7', 'Luke 2:22-39']
  ),
  entry(
    'jesus',
    'Jesus',
    'Jesus of Nazareth',
    'person',
    'The Gospels narrate Jesus’ birth, ministry, death, and resurrection. Luke’s birth account connects Bethlehem, Nazareth, and Jerusalem.',
    ['Matthew 1:18-25', 'Luke 2:1-7', 'Luke 2:22-39', 'Luke 24:1-8']
  ),
  entry(
    'elizabeth',
    'Elizabeth',
    'Wife of Zacharias; relative of Mary',
    'person',
    'Luke describes Elizabeth as the wife of Zacharias and the mother of John the Baptist.',
    ['Luke 1:5-7', 'Luke 1:36', 'Luke 1:57-63']
  ),
  entry(
    'moses',
    'Moses',
    'Leader in the Exodus account',
    'person',
    'Moses leads Israel out of Egypt and conveys the covenant commands at Sinai.',
    ['Exodus 3:1-12', 'Exodus 12:21-28', 'Exodus 19:1-8']
  ),
  entry(
    'aaron',
    'Aaron',
    'Brother of Moses; priest',
    'person',
    'Aaron speaks with Moses before Pharaoh and is appointed to priestly service with his sons.',
    ['Exodus 4:14-16', 'Exodus 6:20', 'Exodus 28:1']
  ),
  entry(
    'nebuchadnezzar',
    'Nebuchadnezzar',
    'King of Babylon',
    'person',
    'The books of Kings and Daniel place this Babylonian ruler in the conquest of Judah and the exile.',
    ['2 Kings 24:10-17', '2 Kings 25:1-12', 'Daniel 1:1-7']
  ),
  entry(
    'augustus',
    'Augustus',
    'Roman emperor named in Luke',
    'person',
    'Luke names Caesar Augustus in the setting of the journey to Bethlehem.',
    ['Luke 2:1-7'],
    [
      'The Metropolitan Museum dates his reign to 27 BCE–14 CE. That reign supplies historical context; it does not fix the year of Jesus’ birth or resolve questions about Luke’s census.',
    ],
    { sources: ['kjv', 'met'], aliases: [{ name: 'Caesar Augustus', reference: 'Luke 2:1' }] }
  ),
  entry(
    'bethlehem-judah',
    'Bethlehem',
    'Town in Judah; Luke’s birth account',
    'place',
    'Bethlehem in Judah is associated with David and, in Matthew and Luke, the birth of Jesus.',
    ['1 Samuel 16:1-13', 'Matthew 2:1-6', 'Luke 2:4-7'],
    [],
    {
      sources: ['kjv', 'getty'],
      location: {
        modernName: 'Bayt Lahm / Bethlehem',
        confidence: 'approximate',
        note: 'Rounded town location, not a claim about an exact birth site. Distinct from Bethlehem in Zebulun.',
        coordinates: [31.72, 35.2],
        source: tgn('7001388'),
      },
    }
  ),
  entry(
    'bethlehem-zebulun',
    'Bethlehem',
    'Town in Zebulun',
    'place',
    'Joshua lists a Bethlehem among the towns allotted to Zebulun, distinct from Bethlehem in Judah.',
    ['Joshua 19:10-16'],
    [],
    {
      location: {
        modernName: 'Not assigned in this catalog',
        confidence: 'unlocated',
        note: 'No reviewed coordinates supplied for this entry; it is not plotted at the Judah location.',
      },
    }
  ),
  entry(
    'nazareth',
    'Nazareth',
    'Town in Galilee',
    'place',
    'Luke identifies Nazareth as the town of Mary and Joseph and the place to which the family returns.',
    ['Luke 1:26-27', 'Luke 2:4', 'Luke 2:39-40'],
    [],
    {
      sources: ['kjv', 'getty'],
      location: {
        modernName: 'Nazareth / an-Nasirah',
        confidence: 'approximate',
        note: 'Rounded settlement location; ancient settlement limits are not represented.',
        coordinates: [32.7, 35.3],
        source: tgn('7001410'),
      },
    }
  ),
  entry(
    'jerusalem',
    'Jerusalem',
    'City of the temple',
    'place',
    'Jerusalem is central to the narratives of Judah’s kings and temple and to the Gospel accounts.',
    ['2 Kings 25:8-12', 'Luke 2:22-38', 'Luke 24:33-49'],
    [],
    {
      sources: ['kjv', 'getty'],
      location: {
        modernName: 'Jerusalem / al-Quds',
        confidence: 'approximate',
        note: 'Rounded city location; not the boundary of either the ancient or modern city.',
        coordinates: [31.77, 35.23],
        source: tgn('7001371'),
      },
    }
  ),
  entry(
    'galilee',
    'Galilee',
    'Region in the Gospel narratives',
    'place',
    'Luke places Nazareth in Galilee. This regional entry provides context for the journey to Judea.',
    ['Luke 1:26', 'Luke 2:4', 'Luke 4:14-16'],
    [],
    {
      location: {
        modernName: 'Galilee (regional name)',
        confidence: 'approximate',
        note: 'Shown through the reviewed Nazareth location. No fixed regional border is asserted.',
      },
    }
  ),
  entry(
    'sinai',
    'Sinai',
    'Mountain of the covenant narrative',
    'place',
    'Exodus locates the giving of the covenant commands at Mount Sinai.',
    ['Exodus 19:1-20', 'Exodus 20:1-17'],
    [
      'Modern identifications of the mountain are disputed. This catalog does not choose a candidate or draw an Exodus route.',
    ],
    {
      sources: ['kjv', 'sinai'],
      location: {
        modernName: 'Disputed; no modern site selected',
        confidence: 'disputed',
        note: 'No coordinate is plotted because the biblical mountain is not securely identified in this catalog.',
      },
    }
  ),
  entry(
    'israel-nation',
    'Israel',
    'People descended from Jacob',
    'nation',
    'Israel can name Jacob or the people associated with his descendants. Context determines which is meant.',
    ['Genesis 32:28', 'Exodus 1:1-7', 'Exodus 19:3-6'],
    [
      'This entity denotes the people in these cited narratives, not a modern state or a fixed political boundary.',
    ]
  ),
  entry(
    'ark-covenant',
    'Ark of the covenant',
    'Sacred chest',
    'object',
    'Exodus describes a chest with a cover and carrying poles, made to hold the testimony given to Moses.',
    ['Exodus 25:10-22'],
    [
      'This is distinct from Noah’s ark. The construction instructions connect the object to the covenant testimony and the meeting with God.',
    ]
  ),
  entry(
    'pharaoh',
    'Pharaoh',
    'Royal title in the Egypt narratives',
    'title',
    'Pharaoh is a title used for rulers of Egypt. A title alone does not establish which historical king a passage describes.',
    ['Genesis 41:14-16', 'Exodus 1:8-14', 'Exodus 5:1-2']
  ),
  entry(
    'hospitality',
    'Hospitality',
    'Custom',
    'custom',
    'Welcoming strangers includes shelter, food, and care in several biblical narratives and exhortations.',
    ['Genesis 18:1-8', 'Hebrews 13:1-2'],
    [
      'Genesis depicts Abraham receiving visitors with water, rest, and a meal. Hebrews urges its readers to remember hospitality. These passages illustrate the practice without making every narrative detail a universal rule.',
    ]
  ),
  entry(
    'passover',
    'Passover',
    'Festival',
    'festival',
    'Exodus institutes a household observance connected to deliverance from Egypt; later texts recall and celebrate it.',
    ['Exodus 12:1-14', 'Deuteronomy 16:1-8', 'Luke 2:41-50'],
    [
      'The Exodus instructions join a meal, protective signs, and remembrance. Deuteronomy describes its observance at the chosen sanctuary; Luke depicts an annual journey to Jerusalem.',
    ]
  ),
  entry(
    'priest',
    'Priest',
    'Office',
    'office',
    'Priests serve in worship and instruction. Exodus appoints Aaron and his sons to priestly service.',
    ['Exodus 28:1-4', 'Leviticus 10:8-11'],
    [
      'The cited passages describe priestly clothing and responsibilities, including distinguishing holy from common and teaching the statutes. Other biblical contexts must be read on their own terms.',
    ]
  ),
  entry(
    'cubit',
    'Cubit',
    'Measurement of length',
    'measurement',
    'A cubit is a unit used in biblical building instructions, including the ark and the tabernacle.',
    ['Exodus 25:10', 'Ezekiel 40:5'],
    [
      'Do not assume a single exact modern conversion for every passage. Ezekiel explicitly describes a measuring cubit that includes a handbreadth, showing why context matters.',
    ]
  ),
  entry(
    'covenant',
    'Covenant',
    'Theological term',
    'term',
    'A covenant establishes a binding relationship with promises or obligations. Genesis 17 and Exodus 19 describe different covenant settings.',
    ['Genesis 17:1-14', 'Exodus 19:3-8', 'Jeremiah 31:31-34'],
    [
      'Read who makes the covenant, with whom, and under what terms. Jeremiah’s promise of a new covenant should be studied alongside its own stated audience and context; theological traditions relate these passages in different ways.',
    ]
  ),
]
export const atlasRelationships: AtlasRelationship[] = [
  {
    from: 'abraham',
    to: 'sarah',
    label: 'Husband of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 17:15-19'],
  },
  {
    from: 'abraham',
    to: 'isaac',
    label: 'Father of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 21:1-5'],
  },
  {
    from: 'sarah',
    to: 'isaac',
    label: 'Mother of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 21:1-5'],
  },
  {
    from: 'isaac',
    to: 'rebekah',
    label: 'Husband of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 25:20'],
  },
  {
    from: 'isaac',
    to: 'jacob',
    label: 'Father of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 25:21-26'],
  },
  {
    from: 'rebekah',
    to: 'jacob',
    label: 'Mother of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 25:21-26'],
  },
  {
    from: 'jacob',
    to: 'joseph-patriarch',
    label: 'Father of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Genesis 35:22-26'],
  },
  {
    from: 'joseph-mary',
    to: 'mary-jesus',
    label: 'Husband of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Matthew 1:24-25'],
  },
  {
    from: 'mary-jesus',
    to: 'jesus',
    label: 'Mother of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Luke 2:6-7'],
  },
  {
    from: 'joseph-mary',
    to: 'jesus',
    label: 'Household father of',
    family: true,
    certainty: 'qualified',
    note: 'Luke calls Jesus Joseph’s supposed son; Matthew attributes the conception to the Holy Spirit. This is not a biological-parent link.',
    references: ['Luke 3:23', 'Matthew 1:18-25'],
  },
  {
    from: 'mary-jesus',
    to: 'elizabeth',
    label: 'Relative of',
    family: true,
    certainty: 'qualified',
    note: 'The KJV says “cousin”; the exact degree of kinship is not established here. No common parent is inferred.',
    references: ['Luke 1:36'],
  },
  {
    from: 'aaron',
    to: 'moses',
    label: 'Brother of',
    family: true,
    certainty: 'explicit',
    note: '',
    references: ['Exodus 6:20'],
  },
  {
    from: 'mary-jesus',
    to: 'nazareth',
    label: 'Lives in',
    family: false,
    certainty: 'explicit',
    note: '',
    references: ['Luke 1:26-27'],
  },
  {
    from: 'joseph-mary',
    to: 'bethlehem-judah',
    label: 'Travels to',
    family: false,
    certainty: 'explicit',
    note: '',
    references: ['Luke 2:4-5'],
  },
  {
    from: 'jesus',
    to: 'jerusalem',
    label: 'Presented at the temple in',
    family: false,
    certainty: 'explicit',
    note: '',
    references: ['Luke 2:22-24'],
  },
  {
    from: 'nazareth',
    to: 'galilee',
    label: 'Town in',
    family: false,
    certainty: 'explicit',
    note: '',
    references: ['Luke 1:26'],
  },
  {
    from: 'moses',
    to: 'sinai',
    label: 'Ascends',
    family: false,
    certainty: 'explicit',
    note: '',
    references: ['Exodus 19:20'],
  },
]
export const atlasEvents: AtlasEvent[] = [
  {
    id: 'call-abraham',
    title: 'The call of Abram',
    description: 'Genesis narrates departure, arrival in Canaan, and the promise of the land.',
    entities: ['abraham', 'sarah'],
    references: ['Genesis 12:1-9'],
    order: 1,
    date: 'Patriarchal narrative · absolute date not assigned',
    model: 'narrative',
    sources: ['kjv'],
  },
  {
    id: 'birth-isaac',
    title: 'Isaac is born',
    description: 'Sarah bears Isaac to Abraham in the Genesis narrative.',
    entities: ['abraham', 'sarah', 'isaac'],
    references: ['Genesis 21:1-7'],
    order: 2,
    date: 'After the promise to Abraham · absolute date not assigned',
    model: 'narrative',
    sources: ['kjv'],
  },
  {
    id: 'sinai-covenant',
    title: 'Israel at Sinai',
    description: 'Moses brings the covenant words to the people.',
    entities: ['moses', 'aaron', 'sinai', 'israel-nation', 'covenant'],
    references: ['Exodus 19:1-8'],
    order: 3,
    date: 'After the departure from Egypt · absolute date not assigned',
    model: 'narrative',
    sources: ['kjv'],
  },
  {
    id: 'fall-jerusalem',
    title: 'Jerusalem and the temple destroyed',
    description:
      'Kings describes the burning of the temple and deportation under Nebuchadnezzar. Chronologies differ by a year.',
    entities: ['nebuchadnezzar', 'jerusalem'],
    references: ['2 Kings 25:8-12'],
    order: -586,
    date: '587 or 586 BCE · disputed year',
    model: 'historical',
    sources: ['kjv', 'exile', 'chronology'],
  },
  {
    id: 'reign-augustus',
    title: 'The reign of Augustus',
    description:
      'Historical setting for the emperor named in Luke; these reign dates do not date the census or Jesus’ birth.',
    entities: ['augustus'],
    references: ['Luke 2:1-7'],
    order: -27,
    date: '27 BCE–14 CE · reign dates',
    model: 'historical',
    sources: ['kjv', 'met'],
  },
  {
    id: 'birth-jesus',
    title: 'The birth at Bethlehem',
    description: 'Luke relates the journey from Nazareth and the birth of Jesus at Bethlehem.',
    entities: ['joseph-mary', 'mary-jesus', 'jesus', 'bethlehem-judah', 'nazareth', 'augustus'],
    references: ['Luke 2:1-7'],
    order: 4,
    date: 'In Luke’s birth narrative · year not assigned',
    model: 'narrative',
    sources: ['kjv'],
  },
  {
    id: 'presentation',
    title: 'Presentation in Jerusalem',
    description: 'The family goes to Jerusalem and then returns to Nazareth in Luke’s account.',
    entities: ['joseph-mary', 'mary-jesus', 'jesus', 'jerusalem', 'nazareth'],
    references: ['Luke 2:22-39'],
    order: 5,
    date: 'After the birth in Luke’s account · date not assigned',
    model: 'narrative',
    sources: ['kjv'],
  },
]
export const atlasJourneys: AtlasJourney[] = [
  {
    id: 'luke-two',
    title: 'The family’s journey in Luke 2',
    stops: ['nazareth', 'bethlehem-judah', 'jerusalem', 'nazareth'],
    references: ['Luke 2:4-7', 'Luke 2:22-39'],
    note: 'Stops follow Luke’s account. Connecting lines show sequence only, not roads or a reconstructed route; Matthew’s journey to Egypt is not merged into this sequence.',
  },
]
