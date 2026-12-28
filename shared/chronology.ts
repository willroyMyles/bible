import { formatNumber } from './format_number.js'

// Input dates are civil years (negative BC, positive AD). The scale counts elapsed
// years, so 1 BC and AD 1 must be adjacent even when zoomed into the Gospels.
export const year = (civil: number) => (civil > 0 ? civil - 1 : civil)
export function dateLabel(point: number) {
  const tick = Math.round(point)
  return tick < 0 ? `${formatNumber(-tick)} BC` : `AD ${formatNumber(tick + 1)}`
}

export type Period = { start: number; end: number }
export type TimelineEntry = Period & {
  name: string
  kind: 'Life' | 'Reign' | 'Activity' | 'Event'
  note: string
  passage?: string
}

export const eras = [
  { name: 'Beginnings', start: -4004, end: -2300 },
  { name: 'Patriarchs', start: -2450, end: -1550 },
  { name: 'Exodus & Judges', start: -1600, end: -1000 },
  { name: 'Kings & Prophets', start: -1050, end: -580 },
  { name: 'Exile & Return', start: -620, end: -5 },
  { name: 'Christ & Church', start: -65, end: year(400) },
]
export const extent = { start: eras[0].start, end: eras[eras.length - 1].end }

// Split overlapping eras halfway through their shared years. This keeps a single
// tab active as the center of the viewport crosses from one period to the next.
export function visibleEra({ start, end }: Period) {
  const center = (start + end) / 2
  return eras.find((era, i) => i === eras.length - 1 || center < (era.end + eras[i + 1].start) / 2)!
}

export function dateRange({ start, end }: Period) {
  return start === end ? dateLabel(start) : `${dateLabel(start)} – ${dateLabel(end)}`
}

export function overlaps(a: Period, b: Period) {
  return a.start <= b.end && b.start <= a.end
}

export function windowAt(start: number, length: number): Period {
  const span = Math.min(extent.end - extent.start, Math.max(30, Math.round(length)))
  // Keep fractional years so small trackpad deltas still move a zoomed-in chart.
  const left = Math.max(extent.start, Math.min(start, extent.end - span))
  return { start: left, end: left + span }
}

function makeEntry(kind: TimelineEntry['kind']) {
  return (
    name: string,
    start: number,
    end: number,
    note: string,
    passage?: string
  ): TimelineEntry => ({ name, start: year(start), end: year(end), kind, note, passage })
}

const life = makeEntry('Life')
const reign = makeEntry('Reign')
const active = makeEntry('Activity')
const event = (name: string, date: number, note: string, passage?: string) =>
  makeEntry('Event')(name, date, date, note, passage)

