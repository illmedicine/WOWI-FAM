// Well-documented public family histories — feuds, dynasties, lineages covered
// across centuries of scholarship/journalism, not private genealogical/census
// records about ordinary individuals. Same category as the Genghis Khan demo:
// public figures and public events whose historical record was already public
// because of their public role, not because a records request disclosed it.

const LEGACY_COLOR = 0x60d4c8;

export const FAMOUS_FAMILIES = [
  {
    id: 'genghis-khan',
    icon: '🧬',
    title: "Genghis Khan's Empire & Genetic Legacy",
    paragraphs: [
      "Genghis Khan united the Mongol tribes from his homeland near the Onon River and founded an empire that, within a few generations, his sons and grandsons expanded across most of Eurasia.",
      "A 2003 genetics study (Zerjal et al., American Journal of Human Genetics) found a distinctive Y-chromosome lineage in ~8% of men across the region once ruled by the Mongol Empire — extrapolating to roughly 16 million men alive today. That study sampled Asian populations specifically; the diaspora markers below (Los Angeles, Lagos, Istanbul) illustrate what centuries of global human migration would statistically predict for any widespread lineage — not a claim about any specific named descendant.",
    ],
    legend: [
      { color: '#ffe9a8', label: 'Historical empire' },
      { color: '#60d4c8', label: 'Modern genetic legacy (illustrative)' },
    ],
    hub: { lat: 49.0, lng: 109.0, label: "Historical: Khentii, Mongolia — Genghis Khan's birthplace region" },
    points: [
      { lat: 47.2, lng: 102.845, label: 'Historical: Karakorum, Mongolia — capital of the Mongol Empire', weight: 10 },
      { lat: 48.7, lng: 44.5, label: 'Historical: Sarai (near Volgograd, Russia) — capital of the Golden Horde, founded by Jochi', weight: 8 },
      { lat: 43.2, lng: 76.9, label: 'Historical: Chagatai Khanate (Central Asia), founded by Chagatai', weight: 6 },
      { lat: 39.9, lng: 116.4, label: 'Historical: Khanbaliq (modern Beijing) — Yuan Dynasty, founded by Kublai Khan', weight: 9 },
      { lat: 38.08, lng: 46.29, label: 'Historical: Tabriz, Iran — capital of the Ilkhanate, founded by Hulagu Khan', weight: 7 },
      { lat: 33.5, lng: 68.0, color: LEGACY_COLOR, weight: 5, label: 'Illustrative: Hazara region, Afghanistan/Pakistan — genetic studies document elevated frequency of this lineage here' },
      { lat: 43.8, lng: 87.6, color: LEGACY_COLOR, weight: 4, label: 'Illustrative: Xinjiang, China — within the studied high-frequency zone' },
      { lat: 48.0, lng: 68.0, color: LEGACY_COLOR, weight: 4, label: 'Illustrative: Kazakhstan — within the studied high-frequency zone' },
      { lat: 41.0, lng: 28.9, color: LEGACY_COLOR, weight: 3, label: 'Illustrative: Istanbul — historic Silk Road crossroads for westward lineage spread' },
      { lat: 34.05, lng: -118.24, color: LEGACY_COLOR, weight: 3, label: 'Illustrative: Los Angeles — modern diaspora; ~16M men worldwide are estimated to carry this lineage today' },
      { lat: 6.5, lng: 3.4, color: LEGACY_COLOR, weight: 3, label: 'Illustrative: Lagos — modern diaspora; global migration since the 13th century spreads any widespread lineage everywhere' },
    ],
  },
  {
    id: 'hatfield-mccoy',
    icon: '🪓',
    title: 'The Hatfields & McCoys',
    paragraphs: [
      "America's most famous family feud ran from roughly 1863 to 1891 along the Tug Fork river valley on the West Virginia–Kentucky border — the Hatfields led by \"Devil Anse\" Hatfield on the West Virginia side, the McCoys led by Randolph McCoy on the Kentucky side.",
      "The two families lived only a few miles apart, which is part of why the feud became so entrenched. In June 2003, roughly 60 descendants of both families gathered in Pikeville, Kentucky and signed an official truce, formally ending the century-old animosity.",
    ],
    legend: [
      { color: '#60a5fa', label: 'Hatfield family seat (West Virginia)' },
      { color: '#f87171', label: 'McCoy family seat (Kentucky)' },
    ],
    hub: { lat: 37.58, lng: -82.3, label: 'Historical: Tug Fork Valley — where the feud played out' },
    points: [
      { lat: 37.63, lng: -82.16, color: 0x60a5fa, weight: 6, label: "Historical: Hatfield family seat — \"Devil Anse\" Hatfield's home turf, Mingo/Logan County, West Virginia" },
      { lat: 37.48, lng: -82.53, color: 0xf87171, weight: 6, label: "Historical: McCoy family seat — Randolph McCoy's home turf, Pike County, Kentucky" },
    ],
  },
  {
    id: 'rothschild',
    icon: '🏦',
    title: 'The Rothschild Dynasty',
    paragraphs: [
      "In the early 1800s, Frankfurt banker Mayer Amschel Rothschild sent his five sons to five different European financial capitals to run allied branches of the family bank — creating history's first truly international banking network.",
      "The arrangement let the Rothschilds move money and information across borders faster than governments could, making the family one of the most influential financial dynasties in modern European history.",
    ],
    hub: { lat: 50.11, lng: 8.68, label: "Historical: Frankfurt — Mayer Amschel Rothschild's original banking house" },
    points: [
      { lat: 48.21, lng: 16.37, weight: 6, label: 'Historical: Vienna — Salomon Mayer Rothschild' },
      { lat: 51.51, lng: -0.13, weight: 7, label: 'Historical: London — Nathan Mayer Rothschild' },
      { lat: 40.85, lng: 14.27, weight: 5, label: 'Historical: Naples — Carl Mayer Rothschild' },
      { lat: 48.86, lng: 2.35, weight: 6, label: 'Historical: Paris — James Mayer Rothschild' },
    ],
  },
  {
    id: 'medici',
    icon: '🎨',
    title: 'The Medici Family',
    paragraphs: [
      "The Medici rose from Florentine banking to become the de facto rulers of Florence for much of the 15th–18th centuries, bankrolling the Renaissance itself — Michelangelo, Botticelli, and Galileo all worked under Medici patronage.",
      "The family produced four popes and, through Catherine and Marie de' Medici, two queens of France, spreading its influence from banking into the Church and European royal courts.",
    ],
    hub: { lat: 43.77, lng: 11.26, label: "Historical: Florence — the Medici family seat, Palazzo Medici" },
    points: [
      { lat: 43.77, lng: 11.26, weight: 9, label: 'Historical: Florence — Palazzo Medici, seat of Medici power and Renaissance patronage' },
      { lat: 41.9, lng: 12.45, weight: 6, label: 'Historical: Rome — the Vatican, home to Medici popes Leo X and Clement VII' },
      { lat: 48.86, lng: 2.35, weight: 6, label: 'Historical: Paris — Catherine and Marie de\' Medici both became Queens of France' },
    ],
  },
  {
    id: 'habsburg',
    icon: '👑',
    title: 'The Habsburg Dynasty',
    paragraphs: [
      "For nearly 700 years the House of Habsburg ruled Austria, and at various points Spain, Bohemia, Hungary, and the Holy Roman Empire itself — one of the most geographically expansive royal dynasties in European history.",
      "Their motto, \"Let others wage war; you, happy Austria, marry,\" reflected a dynastic strategy built on strategic marriages that linked the family to nearly every royal house in Europe.",
    ],
    hub: { lat: 48.21, lng: 16.37, label: 'Historical: Vienna — the Habsburg imperial seat' },
    points: [
      { lat: 48.21, lng: 16.37, weight: 9, label: 'Historical: Vienna — Hofburg Palace, seat of the Austrian Habsburgs' },
      { lat: 40.42, lng: -3.7, weight: 7, label: 'Historical: Madrid — seat of the Spanish Habsburg line' },
      { lat: 50.09, lng: 14.42, weight: 5, label: 'Historical: Prague — Habsburg seat of the Bohemian crown' },
      { lat: 50.85, lng: 4.35, weight: 4, label: 'Historical: Brussels — the Habsburg Netherlands' },
    ],
  },
  {
    id: 'romanov',
    icon: '🏰',
    title: 'The Romanov Dynasty',
    paragraphs: [
      "The Romanovs ruled the Russian Empire from 1613 until the 1917 revolution — 304 years spanning Peter the Great's westernization of Russia to Nicholas II's fall.",
      "The family's story ended tragically: Nicholas II and his immediate family were executed in Yekaterinburg in 1918, an event that's become one of the most studied royal downfalls in modern history.",
    ],
    hub: { lat: 59.93, lng: 30.34, label: 'Historical: St. Petersburg — the Romanov imperial capital' },
    points: [
      { lat: 59.93, lng: 30.34, weight: 9, label: 'Historical: St. Petersburg — the Winter Palace, Romanov imperial seat' },
      { lat: 55.75, lng: 37.62, weight: 7, label: 'Historical: Moscow — the Kremlin, site of Romanov coronations' },
      { lat: 56.84, lng: 60.61, weight: 4, label: "Historical: Yekaterinburg — where the family's story ended in 1918" },
    ],
  },
  {
    id: 'ottoman',
    icon: '☪️',
    title: 'The Ottoman Dynasty',
    paragraphs: [
      "The House of Osman ruled the Ottoman Empire from 1299 to 1922 — one of the longest-reigning dynasties in world history, at its height stretching from the gates of Vienna to the Persian Gulf.",
      "The dynasty moved its capital twice as the empire grew, from Bursa to Edirne to finally Constantinople (Istanbul) after its conquest in 1453.",
    ],
    hub: { lat: 41.01, lng: 28.98, label: 'Historical: Istanbul (Constantinople) — the Ottoman imperial capital' },
    points: [
      { lat: 41.01, lng: 28.98, weight: 9, label: 'Historical: Istanbul — Topkapi Palace, Ottoman imperial seat after 1453' },
      { lat: 40.18, lng: 29.06, weight: 5, label: 'Historical: Bursa — the first Ottoman capital' },
      { lat: 41.68, lng: 26.56, weight: 5, label: 'Historical: Edirne — the second Ottoman capital' },
      { lat: 30.04, lng: 31.24, weight: 6, label: 'Historical: Cairo — Ottoman Egypt, a major imperial province' },
    ],
  },
  {
    id: 'kennedy',
    icon: '🇺🇸',
    title: 'The Kennedy Family',
    paragraphs: [
      "The Kennedys became America's most prominent political dynasty in the 20th century — John F. Kennedy as the 35th U.S. President, brothers Robert and Ted as senators, and generations of descendants in public office since.",
      "The family's rise from Boston's Irish immigrant community to the White House is one of the most documented political success stories in American history.",
    ],
    hub: { lat: 41.65, lng: -70.28, label: 'Historical: Hyannis Port — the Kennedy Compound, Massachusetts' },
    points: [
      { lat: 41.65, lng: -70.28, weight: 8, label: 'Historical: Hyannis Port — the Kennedy Compound, the family\'s longtime gathering place' },
      { lat: 42.36, lng: -71.06, weight: 7, label: "Historical: Boston — the Kennedy family's political home base" },
      { lat: 38.91, lng: -77.04, weight: 9, label: 'Historical: Washington, D.C. — the White House, JFK\'s presidency (1961–1963)' },
    ],
  },
  {
    id: 'rockefeller',
    icon: '⛽',
    title: 'The Rockefeller Family',
    paragraphs: [
      "John D. Rockefeller built Standard Oil into America's first great industrial monopoly, becoming history's first billionaire — his descendants went on to shape American banking, philanthropy, and politics for generations.",
      "The family's philanthropic footprint is enormous: the Rockefeller Foundation alone has funded public health and scientific research worldwide since 1913.",
    ],
    hub: { lat: 41.09, lng: -73.87, label: 'Historical: Pocantico Hills, New York — the Rockefeller family estate, Kykuit' },
    points: [
      { lat: 41.5, lng: -81.69, weight: 7, label: 'Historical: Cleveland, Ohio — where Standard Oil was founded in 1870' },
      { lat: 40.71, lng: -74.01, weight: 9, label: "Historical: New York City — Rockefeller Center, the family's business hub" },
      { lat: 41.09, lng: -73.87, weight: 6, label: 'Historical: Pocantico Hills — Kykuit, the family estate' },
    ],
  },
  {
    id: 'windsor',
    icon: '🇬🇧',
    title: 'The House of Windsor',
    paragraphs: [
      "The British royal family has occupied one of the most continuously documented public roles in the world for over a century, with residences and ceremonial duties spanning the Commonwealth realms.",
      "As constitutional monarchs, essentially every aspect of the family's public role — residences, ceremonies, succession — is a matter of official public record by design, not private disclosure.",
    ],
    hub: { lat: 51.5, lng: -0.14, label: 'Historical: London — Buckingham Palace, the official royal residence' },
    points: [
      { lat: 51.5, lng: -0.14, weight: 9, label: 'Historical: London — Buckingham Palace' },
      { lat: 51.48, lng: -0.6, weight: 6, label: "Historical: Windsor Castle — the dynasty's namesake residence" },
      { lat: 56.97, lng: -3.22, weight: 4, label: 'Historical: Balmoral, Scotland — royal Scottish residence' },
      { lat: 45.42, lng: -75.7, weight: 3, label: 'Historical: Ottawa — Canada, a Commonwealth realm' },
      { lat: -35.28, lng: 149.13, weight: 3, label: 'Historical: Canberra — Australia, a Commonwealth realm' },
    ],
  },
  {
    id: 'curie',
    icon: '⚛️',
    title: 'The Curie Family',
    paragraphs: [
      "Marie Curie won Nobel Prizes in both Physics (1903) and Chemistry (1911) — still the only person to win Nobel Prizes in two different sciences. Her daughter Irène Joliot-Curie won the Chemistry Nobel in 1935, making the Curies science's most decorated family.",
      "Between Marie, her husband Pierre, and daughter Irène, the family accounts for four Nobel Prizes across two generations.",
    ],
    hub: { lat: 48.86, lng: 2.35, label: "Historical: Paris — the Curie Institute (Institut du Radium)" },
    points: [
      { lat: 48.86, lng: 2.35, weight: 9, label: "Historical: Paris — the Sorbonne and Radium Institute, where the Curies conducted their research" },
      { lat: 52.23, lng: 21.01, weight: 6, label: "Historical: Warsaw — Marie Curie's birthplace" },
    ],
  },
  // ---- Career dynasties: famous families known for one profession across generations ----
  {
    id: 'wallenda',
    icon: '🎪',
    title: 'The Flying Wallendas',
    paragraphs: [
      "Seven generations of the Wallenda family have performed as circus aerialists and high-wire walkers, from 18th-century Europe to today — one of the clearest examples of a single profession passed through an entire family line.",
      "Karl Wallenda brought the troupe from Germany to America in 1928 for Ringling Brothers; his great-grandson Nik Wallenda walked a wire over Niagara Falls on live television in 2012.",
    ],
    hub: { lat: 27.34, lng: -82.53, label: 'Historical: Sarasota, Florida — longtime circus home base of the Wallendas' },
    points: [
      { lat: 52.13, lng: 11.62, weight: 6, label: "Historical: Magdeburg, Germany — Karl Wallenda's birthplace; the family's European circus roots" },
      { lat: 27.34, lng: -82.53, weight: 8, label: 'Historical: Sarasota, Florida — the family settled where the Ringling circus wintered' },
      { lat: 43.08, lng: -79.07, weight: 7, label: "Historical: Niagara Falls — Nik Wallenda's 2012 televised wire walk" },
      { lat: 18.47, lng: -66.11, weight: 5, label: "Historical: San Juan, Puerto Rico — site of patriarch Karl Wallenda's final walk (1978)" },
    ],
  },
  {
    id: 'barrymore',
    icon: '🎭',
    title: 'The Barrymore Acting Dynasty',
    paragraphs: [
      "Four generations of Barrymores have dominated American stage and screen — from the Drew family's 19th-century Philadelphia theater, through siblings John, Ethel, and Lionel Barrymore (the 'Royal Family of Broadway'), to Drew Barrymore today.",
      "Ethel and Lionel both won Academy Awards; a Broadway theatre still bears the family name.",
    ],
    hub: { lat: 39.95, lng: -75.17, label: "Historical: Philadelphia — the Drew family's Arch Street Theatre, where the dynasty began" },
    points: [
      { lat: 39.95, lng: -75.17, weight: 7, label: 'Historical: Philadelphia — the Drew-Barrymore theatrical roots' },
      { lat: 40.76, lng: -73.99, weight: 8, label: 'Historical: Broadway, New York — the Ethel Barrymore Theatre still stands' },
      { lat: 34.09, lng: -118.33, weight: 8, label: 'Historical: Hollywood — three generations of Barrymores on film' },
    ],
  },
  {
    id: 'manning',
    icon: '🏈',
    title: 'The Manning Football Family',
    paragraphs: [
      "Three NFL quarterbacks across two generations: Archie Manning starred for the New Orleans Saints; his sons Peyton and Eli each won two Super Bowls — the most famous single-position family lineage in American sports.",
      "The family's Manning Passing Academy has trained young quarterbacks for decades, extending the dynasty into a teaching legacy.",
    ],
    hub: { lat: 29.95, lng: -90.07, label: 'Historical: New Orleans — where Archie played and Peyton & Eli grew up' },
    points: [
      { lat: 29.95, lng: -90.07, weight: 8, label: "Historical: New Orleans — Archie Manning's Saints career, the family home" },
      { lat: 34.37, lng: -89.52, weight: 6, label: 'Historical: Oxford, Mississippi — Ole Miss, where Archie and Eli both played' },
      { lat: 35.96, lng: -83.92, weight: 6, label: "Historical: Knoxville — Peyton's University of Tennessee career" },
      { lat: 39.77, lng: -86.16, weight: 7, label: "Historical: Indianapolis — Peyton's Colts and first Super Bowl win" },
      { lat: 40.81, lng: -74.07, weight: 7, label: "Historical: East Rutherford — Eli's Giants and two Super Bowl wins" },
    ],
  },
  {
    id: 'bach',
    icon: '🎼',
    title: 'The Bach Musical Dynasty',
    paragraphs: [
      "The Bach family produced professional musicians for over 200 years — more than 50 known musicians across seven generations, so dominant that in parts of 18th-century Germany 'a Bach' was simply slang for a town musician.",
      "Johann Sebastian Bach is its towering figure, and four of his sons — including C.P.E. and J.C. Bach — became celebrated composers in their own right.",
    ],
    hub: { lat: 50.97, lng: 10.32, label: "Historical: Eisenach, Germany — Johann Sebastian Bach's birthplace" },
    points: [
      { lat: 50.97, lng: 10.32, weight: 7, label: 'Historical: Eisenach — J.S. Bach born 1685 into an already-musical family' },
      { lat: 51.34, lng: 12.37, weight: 8, label: 'Historical: Leipzig — the Thomaskirche, where J.S. Bach led music for 27 years' },
      { lat: 50.98, lng: 11.33, weight: 5, label: 'Historical: Weimar — Bach court posts; son C.P.E. born here' },
      { lat: 53.55, lng: 9.99, weight: 5, label: "Historical: Hamburg — C.P.E. Bach's later career as city music director" },
      { lat: 51.51, lng: -0.13, weight: 5, label: "Historical: London — J.C. Bach, the 'London Bach,' who influenced young Mozart" },
    ],
  },
];
