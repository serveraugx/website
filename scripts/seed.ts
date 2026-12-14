/**
 * Seed the SUZA site structure: settings, menus, schools/centres, section pages and the homepage.
 *
 *   npm run db:seed            → only creates what is missing (safe to re-run)
 *   npm run db:seed -- --force → also REPLACES menus, settings and the homepage blocks
 *
 * Page/news content from the old website is brought in separately by `npm run import:legacy`.
 */
import { PrismaClient, type MenuLocation, type Prisma } from '@prisma/client';
import { SECTION_PAGES, LEGACY_PAGES, UNITS } from './suza-sitemap';

const db = new PrismaClient();
const force = process.argv.includes('--force');

const IMG = {
  aerial: '/uploads/legacy/Screen-Shot-2023-10-22-at-6.04.07-PM.png',
  graduation: '/uploads/legacy/DSC_4462.png',
  admission: '/uploads/legacy/Addmission-now.jpg',
  students: '/uploads/legacy/Students.jpg',
  computing: '/uploads/legacy/Computing.jpg',
  logo: '/uploads/legacy/logos-removebg-preview.png',
  smz: '/uploads/legacy/smz-logo-removebg-preview.png',
};

// ─── Menus ───────────────────────────────────────────────────

interface M {
  en: string;
  sw?: string;
  url?: string;
  newTab?: boolean;
  row?: 1 | 2;
  teaser?: { image?: string; titleEn?: string; titleSw?: string; textEn: string; textSw: string };
  children?: M[];
}

