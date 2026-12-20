// Narrative settings summarized from the cited passages. These identify scenes or
// broad narrative phases, not reconstructed calendar dates or modern coordinates.
type Setting = { when: string; where: string; references: string[] }
type Row = [
  firstChapter: number,
  lastChapter: number,
  when: string,
  where: string,
  references: string[],
]
const settings: Record<string, Row[]> = {
  genesis: [
    [
      1,
      1,
      'The opening creation account, before the story of human life outside Eden. It supplies no modern calendar date.',
      'The heavens and earth as God orders and fills creation.',
      ['Genesis 1:1-31'],
    ],
    [
      2,
      3,
      'The beginning of human life and the story of disobedience and expulsion; no calendar date is specified.',
      'The garden of Eden and, at the end, the world outside it. Its modern geographic identification is uncertain.',
      ['Genesis 2:8-14', 'Genesis 3:23-24'],
    ],
    [
      4,
      5,
      'The generations after the first human pair and before the flood.',
      'The world outside Eden; Cain’s departure toward the land of Nod is one named setting.',
      ['Genesis 4:16', 'Genesis 5:1-32'],
    ],
    [
      6,
      9,
      'Noah’s generation, spanning the flood and the covenant afterward.',
      'The flood narrative follows Noah’s household in the ark and back onto dry land, mentioning the mountains of Ararat.',
      ['Genesis 6:9-22', 'Genesis 8:4', 'Genesis 9:1-17'],
    ],
    [
      10,
      11,
      'The generations after the flood, leading toward the family of Abram.',
      'The spread of nations, the plain of Shinar in the Babel account, and the family’s movement from Ur toward Haran.',
      ['Genesis 10:32', 'Genesis 11:1-9', 'Genesis 11:27-32'],
    ],
    [
      12,
      25,
      'The patriarchal narratives centered on Abraham, followed by the next generation.',
      'Canaan is central, with episodes in Egypt and journeys involving Mesopotamia. Consult the passage’s named places for each episode.',
      ['Genesis 12:1-10', 'Genesis 24:1-10', 'Genesis 25:1-11'],
    ],
    [
      26,
      36,
      'The narratives of Isaac, Jacob, and Esau before the Joseph cycle.',
      'Canaan and Paddan-aram, including Jacob’s departure and return.',
      ['Genesis 26:1-6', 'Genesis 28:1-5', 'Genesis 31:17-18'],
    ],
    [
      37,
      50,
      'The generation of Joseph and his brothers, ending with Jacob’s and Joseph’s deaths.',
      'Canaan and Egypt; the family eventually settles in Egypt during famine.',
      ['Genesis 37:1-2', 'Genesis 37:28', 'Genesis 46:1-7', 'Genesis 50:22-26'],
    ],
  ],
  exodus: [
    [
      1,
      12,
      'Israel’s oppression in Egypt, Moses’ commission, and the events leading to departure.',
      'Egypt, with Moses’ earlier refuge and commission in Midian and at Horeb.',
      ['Exodus 1:1-14', 'Exodus 2:15', 'Exodus 3:1', 'Exodus 12:37-42'],
    ],
    [
      13,
      18,
      'The journey immediately after leaving Egypt, before the covenant assembly at Sinai.',
      'The route out of Egypt, the sea crossing, and wilderness encampments.',
      ['Exodus 13:17-22', 'Exodus 17:1', 'Exodus 18:5'],
    ],
    [
      19,
      40,
      'The encampment at Sinai after the exodus, including covenant instructions and construction of the tabernacle.',
      'Mount Sinai and Israel’s camp at its foot.',
      ['Exodus 19:1-2', 'Exodus 40:1-2'],
    ],
  ],
  numbers: [
    [
      1,
      9,
      'Preparations in the second year after the exodus, before leaving Sinai.',
      'Israel’s camp in the wilderness of Sinai.',
      ['Numbers 1:1', 'Numbers 9:1-5'],
    ],
    [
      10,
      20,
      'The departure from Sinai and wilderness years marked by complaint, rebellion, and loss.',
      'Wilderness encampments including Paran and Kadesh; the narrative moves between locations.',
      ['Numbers 10:11-12', 'Numbers 13:26', 'Numbers 20:1'],
    ],
    [
      21,
      36,
      'The later wilderness journey and preparations before entry into Canaan.',
      'The route around Edom and the lands east of the Jordan, ending on the plains of Moab.',
      ['Numbers 21:4', 'Numbers 22:1', 'Numbers 36:13'],
    ],
  ],
  joshua: [
    [
      1,
      5,
      'After Moses’ death, as Israel crosses into Canaan and prepares for conflict.',
      'From east of the Jordan across the river to Gilgal near Jericho.',
      ['Joshua 1:1-2', 'Joshua 4:19'],
    ],
    [
      6,
      12,
      'The narrative of campaigns following the crossing of the Jordan.',
      'Jericho and other parts of Canaan; successive episodes move between battle sites.',
      ['Joshua 6:1', 'Joshua 10:40-43', 'Joshua 11:16-23'],
    ],
    [
      13,
      22,
      'The allocation of land and settlement under Joshua’s leadership.',
      'The tribal territories on both sides of the Jordan.',
      ['Joshua 13:1-7', 'Joshua 18:1-10', 'Joshua 22:1-9'],
    ],
    [
      23,
      24,
      'Joshua’s final addresses near the end of his life.',
      'The covenant assembly is placed at Shechem in chapter 24.',
      ['Joshua 23:1-2', 'Joshua 24:1'],
    ],
  ],
  matthew: [
    [
      1,
      2,
      'Jesus’ ancestry, birth, and childhood during Herod’s rule and its aftermath.',
      'Bethlehem, the journey to Egypt, and settlement in Nazareth.',
      ['Matthew 2:1', 'Matthew 2:13-23'],
    ],
    [
      3,
      4,
      'John’s ministry and the beginning of Jesus’ public ministry.',
      'The Jordan region, the wilderness, and Galilee.',
      ['Matthew 3:1-6', 'Matthew 4:1', 'Matthew 4:12-17'],
    ],
    [
      5,
      7,
      'Jesus teaches his disciples with crowds also hearing the discourse.',
      'A mountain setting in the Galilean ministry; the mountain is not named.',
      ['Matthew 5:1-2', 'Matthew 7:28-29'],
    ],
    [
      21,
      28,
      'Jesus’ final Jerusalem visit, his death, and the resurrection accounts.',
      'Jerusalem and its vicinity, with the final commission placed in Galilee.',
      ['Matthew 21:1-11', 'Matthew 27:33', 'Matthew 28:16-20'],
    ],
  ],
  mark: [
    [
      11,
      16,
      'The final Jerusalem visit, Jesus’ death, and the resurrection accounts.',
      'Jerusalem and its surroundings; the ending points the disciples toward Galilee.',
      ['Mark 11:1-11', 'Mark 15:22', 'Mark 16:1-7'],
    ],
  ],
  luke: [
    [
      1,
      2,
      'The births and early lives of John and Jesus, situated under Roman rule.',
      'Judea, Nazareth, Bethlehem, and Jerusalem.',
      ['Luke 1:5', 'Luke 1:26', 'Luke 2:1-7', 'Luke 2:41-52'],
    ],
    [
      19,
      24,
      'The journey reaches Jerusalem, followed by Jesus’ death and resurrection.',
      'Jericho, Jerusalem, and nearby places including Emmaus and Bethany.',
      ['Luke 19:1', 'Luke 19:28-29', 'Luke 24:13', 'Luke 24:50'],
    ],
  ],
  john: [
    [
      13,
      17,
      'The supper and farewell teaching before Jesus’ arrest; chapter 17 records his prayer.',
      'The supper setting with Jesus’ disciples and the movement toward his arrest; the exact room is not identified here.',
      ['John 13:1-5', 'John 14:31', 'John 18:1'],
    ],
    [
      18,
      19,
      'Jesus’ arrest, trial, crucifixion, and burial during the Passover setting.',
      'The garden across the Kidron, places of interrogation in Jerusalem, Golgotha, and a nearby tomb.',
      ['John 18:1', 'John 18:28', 'John 19:17', 'John 19:41-42'],
    ],
    [
      20,
      20,
      'The first day of the week after the crucifixion and a later appearance eight days afterward.',
      'The tomb and the place where the disciples gather behind closed doors.',
      ['John 20:1', 'John 20:19', 'John 20:26'],
    ],
    [
      21,
      21,
      'A resurrection appearance after the events of chapter 20.',
      'The Sea of Tiberias, also known as the Sea of Galilee, and its shore.',
      ['John 21:1-14'],
    ],
  ],
  acts: [
    [
      1,
      7,
      'The ascension, Pentecost, and the early growth and conflict of the Jerusalem church.',
      'Jerusalem and its immediate surroundings.',
      ['Acts 1:4-12', 'Acts 2:1-14', 'Acts 6:1-15'],
    ],
    [
      8,
      12,
      'The spread of the movement beyond Jerusalem after persecution begins.',
      'Judea and Samaria, then places including Damascus, Caesarea, and Antioch.',
      ['Acts 8:1-5', 'Acts 9:1-3', 'Acts 10:1', 'Acts 11:19-26'],
    ],
    [
      13,
      20,
      'Missionary journeys associated with Paul and his coworkers.',
      'Routes through Cyprus, Asia Minor, Macedonia, and Achaia, with returns to Jerusalem and Antioch.',
      ['Acts 13:1-5', 'Acts 16:6-12', 'Acts 18:1', 'Acts 20:1-6'],
    ],
    [
      21,
      26,
      'Paul’s arrest and successive hearings before Jewish and Roman authorities.',
      'The return to Jerusalem and detention in Caesarea.',
      ['Acts 21:17-36', 'Acts 23:23-35', 'Acts 25:1-12'],
    ],
    [
      27,
      28,
      'Paul’s voyage as a prisoner and the beginning of his confinement in Rome.',
      'The Mediterranean voyage, shipwreck on Malta, and arrival in Rome.',
      ['Acts 27:1', 'Acts 28:1', 'Acts 28:14-16'],
    ],
  ],
}

export function passageSetting(
  book: string,
  chapter: number,
  start: number,
  end: number
): Setting | undefined {
  if (book === 'john' && chapter === 3) {
    if (end <= 21)
      return {
        when: 'Early in John’s account of Jesus’ ministry, following the Jerusalem Passover visit. Nicodemus comes at night.',
        where:
          'Jerusalem is the surrounding narrative setting, inferred from John 2:23; the precise meeting place is not named.',
        references: ['John 2:23-25', 'John 3:1-2'],
      }
    if (start >= 22)
      return {
        when: 'After the Nicodemus conversation and before John the Baptist is imprisoned.',
        where:
          'The Judean countryside, with John baptizing at Aenon near Salim. His disciples’ concern prompts his testimony.',
        references: ['John 3:22-30'],
      }
  }
  const row = settings[book]?.find(([first, last]) => chapter >= first && chapter <= last)
  return row ? { when: row[2], where: row[3], references: row[4] } : undefined
}