// A selection for comparison, independent of the atlas's Theographic dates.
// Genesis 5 and 11 supply ages. Absolute years here use the traditional 4004 BC anchor.
export const chronology: TimelineEntry[] = [
  event(
    'Creation',
    -4004,
    'Genesis opens with the creation of the heavens and the earth.',
    'Genesis 1:1-5'
  ),
  life(
    'Adam',
    -4004,
    -3074,
    'Genesis traces the line from the first man through his son Seth.',
    'Genesis 5:1-5'
  ),
  life(
    'Seth',
    -3874,
    -2962,
    'Born to Adam and Eve after the death of Abel, Seth became the father of Enos.',
    'Genesis 5:6-8'
  ),
  life(
    'Enos',
    -3769,
    -2864,
    'Also called Enosh, he was the son of Seth and father of Cainan.',
    'Genesis 5:9-11'
  ),
  life(
    'Cainan',
    -3679,
    -2769,
    'Cainan, also written Kenan, was seventy when Mahalaleel was born.',
    'Genesis 5:12-14'
  ),
  life(
    'Mahalaleel',
    -3609,
    -2714,
    'The genealogy places Mahalaleel between Cainan and Jared.',
    'Genesis 5:15-17'
  ),
  life(
    'Jared',
    -3544,
    -2582,
    'Jared was the father of Enoch and grandfather of Methuselah.',
    'Genesis 5:18-20'
  ),
  life(
    'Enoch',
    -3382,
    -3017,
    'Genesis says Enoch walked with God. His span ends when God took him.',
    'Genesis 5:21-24'
  ),
  life(
    'Methuselah',
    -3317,
    -2348,
    'Genesis gives Methuselah the longest lifespan in its genealogy. In this reckoning his final year coincides with the flood.',
    'Genesis 5:25-27'
  ),
  life(
    'Lamech',
    -3130,
    -2353,
    'Lamech named his son Noah in hope of rest from toil.',
    'Genesis 5:28-31'
  ),
  life(
    'Noah',
    -2948,
    -1998,
    'Noah built the ark. Genesis records another 350 years of his life after the flood.',
    'Genesis 9:28-29'
  ),
  life(
    'Shem',
    -2446,
    -1846,
    'Noah’s son Shem links the generations on either side of the flood.',
    'Genesis 11:10-11'
  ),
  event(
    'The Flood',
    -2348,
    'The account places the flood in Noah’s six hundredth year.',
    'Genesis 7:11-16'
  ),
  life(
    'Arphaxad',
    -2346,
    -1908,
    'Shem’s son was born two years after the flood.',
    'Genesis 11:10-13'
  ),
  life('Salah', -2311, -1878, 'Salah was the father of Eber.', 'Genesis 11:14-15'),
  life('Eber', -2281, -1817, 'His sons were Peleg and Joktan.', 'Genesis 11:16-17'),
  life(
    'Peleg',
    -2247,
    -2008,
    'Genesis connects his name with a division of the earth.',
    'Genesis 10:25'
  ),
  event(
    'Tower of Babel',
    -2247,
    'The builders are scattered after their language is confused. The association with Peleg’s generation is traditional.',
    'Genesis 11:1-9'
  ),
  life('Reu', -2217, -1978, 'Reu was thirty-two when his son Serug was born.', 'Genesis 11:20-21'),
  life('Serug', -2185, -1955, 'The family line continues from Serug to Nahor.', 'Genesis 11:22-23'),
  life(
    'Nahor',
    -2155,
    -2007,
    'Terah’s father shares a name with one of Terah’s sons.',
    'Genesis 11:24-25'
  ),
  life('Terah', -2126, -1921, 'Terah led his household from Ur to Haran.', 'Genesis 11:27-32'),
  life(
    'Abraham',
    -1996,
    -1821,
    'Abram left Haran for Canaan. God gave him the name Abraham as a sign of the covenant.',
    'Genesis 17:1-8'
  ),
  life('Sarah', -1986, -1859, 'Sarah, the mother of Isaac, died at Hebron.', 'Genesis 23:1-2'),
  event(
    'Call of Abram',
    -1921,
    'Abram set out from Haran at the age of seventy-five.',
    'Genesis 12:1-5'
  ),
  event(
    'Melchizedek blesses Abram',
    -1913,
    'The king of Salem brought bread and wine to meet Abram.',
    'Genesis 14:18-20'
  ),
  life(
    'Ishmael',
    -1910,
    -1773,
    'Abraham and Hagar’s son became the father of twelve princes.',
    'Genesis 25:12-17'
  ),
  event('Fall of Sodom', -1898, 'Lot and his family fled the city.', 'Genesis 19:23-26'),
  life(
    'Isaac',
    -1896,
    -1716,
    'The son of Abraham and Sarah became the father of Jacob and Esau.',
    'Genesis 35:27-29'
  ),
  life(
    'Jacob',
    -1836,
    -1689,
    'Jacob, also called Israel, spent his final seventeen years in Egypt.',
    'Genesis 47:27-28'
  ),
  life(
    'Joseph',
    -1745,
    -1635,
    'Sold by his brothers, Joseph later oversaw the distribution of grain in Egypt.',
    'Genesis 50:22-26'
  ),
  event(
    'Joseph sold into Egypt',
    -1728,
    'Merchants took Joseph to Egypt after his brothers sold him.',
    'Genesis 37:26-28'
  ),
  event(
    'Israel enters Egypt',
    -1706,
    'Jacob and his household moved to Egypt during the famine.',
    'Genesis 46:1-7'
  ),
  life('Aaron', -1574, -1451, 'Moses’ older brother served as high priest.', 'Numbers 33:38-39'),
  life(
    'Moses',
    -1571,
    -1451,
    'Moses led the people out of Egypt and died in Moab at the age of 120.',
    'Deuteronomy 34:5-8'
  ),
  event(
    'The Exodus',
    -1491,
    'The Israelites left Egypt after the first Passover.',
    'Exodus 12:31-42'
  ),
  active(
    'Joshua',
    -1451,
    -1426,
    'Joshua succeeded Moses and led the people across the Jordan.',
    'Joshua 1:1-9'
  ),
  event(
    'Crossing the Jordan',
    -1451,
    'The people crossed the Jordan opposite Jericho.',
    'Joshua 3:14-17'
  ),
  active(
    'Judges of Israel',
    -1425,
    -1095,
    'The book of Judges recounts cycles of oppression and deliverance before the monarchy. Individual judges may have served concurrently.',
    'Judges 2:16-19'
  ),
  active(
    'Deborah and Barak',
    -1296,
    -1256,
    'Deborah called Barak to lead Israel against Sisera. Judges describes forty years of rest following the victory.',
    'Judges 4:4-10'
  ),
  active(
    'Gideon',
    -1249,
    -1209,
    'Gideon led a small force against Midian. The land then had forty years of rest.',
    'Judges 8:28'
  ),
  active(
    'Samson',
    -1137,
    -1117,
    'Samson judged Israel during the Philistine occupation.',
    'Judges 15:20'
  ),
  active(
    'Samuel',
    -1117,
    -1060,
    'Samuel served as judge and prophet and anointed the first kings of Israel.',
    '1 Samuel 7:15-17'
  ),
  reign(
    'Saul',
    -1050,
    -1010,
    'Israel’s first king came from the tribe of Benjamin.',
    '1 Samuel 10:17-24'
  ),
  reign(
    'David',
    -1010,
    -970,
    'David ruled first in Hebron and then in Jerusalem.',
    '2 Samuel 5:1-5'
  ),
  reign('Solomon', -970, -931, 'David’s son built the temple in Jerusalem.', '1 Kings 11:41-43'),
  event(
    'First Temple',
    -966,
    'Construction began in the fourth year of Solomon’s reign.',
    '1 Kings 6:1'
  ),
  event(
    'Kingdom divides',
    -931,
    'The northern tribes broke away from Rehoboam.',
    '1 Kings 12:16-20'
  ),
  reign(
    'Rehoboam',
    -931,
    -914,
    'Solomon’s son ruled Judah after the kingdom divided.',
    '1 Kings 14:21'
  ),
  reign(
    'Jeroboam I',
    -931,
    -910,
    'The northern tribes made Jeroboam king of Israel.',
    '1 Kings 12:20'
  ),
  reign(
    'Abijam',
    -914,
    -911,
    'Also called Abijah, he succeeded Rehoboam in Judah.',
    '1 Kings 15:1-8'
  ),
  reign('Asa', -911, -870, 'Asa ruled Judah for forty-one years.', '1 Kings 15:9-15'),
  reign('Ahab', -874, -853, 'Ahab ruled the northern kingdom from Samaria.', '1 Kings 16:29-33'),
  reign(
    'Jehoshaphat',
    -870,
    -848,
    'Asa’s son made peace with the king of Israel.',
    '1 Kings 22:41-44'
  ),
  active(
    'Elijah',
    -870,
    -850,
    'Elijah confronted Ahab and the prophets of Baal.',
    '1 Kings 18:20-24'
  ),
  active(
    'Elisha',
    -850,
    -800,
    'Elisha took up Elijah’s mantle after his departure.',
    '2 Kings 2:9-15'
  ),
  reign(
    'Jehoram',
    -848,
    -841,
    'Also called Joram, he succeeded Jehoshaphat in Judah.',
    '2 Kings 8:16-18'
  ),
  reign('Ahaziah', -842, -841, 'Ahaziah ruled Judah for one year.', '2 Kings 8:25-26'),
  reign(
    'Athaliah',
    -841,
    -835,
    'Athaliah ruled while Joash was hidden in the temple.',
    '2 Kings 11:1-3'
  ),
  reign(
    'Joash',
    -835,
    -796,
    'Joash, also called Jehoash, ordered repairs to the temple.',
    '2 Kings 12:1-5'
  ),
  reign('Amaziah', -796, -767, 'Amaziah succeeded his father Joash.', '2 Kings 14:1-4'),
  reign(
    'Uzziah',
    -792,
    -740,
    'Uzziah, also known as Azariah, ruled Judah from Jerusalem.',
    '2 Chronicles 26:1-5'
  ),
  active(
    'Jonah',
    -790,
    -760,
    'Jonah of Gath-hepher prophesied in the time of Jeroboam II.',
    '2 Kings 14:25'
  ),
  active('Amos', -765, -755, 'Amos spoke during the reigns of Uzziah and Jeroboam II.', 'Amos 1:1'),
  active('Hosea', -755, -725, 'Hosea’s prophecies address the northern kingdom.', 'Hosea 1:1'),
  reign(
    'Jotham',
    -750,
    -735,
    'Jotham governed Judah while his father Uzziah was ill.',
    '2 Chronicles 26:21'
  ),
  active(
    'Isaiah',
    -740,
    -700,
    'Isaiah’s visions concern Judah and Jerusalem across four reigns.',
    'Isaiah 1:1'
  ),
  active('Micah', -735, -700, 'Micah spoke about Samaria and Jerusalem.', 'Micah 1:1'),
  reign('Ahaz', -735, -715, 'Ahaz sought help from Assyria.', '2 Kings 16:7-9'),
  event('Fall of Samaria', -722, 'Assyria carried Israelites into exile.', '2 Kings 17:5-6'),
  reign(
    'Hezekiah',
    -715,
    -686,
    'Hezekiah ruled during Sennacherib’s invasion of Judah.',
    '2 Kings 18:13-16'
  ),
  event('Siege of Jerusalem', -701, 'Sennacherib’s army withdrew from Judah.', '2 Kings 19:35-36'),
  reign(
    'Manasseh',
    -697,
    -642,
    'Manasseh was Hezekiah’s son. This span includes a proposed co-regency.',
    '2 Kings 21:1'
  ),
  active('Nahum', -660, -612, 'Nahum’s oracle concerns the fall of Nineveh.', 'Nahum 1:1'),
  reign('Amon', -642, -640, 'Amon succeeded Manasseh in Judah.', '2 Kings 21:19-21'),
  reign(
    'Josiah',
    -640,
    -609,
    'During repairs to the temple, Hilkiah found the book of the law.',
    '2 Kings 22:8-11'
  ),
  active('Zephaniah', -635, -622, 'Zephaniah prophesied during Josiah’s reign.', 'Zephaniah 1:1'),
  active(
    'Jeremiah',
    -627,
    -580,
    'Jeremiah witnessed the last years of the kingdom of Judah.',
    'Jeremiah 1:1-3'
  ),
  active(
    'Habakkuk',
    -612,
    -597,
    'The prophet asks why violence goes unanswered.',
    'Habakkuk 1:1-6'
  ),
  reign(
    'Jehoiakim',
    -609,
    -598,
    'Jehoiakim ruled Judah as Babylon rose to power.',
    '2 Kings 24:1-2'
  ),
  active(
    'Daniel',
    -605,
    -536,
    'Daniel served at the courts of Babylon and Persia.',
    'Daniel 1:17-21'
  ),
  reign('Nebuchadnezzar II', -605, -562, 'Babylon’s king besieged Jerusalem.', '2 Kings 25:1-4'),
  reign(
    'Zedekiah',
    -597,
    -586,
    'Judah’s final king ruled until Jerusalem fell.',
    '2 Kings 24:17-20'
  ),
  active(
    'Ezekiel',
    -593,
    -571,
    'Ezekiel received visions among the exiles by the river Chebar.',
    'Ezekiel 1:1-3'
  ),
  event(
    'Jerusalem falls',
    -586,
    'The Babylonians burned the temple and tore down the city walls.',
    '2 Kings 25:8-10'
  ),
  reign(
    'Cyrus the Great',
    -559,
    -530,
    'The Persian king permitted the rebuilding of the temple.',
    'Ezra 1:1-4'
  ),
  life(
    'Confucius',
    -551,
    -479,
    'Chinese teacher whose conversations are collected in the Analects.'
  ),
  event(
    'Return from exile',
    -538,
    'The first groups of exiles prepared to return to Jerusalem.',
    'Ezra 1:5-8'
  ),
  reign(
    'Darius I',
    -522,
    -486,
    'The Persian ruler confirmed Cyrus’s decree about the temple.',
    'Ezra 6:1-12'
  ),
  active(
    'Haggai',
    -520,
    -519,
    'Haggai urged the community to resume work on the temple.',
    'Haggai 1:1-8'
  ),
  active(
    'Zechariah',
    -520,
    -518,
    'Zechariah called the returning community to turn back to God.',
    'Zechariah 1:1-4'
  ),
  event(
    'Second Temple',
    -516,
    'The rebuilt temple was dedicated during the reign of Darius.',
    'Ezra 6:15-18'
  ),
  reign(
    'Xerxes I',
    -486,
    -465,
    'The Persian king often identified with Ahasuerus in Esther.',
    'Esther 1:1-3'
  ),
  life(
    'Herodotus',
    -484,
    -425,
    'Greek historian who chronicled the wars between Persia and Greece.'
  ),
  life('Socrates', -470, -399, 'Athenian philosopher and teacher of Plato.'),
  reign(
    'Artaxerxes I',
    -465,
    -424,
    'Persian ruler associated with the missions of Ezra and Nehemiah.',
    'Ezra 7:11-13'
  ),
  active(
    'Ezra',
    -458,
    -445,
    'Ezra was a priest and scribe who taught the law in Jerusalem.',
    'Ezra 7:6-10'
  ),
  active(
    'Nehemiah',
    -445,
    -433,
    'Nehemiah oversaw the rebuilding of Jerusalem’s walls.',
    'Nehemiah 2:17-20'
  ),
  active(
    'Malachi',
    -450,
    -430,
    'The prophet challenged the practices of the priests after the exile.',
    'Malachi 1:6-8'
  ),
  life('Plato', -427, -347, 'Greek philosopher who founded the Academy in Athens.'),
  life('Aristotle', -384, -322, 'Student of Plato and tutor to Alexander of Macedon.'),
  reign('Alexander the Great', -336, -323, 'The Macedonian king conquered the Persian Empire.'),
  life('Epicurus', -341, -270, 'Greek philosopher who taught in Athens.'),
  life('Archimedes', -287, -212, 'Mathematician and inventor from Syracuse.'),
  life('Hannibal', -247, -183, 'Carthaginian commander during the Second Punic War.'),
  reign('Antiochus III', -223, -187, 'Seleucid king who took control of Judea from the Ptolemies.'),
  event(
    'Temple rededicated',
    -164,
    'The Maccabees rededicated the temple in Jerusalem. Hanukkah commemorates this event.'
  ),
  life('Cicero', -106, -43, 'Roman orator and statesman of the late Republic.'),
  life('Julius Caesar', -100, -44, 'Roman general and dictator assassinated on the Ides of March.'),
  life('Cleopatra VII', -69, -30, 'The last active ruler of Ptolemaic Egypt.'),
  reign(
    'Herod the Great',
    -37,
    -4,
    'King of Judea in the opening of Matthew’s account.',
    'Matthew 2:1-3'
  ),
  reign(
    'Augustus Caesar',
    -27,
    14,
    'Rome’s first emperor appears in Luke’s account of the census.',
    'Luke 2:1-5'
  ),
  life(
    'Jesus Christ',
    -5,
    33,
    'The Gospels describe Jesus’ birth in Bethlehem, his ministry, death and resurrection. Both endpoints are debated.',
    'Luke 2:6-14'
  ),
  reign(
    'Tiberius',
    14,
    37,
    'Luke dates the preaching of John the Baptist by the reign of Tiberius.',
    'Luke 3:1-3'
  ),
  active(
    'John the Baptist',
    28,
    30,
    'John baptized people in the Jordan and prepared the way for Jesus.',
    'Mark 1:4-9'
  ),
  event(
    'Resurrection',
    33,
    'The disciples find the tomb empty. AD 30 is another proposed year.',
    'Luke 24:1-12'
  ),
  event(
    'Pentecost',
    33,
    'Acts describes the coming of the Holy Spirit in Jerusalem.',
    'Acts 2:1-8'
  ),
  active(
    'Peter',
    30,
    64,
    'Peter preached in Jerusalem and brought the gospel to the household of Cornelius.',
    'Acts 10:34-43'
  ),
  active(
    'John the Apostle',
    30,
    98,
    'One of the sons of Zebedee. The late endpoint follows church tradition.',
    'Mark 1:19-20'
  ),
  active(
    'Paul',
    35,
    67,
    'Paul traveled across the eastern Mediterranean to preach and establish churches.',
    'Acts 13:1-5'
  ),
  life(
    'Josephus',
    37,
    100,
    'Jewish historian who wrote about the war with Rome and the destruction of Jerusalem.'
  ),
  reign('Claudius', 41, 54, 'Acts mentions a famine during his reign.', 'Acts 11:27-30'),
  reign(
    'Nero',
    54,
    68,
    'Roman emperor associated with the persecution of Christians after the fire of Rome.'
  ),
  event('Rome burns', 64, 'Nero blamed Christians for the fire that devastated much of Rome.'),
  event(
    'Temple destroyed',
    70,
    'Roman forces under Titus destroyed the Second Temple in Jerusalem.'
  ),
  reign('Titus', 79, 81, 'Titus succeeded Vespasian as emperor of Rome.'),
  life('Polycarp', 69, 155, 'Bishop of Smyrna and an early Christian martyr.'),
  life('Justin Martyr', 100, 165, 'Christian writer who defended the faith in Rome.'),
  life('Irenaeus', 130, 202, 'Bishop of Lyon who wrote against Gnostic teachings.'),
  life('Tertullian', 155, 220, 'Christian author from Carthage who wrote in Latin.'),
  life('Origen', 185, 254, 'Biblical scholar and teacher in Alexandria and Caesarea.'),
  life('Eusebius', 260, 339, 'Bishop of Caesarea and author of an early history of the church.'),
  event(
    'Great Persecution',
    303,
    'Diocletian’s government issued edicts against Christians across the Roman Empire.'
  ),
  reign('Constantine', 306, 337, 'The Roman emperor who convened the Council of Nicaea.'),
  event(
    'Edict of Milan',
    313,
    'Constantine and Licinius agreed to religious toleration in the empire.'
  ),
  life('Athanasius', 296, 373, 'Bishop of Alexandria and defender of the Nicene confession.'),
  event(
    'Council of Nicaea',
    325,
    'Bishops met at Nicaea to address disputes about the relationship between the Father and the Son.'
  ),
  life(
    'Basil of Caesarea',
    330,
    379,
    'Cappadocian bishop known for his teaching on the Holy Spirit.'
  ),
  life('Ambrose', 339, 397, 'Bishop of Milan who baptized Augustine.'),
  life('Jerome', 347, 420, 'Biblical scholar whose Latin translations formed much of the Vulgate.'),
  life(
    'John Chrysostom',
    347,
    407,
    'Preacher from Antioch who became archbishop of Constantinople.'
  ),
  life('Augustine', 354, 430, 'Bishop of Hippo in North Africa and author of the Confessions.'),
  event('Council of Constantinople', 381, 'The council reaffirmed the faith of Nicaea.'),
].sort((a, b) => a.start - b.start)