const link = (en: string, sw: string | undefined, url: string, children?: M[]): M => ({ en, sw, url, children });
const ext = (en: string, url: string, sw?: string): M => ({ en, sw, url, newTab: true });
const page = (slug: string, children?: M[]): M => {
  const p = [...LEGACY_PAGES, ...SECTION_PAGES].find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown page slug in menu: ${slug}`);
  return { en: p.titleEn, sw: p.titleSw, url: `/${slug}`, children };
};
const unit = (slug: string): M => {
  const u = UNITS.find((x) => x.slug === slug);
  if (!u) throw new Error(`Unknown unit slug in menu: ${slug}`);
  return { en: `${u.nameEn}${u.abbreviation && u.nameEn !== u.abbreviation ? ` (${u.abbreviation})` : ''}`, sw: u.nameSw, url: `/academics/${slug}` };
};

const MAIN: M[] = [
  // Row 1 — target groups (white bar)
  {
    en: 'Students', sw: 'Wanafunzi', row: 1,
    teaser: { image: IMG.students, textEn: 'Everything you need during your studies at SUZA — from orientation to graduation.', textSw: 'Kila unachohitaji wakati wa masomo yako SUZA — kuanzia mafunzo elekezi hadi kuhitimu.' },
    children: [
      link('Study organisation', 'Mpangilio wa masomo', '/student-life', [
        page('student-life/orientation'),
        page('student-life/academic-advisors'),
        link('Academic Calendar', 'Kalenda ya Masomo', '/events'),
      ]),
      link('Online services', 'Huduma za mtandaoni', '/services', [
        ext('SUZIMS', 'https://suzims.suza.ac.tz/'),
        ext('E-learning (LMS)', 'https://elearning.suza.ac.tz/login/index.php', 'E-learning (LMS)'),
        ext('Plagiarism Check', 'http://www.turnitin.com/', 'Ukaguzi wa wizi wa maandishi'),
      ]),
      link('Campus life', 'Maisha ya chuo', '/student-life', [page('student-life/suzaso'), page('services/library')]),
    ],
  },
  {
    en: 'Prospective Students', sw: 'Waombaji', row: 1,
    teaser: { image: IMG.admission, textEn: 'Find the right programme, check requirements and fees, and apply to SUZA.', textSw: 'Chagua programu sahihi, angalia sifa na ada, kisha omba kujiunga na SUZA.' },
    children: [
      link('Programmes', 'Programu', '/admission', [
        page('admission/undergraduate-programmes'),
        page('admission/masters-programmes'),
        page('admission/phd-programmes'),
        page('admission/diploma-and-certificate'),
        page('admission/short-courses'),
        page('admission/kiswahili-for-foreigners'),
      ]),
      link('Applying', 'Kuomba', '/admission', [
        page('admission/information'),
        page('admission/fees'),
        ext('Admission Guide Book 2025/2026 (PDF)', 'https://suza.ac.tz/wp-content/uploads/2025/07/SUZA-GUIDEBOOK-2025-2026-LATES.pdf', 'Kitabu cha Mwongozo wa Udahili 2025/2026 (PDF)'),
      ]),
    ],
  },
  {
    en: 'Staff', sw: 'Watumishi', row: 1,
    teaser: { textEn: 'Systems, forms and services for SUZA staff.', textSw: 'Mifumo, fomu na huduma kwa watumishi wa SUZA.' },
    children: [
      link('Government systems', 'Mifumo ya Serikali', '/services', [
        ext('E-Office', 'https://eoffice.goz.go.tz/login'),
        ext('Utumishi', 'https://www.utumishismz.go.tz'),
        ext('E-Proz', 'https://eprocurement.zppda.go.tz/esop/oma-host/public/government_of_zanzibar/web/login.html'),
        ext('ZanVibali', 'http://zanvibali.goz.go.tz'),
        ext('ERMS', 'https://erms.goz.go.tz/'),
        ext('ZGAMIS', 'https://zgamis.trosmz.go.tz/'),
      ]),
      link('University systems', 'Mifumo ya Chuo', '/services', [
        ext('SUZIMS', 'https://suzims.suza.ac.tz/'),
        ext('SMZ Mail', 'https://mail.suza.ac.tz/'),
        ext('Staff Mail (Google)', 'https://mail.google.com/'),
        ext('My Courses (LMS)', 'https://elearning.suza.ac.tz/login/index.php'),
      ]),
      link('Forms', 'Fomu', '/services', [
        ext('Leaving Form – Administration (PDF)', 'https://suza.ac.tz/wp-content/uploads/2024/12/LIKIZO-WAENDESHAJI.pdf', 'Fomu ya Likizo – Waendeshaji (PDF)'),
        ext('Leaving Form – Academic (PDF)', 'https://suza.ac.tz/wp-content/uploads/2024/12/LIKIZO-WANATAALUMA.pdf', 'Fomu ya Likizo – Wanataaluma (PDF)'),
        ext('Reset Password Form (PDF)', 'https://suza.ac.tz/wp-content/uploads/2025/07/form-ya-kureset-password.pdf', 'Fomu ya Kubadilisha Nenosiri (PDF)'),
      ]),
      link('Directory', 'Orodha', '/services', [page('services/staff-directory'), page('services/a-z')]),
    ],
  },
  { en: 'Alumni', sw: 'Wahitimu', row: 1, url: 'http://alumni.suza.ac.tz', newTab: true },
  {
    en: 'Partners', sw: 'Washirika', row: 1,
    teaser: { textEn: 'Collaborate with SUZA in research, innovation and education.', textSw: 'Shirikiana na SUZA katika utafiti, ubunifu na elimu.' },
    children: [
      link('Cooperation', 'Ushirikiano', '/services', [page('services/collaboration'), page('research/research-areas')]),
      link('Projects', 'Miradi', '/projects', [page('projects/heet'), page('projects/bsu'), page('projects/legacy-of-zanzibar')]),
    ],
  },
  {
    en: 'Media', sw: 'Habari', row: 1,
    children: [
      link('News', 'Habari', '/news'),
      link('Announcements', 'Matangazo', '/news?type=announcements'),
      page('services/suza-in-media'),
    ],
  },

  // Row 2 — topics (green bar)
  {
    en: 'About', sw: 'Kuhusu', row: 2, url: '/about',
    teaser: { image: IMG.aerial, textEn: 'The State University of Zanzibar was established by Act No. 8 of 1999 and has been operational since September 2001.', textSw: 'Chuo Kikuu cha Taifa cha Zanzibar kilianzishwa kwa Sheria Na. 8 ya mwaka 1999 na kimekuwa kikifanya kazi tangu Septemba 2001.' },
    children: [
      link('Office of the Vice Chancellor', 'Ofisi ya Makamu Mkuu wa Chuo', '/about/vice-chancellors-message', [
        page('about/vice-chancellors-message'),
        page('about/former-vice-chancellors'),
      ]),
      link('History and Facts', 'Historia na Takwimu', '/about/about-suza', [
        page('about/about-suza'),
        page('about/campus-area'),
        page('about/charter-and-accreditation'),
        page('about/vision'),
        page('about/suza-by-numbers'),
        page('about/suza-anthem'),
      ]),
      page('about/governance', [
        page('about/governance/council'),
        page('about/governance/university-committees'),
        page('about/governance/university-acts'),
        page('about/governance/organization-structure'),
        page('about/governance/strategic-plan'),
        page('about/governance/policies'),
      ]),
      page('about/leadership', [page('about/leadership/chancellor')]),
    ],
  },
  {
    en: 'Admission', sw: 'Udahili', row: 2, url: '/admission',
    teaser: { image: IMG.admission, textEn: 'Undergraduate, postgraduate, diploma, certificate and short courses at SUZA.', textSw: 'Shahada ya kwanza, uzamili, stashahada, cheti na kozi fupi SUZA.' },
    children: [
      page('admission/information'),
      page('admission/undergraduate-programmes'),
      page('admission/masters-programmes'),
      page('admission/phd-programmes'),
      page('admission/diploma-and-certificate'),
      page('admission/kiswahili-for-foreigners'),
      page('admission/short-courses'),
      page('admission/fees'),
    ],
  },
  {
    en: 'Academics', sw: 'Taaluma', row: 2, url: '/academics',
    teaser: { image: IMG.computing, textEn: 'Nine schools, two institutes, centres and directorates.', textSw: 'Skuli tisa, taasisi mbili, vituo na kurugenzi.' },
    children: [
      link('Schools', 'Skuli', '/academics', UNITS.filter((u) => u.type === 'SCHOOL').map((u) => unit(u.slug))),
      link('Institutes', 'Taasisi', '/academics', UNITS.filter((u) => u.type === 'INSTITUTE').map((u) => unit(u.slug))),
      link('Centres', 'Vituo', '/academics', [...UNITS.filter((u) => u.type === 'CENTRE').map((u) => unit(u.slug)), page('academics/confucius-classroom')]),
      link('Directorates', 'Kurugenzi', '/academics', UNITS.filter((u) => u.type === 'DIRECTORATE').map((u) => unit(u.slug))),
      page('academics/kigoda'),
    ],
  },
  {
    en: 'Student Life', sw: 'Maisha ya Wanafunzi', row: 2, url: '/student-life',
    teaser: { image: IMG.students, textEn: 'Orientation, student government and support during your studies.', textSw: 'Mafunzo elekezi, serikali ya wanafunzi na msaada wakati wa masomo.' },
    children: [
      page('student-life/suzaso'),
      page('student-life/orientation'),
      page('student-life/academic-advisors'),
      ext('Alumni', 'http://alumni.suza.ac.tz', 'Wahitimu'),
    ],
  },
  {
    en: 'Research', sw: 'Utafiti', row: 2, url: '/research',
    teaser: { image: IMG.graduation, textEn: 'Research for a prosperous Zanzibar — innovation for a sustainable future.', textSw: 'Utafiti kwa Zanzibar yenye ustawi — ubunifu kwa mustakabali endelevu.' },
    children: [
      page('research/research-areas'),
      ext('SUZA on Google Scholar', 'https://scholar.google.com/citations?view_op=search_authors&hl=en&mauthors=state+university+of+zanzibar', 'SUZA kwenye Google Scholar'),
      unit('directorate-of-postgraduate-studies-research-and-consultancy'),
    ],
  },
  {
    en: 'Innovation', sw: 'Ubunifu', row: 2, url: '/innovation',
    children: [
      link('Innovation Hubs', 'Vituo vya Ubunifu', '/innovation', [ext('WasteX Lab', 'https://wastex.suza.ac.tz/'), page('innovation/suza-innovation-day')]),
      link('Incubators', 'Vitotoleo', '/innovation', [page('innovation/zatobi')]),
      page('innovation/remote-lab'),
    ],
  },
  {
    en: 'Projects', sw: 'Miradi', row: 2, url: '/projects',
    children: [
      page('projects/heet'),
      page('projects/legacy-of-zanzibar'),
      page('projects/bsu'),
      page('projects/sccopet'),
      page('projects/himili-pamoja'),
      page('projects/radic'),
      page('projects/bert'),
      ext('MBD-Free', 'https://publichealth.ku.dk/about-the-department/global/research/building-resilience-to-climate-sensitive-mosquito-borne-viral-diseases/'),
      ext('RL4Eng', 'https://www.rl4eng.com'),
      ext('Geo-ICT', 'https://www.geoict.org/'),
    ],
  },
];

const META: M[] = [
  ext('SUZIMS', 'https://suzims.suza.ac.tz/'),
  ext('E-learning', 'https://elearning.suza.ac.tz/login/index.php'),
  ext('SMZ Mail', 'https://mail.suza.ac.tz/'),
  link('Library', 'Maktaba', '/services/library'),
];

const FOOTER: M[] = [
  // Row 1 — service links
  { ...page('services/library'), row: 1 },
  { ...unit('ict-centre'), en: 'ICT Centre', row: 1 },
  { ...page('services/staff-directory'), row: 1 },
  { ...page('services/a-z'), row: 1 },
  { ...page('services/quality-assurance'), row: 1 },
  { ...ext('E-Office', 'https://eoffice.goz.go.tz/login'), row: 1 },
  // Row 2 — legal / other resources
  { ...page('about/governance/policies'), en: 'Policies', sw: 'Sera', row: 2 },
  { ...ext('Ministry of Education (MoEVT)', 'https://www.moez.go.tz', 'Wizara ya Elimu'), row: 2 },
  { ...ext('TCU', 'http://tcu.go.tz'), row: 2 },
  { ...ext('NACTVET', 'https://www.nactvet.go.tz/'), row: 2 },
  { ...ext('ZHELB', 'https://zolas.zhelb.go.tz/zolas/login/auth'), row: 2 },
  { ...ext('HESLB', 'https://www.heslb.go.tz/'), row: 2 },
];

async function createMenu(location: MenuLocation, items: M[], parentId: number | null = null) {
  for (const [i, item] of items.entries()) {
    const created = await db.menuItem.create({
      data: {
        location,
        labelEn: item.en,
        labelSw: item.sw ?? null,
        url: item.url ?? null,
        newTab: item.newTab ?? false,
        parentId,
        sortOrder: i,
        navRow: item.row ?? 2,
        teaserImage: item.teaser?.image ?? null,
        teaserTitleEn: item.teaser?.titleEn ?? null,
        teaserTitleSw: item.teaser?.titleSw ?? null,
        teaserTextEn: item.teaser?.textEn ?? null,
        teaserTextSw: item.teaser?.textSw ?? null,
      },
    });
    if (item.children?.length) await createMenu(location, item.children, created.id);
  }
}

// ─── Settings ────────────────────────────────────────────────

const SITE_SETTINGS = {
  name: { en: 'The State University of Zanzibar', sw: 'Chuo Kikuu cha Taifa cha Zanzibar' },
  logo: IMG.logo,
  logoAlt: 'State University of Zanzibar (SUZA)',
  defaultBanner: IMG.aerial,
  badge: { label: { en: 'Government of Zanzibar', sw: 'Serikali ya Mapinduzi Zanzibar' }, image: IMG.smz },
  contact: {
    name: 'The State University of Zanzibar',
    address: ['P.O. Box 146', 'Tunguu, Zanzibar', 'Tanzania'],
    phone: '+255 773 333 167',
    email: 'vc@suza.ac.tz',
  },
  socials: [],
  footerLogos: [],
};

// ─── Homepage blocks ─────────────────────────────────────────

const HOME_BLOCKS = [
  {
    id: 'stage', type: 'stage', background: 'white',
    image: IMG.aerial,
    imageAlt: { en: 'Aerial view of the SUZA Tunguu campus', sw: 'Picha ya angani ya kampasi ya SUZA Tunguu' },
    title: { en: 'Research for a Prosperous Zanzibar', sw: 'Utafiti kwa Zanzibar yenye Ustawi' },
    text: {
      en: 'The SUZA Research & Innovation Monthly Bulletin presents research output, consultancy, innovation and collaboration across our schools and institutes.',
      sw: 'Jarida la Kila Mwezi la Utafiti na Ubunifu la SUZA linaonyesha matokeo ya utafiti, ushauri, ubunifu na ushirikiano katika skuli na taasisi zetu.',
    },
    buttonLabel: { en: 'Read the latest news', sw: 'Soma habari mpya' },
    href: '/news',
  },
  { id: 'news-h', type: 'heading', background: 'white', level: 1, kicker: { en: 'Good to know', sw: 'Habari muhimu' }, title: { en: 'News from SUZA', sw: 'Habari kutoka SUZA' } },
  { id: 'news', type: 'postList', background: 'white', postType: 'NEWS', limit: 8, buttonLabel: { en: 'More news', sw: 'Habari zaidi' }, buttonHref: '/news' },
  {
    id: 'topics', type: 'iconLinks', background: 'white',
    title: { en: 'Current Topics:', sw: 'Mada za Sasa:' },
    items: [
      { icon: 'file-text', label: { en: 'Admission Guide 2025/2026', sw: 'Mwongozo wa Udahili 2025/2026' }, href: 'https://suza.ac.tz/wp-content/uploads/2025/07/SUZA-GUIDEBOOK-2025-2026-LATES.pdf' },
      { icon: 'signpost', label: { en: 'What to Study?', sw: 'Nisome Nini?' }, href: '/admission/undergraduate-programmes' },
      { icon: 'laptop', label: { en: 'E-learning', sw: 'E-learning' }, href: 'https://elearning.suza.ac.tz/login/index.php' },
      { icon: 'calendar', label: { en: 'Orientation', sw: 'Mafunzo Elekezi' }, href: '/student-life/orientation' },
    ],
  },
  { id: 'ann-h', type: 'heading', background: 'gray', level: 2, kicker: { en: 'Notices', sw: 'Taarifa' }, title: { en: 'Announcements', sw: 'Matangazo' } },
  { id: 'ann', type: 'postList', background: 'gray', postType: 'ANNOUNCEMENT', limit: 4, buttonLabel: { en: 'All announcements', sw: 'Matangazo yote' }, buttonHref: '/news?type=announcements' },
  {
    id: 'about', type: 'text', background: 'gray', columns: 2,
    title: { en: 'About Our University', sw: 'Kuhusu Chuo Chetu' },
    html: {
      en: '<p>The State University of Zanzibar (SUZA) was established by Act No. 8 of 1999 of the Zanzibar House of Representatives, amended in 2009 and 2016. The Chancellor of the University is the President of Zanzibar, Dr. Hussein Ali Mwinyi.</p><p>SUZA has been operational since September 2001 and is committed to knowledge, research and service to the community. <a href="/en/about/about-suza">Read more about SUZA</a>.</p>',
      sw: '<p>Chuo Kikuu cha Taifa cha Zanzibar (SUZA) kilianzishwa kwa Sheria Na. 8 ya mwaka 1999 ya Baraza la Wawakilishi Zanzibar, iliyorekebishwa mwaka 2009 na 2016. Mkuu wa Chuo ni Rais wa Zanzibar, Dkt. Hussein Ali Mwinyi.</p><p>SUZA imekuwa ikifanya kazi tangu Septemba 2001 na imejikita katika maarifa, utafiti na huduma kwa jamii. <a href="/sw/about/about-suza">Soma zaidi kuhusu SUZA</a>.</p>',
    },
  },
  {
    id: 'facts', type: 'statistics', background: 'gray',
    items: [
      { value: '1999', label: { en: 'Established by Act No. 8', sw: 'Ilianzishwa kwa Sheria Na. 8' }, href: '/about/charter-and-accreditation' },
      { value: '2001', label: { en: 'First students admitted', sw: 'Wanafunzi wa kwanza' }, href: '/about/about-suza' },
      { value: '11', label: { en: 'Schools and institutes', sw: 'Skuli na taasisi' }, href: '/academics' },
    ],
  },
  { id: 'study-h', type: 'heading', background: 'white', level: 2, kicker: { en: 'Programmes · Application · Advising', sw: 'Programu · Maombi · Ushauri' }, title: { en: 'Studying at SUZA', sw: 'Kusoma SUZA' } },
  {
    id: 'study', type: 'topicTiles', background: 'white',
    highlight: {
      title: { en: 'Certificate to PhD.\n11 Schools & Institutes.\n1 Good Choice.', sw: 'Cheti hadi Uzamivu.\nSkuli na Taasisi 11.\nChaguo 1 Bora.' },
      linkLabel: { en: 'To the programmes', sw: 'Tazama programu' },
      href: '/admission',
    },
    items: [
      { category: { en: 'Admission', sw: 'Udahili' }, title: { en: 'How to apply: requirements, deadlines and the admission guide', sw: 'Jinsi ya kuomba: sifa, tarehe na mwongozo wa udahili' }, image: IMG.admission, href: '/admission/information' },
      { category: { en: 'Language', sw: 'Lugha' }, title: { en: 'Learn Kiswahili in Zanzibar: courses for foreigners', sw: 'Jifunze Kiswahili Zanzibar: kozi kwa wageni' }, image: IMG.students, href: '/admission/kiswahili-for-foreigners' },
    ],
  },
  {
    id: 'more-topics', type: 'iconLinks', background: 'white',
    title: { en: 'More Topics:', sw: 'Mada Zaidi:' },
    items: [
      { icon: 'briefcase', label: { en: 'Fees and Costs', sw: 'Ada na Gharama' }, href: '/admission/fees' },
      { icon: 'clock', label: { en: 'Short Courses', sw: 'Kozi Fupi' }, href: '/admission/short-courses' },
      { icon: 'graduation-cap', label: { en: 'PhD Programmes', sw: 'Programu za Uzamivu' }, href: '/admission/phd-programmes' },
    ],
  },
  { id: 'video', type: 'video', background: 'white', title: { en: 'The Journey to SUZA', sw: 'Safari ya SUZA' }, image: IMG.graduation, youtubeId: 'RU8ZxLn2qGE' },
  { id: 'units-h', type: 'heading', background: 'gray', level: 2, kicker: { en: 'Our schools', sw: 'Skuli zetu' }, title: { en: 'Schools and Institutes', sw: 'Skuli na Taasisi' } },
  { id: 'units', type: 'unitTiles', background: 'gray', unitTypes: ['SCHOOL', 'INSTITUTE'] },
  {
    id: 'smz', type: 'textImage', background: 'white',
    title: { en: 'A University of the Revolutionary Government of Zanzibar', sw: 'Chuo Kikuu cha Serikali ya Mapinduzi Zanzibar' },
    html: {
      en: '<p>SUZA is the public university of Zanzibar, established by the Zanzibar House of Representatives. The President of Zanzibar serves as Chancellor, and the University works with government, industry and international partners for the development of Zanzibar.</p>',
      sw: '<p>SUZA ni chuo kikuu cha umma cha Zanzibar, kilichoanzishwa na Baraza la Wawakilishi Zanzibar. Rais wa Zanzibar ndiye Mkuu wa Chuo, na Chuo kinashirikiana na serikali, sekta binafsi na washirika wa kimataifa kwa maendeleo ya Zanzibar.</p>',
    },
    image: IMG.smz,
    imageAlt: { en: 'Emblem of the Revolutionary Government of Zanzibar', sw: 'Nembo ya Serikali ya Mapinduzi Zanzibar' },
    buttonLabel: { en: 'University leadership', sw: 'Uongozi wa Chuo' },
    href: '/about/leadership',
  },
] satisfies Prisma.InputJsonValue;

// ─── Run ─────────────────────────────────────────────────────

async function main() {
  // Settings
  const existingSettings = await db.setting.findUnique({ where: { key: 'site' } });
  if (!existingSettings || force) {
    await db.setting.upsert({ where: { key: 'site' }, update: { value: SITE_SETTINGS }, create: { key: 'site', value: SITE_SETTINGS } });
    console.log('✓ site settings');
  } else console.log('• site settings exist (use --force to replace)');

  // Units
  for (const u of UNITS) {
    await db.orgUnit.upsert({
      where: { slug: u.slug },
      update: {},
      create: {
        slug: u.slug,
        type: u.type,
        abbreviation: u.abbreviation,
        nameEn: u.nameEn,
        nameSw: u.nameSw ?? null,
        sortOrder: u.sortOrder,
        showOnHome: u.type === 'SCHOOL' || u.type === 'INSTITUTE',
      },
    });
  }
  console.log(`✓ ${UNITS.length} schools/institutes/centres/directorates`);

  // Section landing pages
  for (const [i, p] of SECTION_PAGES.entries()) {
    await db.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug, titleEn: p.titleEn, titleSw: p.titleSw, summaryEn: p.summaryEn, summarySw: p.summarySw,
        bodyEn: `<p>${p.summaryEn}</p>`, bodySw: `<p>${p.summarySw}</p>`,
        status: 'PUBLISHED', publishedAt: new Date(), sortOrder: i,
      },
    });
  }
  // Grouping pages that exist only to hold children (no legacy content)
  for (const p of LEGACY_PAGES.filter((x) => !x.legacyId)) {
    await db.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: { slug: p.slug, titleEn: p.titleEn, titleSw: p.titleSw, status: 'PUBLISHED', publishedAt: new Date(), sortOrder: p.sortOrder ?? 0 },
    });
  }
  console.log('✓ section pages');

  // Homepage
  const home = await db.page.findUnique({ where: { slug: 'home' } });
  if (!home || force) {
    await db.page.upsert({
      where: { slug: 'home' },
      update: { blocks: HOME_BLOCKS },
      create: {
        slug: 'home',
        titleEn: 'The State University of Zanzibar (SUZA)',
        titleSw: 'Chuo Kikuu cha Taifa cha Zanzibar (SUZA)',
        summaryEn: 'The State University of Zanzibar — teaching, research and service for a prosperous Zanzibar.',
        summarySw: 'Chuo Kikuu cha Taifa cha Zanzibar — ufundishaji, utafiti na huduma kwa Zanzibar yenye ustawi.',
        template: 'landing',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        blocks: HOME_BLOCKS,
      },
    });
    console.log('✓ homepage');
  } else console.log('• homepage exists (use --force to replace its blocks)');

  // Menus
  const menuCount = await db.menuItem.count();
  if (menuCount === 0 || force) {
    await db.menuItem.deleteMany({});
    await createMenu('MAIN', MAIN);
    await createMenu('META', META);
    await createMenu('FOOTER', FOOTER);
    console.log(`✓ menus (${await db.menuItem.count()} items)`);
  } else console.log('• menus exist (use --force to replace)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
