/**
 * Map of the old SUZA website (WordPress, https://suza.ac.tz) onto the new site.
 * Used by both the seed (menus) and the importer (page content + redirects).
 *
 * legacyId = WordPress page_id on the old site (https://suza.ac.tz/?page_id=<id>)
 * slug     = path on the new site (without the /en or /sw prefix)
 */

export interface SitemapPage {
  slug: string;
  titleEn: string;
  titleSw?: string;
  legacyId?: number;
  sortOrder?: number;
}

/** Top-level section landing pages (created by the seed, no legacy content). */
export const SECTION_PAGES: (SitemapPage & { summaryEn: string; summarySw: string })[] = [
  { slug: 'about', titleEn: 'About SUZA', titleSw: 'Kuhusu SUZA', summaryEn: 'History, governance and leadership of the State University of Zanzibar.', summarySw: 'Historia, utawala na uongozi wa Chuo Kikuu cha Taifa cha Zanzibar.' },
  { slug: 'admission', titleEn: 'Admission', titleSw: 'Udahili', summaryEn: 'Programmes, entry requirements, fees and how to apply.', summarySw: 'Programu, sifa za kujiunga, ada na jinsi ya kuomba.' },
  { slug: 'academics', titleEn: 'Academics', titleSw: 'Taaluma', summaryEn: 'Schools, institutes, centres and directorates of SUZA.', summarySw: 'Skuli, taasisi, vituo na kurugenzi za SUZA.' },
  { slug: 'student-life', titleEn: 'Student Life', titleSw: 'Maisha ya Wanafunzi', summaryEn: 'Orientation, student government, advising and campus life.', summarySw: 'Mafunzo elekezi, serikali ya wanafunzi, ushauri na maisha ya chuo.' },
  { slug: 'research', titleEn: 'Research and Consultancy', titleSw: 'Utafiti na Ushauri', summaryEn: 'Research areas, researchers and facilities at SUZA.', summarySw: 'Maeneo ya utafiti, watafiti na vifaa vya utafiti SUZA.' },
  { slug: 'innovation', titleEn: 'Innovation and Entrepreneurship', titleSw: 'Ubunifu na Ujasiriamali', summaryEn: 'Innovation hubs, incubators and the remote lab.', summarySw: 'Vituo vya ubunifu, vitotoleo na maabara ya mbali.' },
  { slug: 'projects', titleEn: 'University Projects', titleSw: 'Miradi ya Chuo', summaryEn: 'National and international projects SUZA is part of.', summarySw: 'Miradi ya kitaifa na kimataifa inayohusisha SUZA.' },
  { slug: 'services', titleEn: 'Services', titleSw: 'Huduma', summaryEn: 'Library, ICT, staff directory, policies and quality assurance.', summarySw: 'Maktaba, TEHAMA, orodha ya watumishi, sera na uhakiki wa ubora.' },
];

/** Content pages migrated from the old site. */
export const LEGACY_PAGES: SitemapPage[] = [
  // About
  { slug: 'about/vice-chancellors-message', legacyId: 6855, titleEn: "Vice Chancellor's Message", titleSw: 'Ujumbe wa Makamu Mkuu wa Chuo', sortOrder: 1 },
  { slug: 'about/former-vice-chancellors', legacyId: 6857, titleEn: 'List of Vice Chancellors', titleSw: 'Orodha ya Makamu Wakuu wa Chuo', sortOrder: 2 },
  { slug: 'about/about-suza', legacyId: 2876, titleEn: 'About Us', titleSw: 'Kuhusu Sisi', sortOrder: 3 },
  { slug: 'about/campus-area', legacyId: 6948, titleEn: 'Campus Area', titleSw: 'Maeneo ya Chuo', sortOrder: 4 },
  { slug: 'about/charter-and-accreditation', legacyId: 6950, titleEn: 'Charter and Accreditation', titleSw: 'Hati na Ithibati', sortOrder: 5 },
  { slug: 'about/vision', legacyId: 6952, titleEn: 'Vision and Mission', titleSw: 'Dira na Dhamira', sortOrder: 6 },
  { slug: 'about/suza-by-numbers', legacyId: 6954, titleEn: 'SUZA by Numbers', titleSw: 'SUZA kwa Takwimu', sortOrder: 7 },
  { slug: 'about/suza-anthem', legacyId: 6956, titleEn: 'SUZA Anthem', titleSw: 'Wimbo wa SUZA', sortOrder: 8 },
  { slug: 'about/governance', titleEn: 'Organization and Governance', titleSw: 'Muundo na Utawala', sortOrder: 9 },
  { slug: 'about/governance/council', legacyId: 6964, titleEn: 'Council', titleSw: 'Baraza la Chuo', sortOrder: 1 },
  { slug: 'about/governance/university-committees', legacyId: 6968, titleEn: 'University Committees', titleSw: 'Kamati za Chuo', sortOrder: 2 },
  { slug: 'about/governance/university-acts', legacyId: 6970, titleEn: 'University Acts', titleSw: 'Sheria za Chuo', sortOrder: 3 },
  { slug: 'about/governance/organization-structure', legacyId: 6972, titleEn: 'Organization Structure', titleSw: 'Muundo wa Taasisi', sortOrder: 4 },
  { slug: 'about/governance/strategic-plan', legacyId: 6974, titleEn: 'University Strategic Plan', titleSw: 'Mpango Mkakati wa Chuo', sortOrder: 5 },
  { slug: 'about/governance/policies', legacyId: 6976, titleEn: 'Policies, Regulations and Guidelines', titleSw: 'Sera, Kanuni na Miongozo', sortOrder: 6 },
  { slug: 'about/leadership', titleEn: 'University Leadership', titleSw: 'Uongozi wa Chuo', sortOrder: 10 },
  { slug: 'about/leadership/chancellor', legacyId: 6989, titleEn: 'Chancellor', titleSw: 'Mkuu wa Chuo', sortOrder: 1 },

  // Admission
  { slug: 'admission/information', legacyId: 11490, titleEn: 'Admission Information', titleSw: 'Taarifa za Udahili', sortOrder: 1 },
  { slug: 'admission/undergraduate-programmes', legacyId: 7571, titleEn: 'Undergraduate Programmes', titleSw: 'Programu za Shahada ya Kwanza', sortOrder: 2 },
  { slug: 'admission/masters-programmes', legacyId: 7574, titleEn: "Master's Programmes", titleSw: 'Programu za Uzamili', sortOrder: 3 },
  { slug: 'admission/phd-programmes', legacyId: 7576, titleEn: 'PhD Programmes', titleSw: 'Programu za Uzamivu', sortOrder: 4 },
  { slug: 'admission/diploma-and-certificate', legacyId: 7578, titleEn: 'Diploma and Certificate Programmes', titleSw: 'Programu za Stashahada na Cheti', sortOrder: 5 },
  { slug: 'admission/kiswahili-for-foreigners', legacyId: 7580, titleEn: 'Kiswahili for Foreigners', titleSw: 'Kiswahili kwa Wageni', sortOrder: 6 },
  { slug: 'admission/short-courses', legacyId: 7582, titleEn: 'Short and Professional Courses', titleSw: 'Kozi Fupi na za Kitaaluma', sortOrder: 7 },
  { slug: 'admission/fees', legacyId: 7584, titleEn: 'Fees and Costs', titleSw: 'Ada na Gharama', sortOrder: 8 },

  // Academics (schools/centres live in OrgUnit; these are extra pages)
  { slug: 'academics/kigoda', legacyId: 12199, titleEn: 'Kigoda', titleSw: 'Kigoda', sortOrder: 1 },
  { slug: 'academics/confucius-classroom', legacyId: 15915, titleEn: 'Confucius Classroom', titleSw: 'Darasa la Confucius', sortOrder: 2 },

  // Student life
  { slug: 'student-life/suzaso', legacyId: 6978, titleEn: 'SUZASO (Students Organisation)', titleSw: 'SUZASO (Serikali ya Wanafunzi)', sortOrder: 1 },
  { slug: 'student-life/orientation', legacyId: 8234, titleEn: 'Orientation', titleSw: 'Mafunzo Elekezi', sortOrder: 2 },
  { slug: 'student-life/academic-advisors', legacyId: 8230, titleEn: 'Academic Advisors', titleSw: 'Washauri wa Kitaaluma', sortOrder: 3 },

  // Research
  { slug: 'research/research-areas', legacyId: 8247, titleEn: 'Research Areas', titleSw: 'Maeneo ya Utafiti', sortOrder: 1 },

  // Innovation
  { slug: 'innovation/suza-innovation-day', legacyId: 9867, titleEn: 'SUZA Innovation Day', titleSw: 'Siku ya Ubunifu SUZA', sortOrder: 1 },
  { slug: 'innovation/zatobi', legacyId: 8273, titleEn: 'ZATOBI Incubator', titleSw: 'Kitotoleo cha ZATOBI', sortOrder: 2 },
  { slug: 'innovation/remote-lab', legacyId: 14277, titleEn: 'Remote Lab', titleSw: 'Maabara ya Mbali', sortOrder: 3 },

  // Projects
  { slug: 'projects/heet', legacyId: 8276, titleEn: 'HEET', sortOrder: 1 },
  { slug: 'projects/legacy-of-zanzibar', legacyId: 17964, titleEn: 'Legacy of Zanzibar', sortOrder: 2 },
  { slug: 'projects/bsu', legacyId: 8279, titleEn: 'BSU', sortOrder: 3 },
  { slug: 'projects/sccopet', legacyId: 18534, titleEn: 'SCCOPET', sortOrder: 4 },
  { slug: 'projects/himili-pamoja', legacyId: 17222, titleEn: 'Himili Pamoja', sortOrder: 5 },
  { slug: 'projects/radic', legacyId: 12991, titleEn: 'RADIC', sortOrder: 6 },
  { slug: 'projects/bert', legacyId: 9532, titleEn: 'BERT', sortOrder: 7 },

  // Services & misc
  { slug: 'services/library', legacyId: 8814, titleEn: 'Library', titleSw: 'Maktaba', sortOrder: 1 },
  { slug: 'services/staff-directory', legacyId: 9221, titleEn: 'Staff Directory', titleSw: 'Orodha ya Watumishi', sortOrder: 2 },
  { slug: 'services/a-z', legacyId: 6848, titleEn: 'A–Z Index', titleSw: 'Faharasa A–Z', sortOrder: 3 },
  { slug: 'services/quality-assurance', legacyId: 18869, titleEn: 'Quality Assurance', titleSw: 'Uhakiki wa Ubora', sortOrder: 4 },
  { slug: 'services/collaboration', legacyId: 10260, titleEn: 'Collaboration', titleSw: 'Ushirikiano', sortOrder: 5 },
  { slug: 'services/suza-in-media', legacyId: 10011, titleEn: 'SUZA in Media', titleSw: 'SUZA Katika Vyombo vya Habari', sortOrder: 6 },
];

/** Schools, institutes, centres and directorates (OrgUnit rows). */
export const UNITS: {
  slug: string;
  type: 'SCHOOL' | 'INSTITUTE' | 'CENTRE' | 'DIRECTORATE';
  abbreviation: string;
  nameEn: string;
  nameSw?: string;
  legacyId?: number;
  sortOrder: number;
}[] = [
  { slug: 'school-of-education', type: 'SCHOOL', abbreviation: 'SoE', nameEn: 'School of Education', nameSw: 'Skuli ya Elimu', legacyId: 7724, sortOrder: 1 },
  { slug: 'school-of-health-and-medical-sciences', type: 'SCHOOL', abbreviation: 'SHMS', nameEn: 'School of Health and Medical Sciences', nameSw: 'Skuli ya Afya na Sayansi za Tiba', legacyId: 7687, sortOrder: 2 },
  { slug: 'school-of-computing-communication-and-media-studies', type: 'SCHOOL', abbreviation: 'SCCM', nameEn: 'School of Computing, Communication and Media Studies', nameSw: 'Skuli ya Kompyuta, Mawasiliano na Habari', legacyId: 7679, sortOrder: 3 },
  { slug: 'school-of-natural-and-social-sciences', type: 'SCHOOL', abbreviation: 'SNSS', nameEn: 'School of Natural and Social Sciences', nameSw: 'Skuli ya Sayansi Asilia na Sayansi za Jamii', legacyId: 7683, sortOrder: 4 },
  { slug: 'school-of-business', type: 'SCHOOL', abbreviation: 'SoB', nameEn: 'School of Business', nameSw: 'Skuli ya Biashara', legacyId: 7675, sortOrder: 5 },
  { slug: 'school-of-kiswahili-and-foreign-languages', type: 'SCHOOL', abbreviation: 'SKFL', nameEn: 'School of Kiswahili and Foreign Languages', nameSw: 'Skuli ya Kiswahili na Lugha za Kigeni', legacyId: 7677, sortOrder: 6 },
  { slug: 'school-of-agriculture', type: 'SCHOOL', abbreviation: 'SoA', nameEn: 'School of Agriculture', nameSw: 'Skuli ya Kilimo', legacyId: 7681, sortOrder: 7 },
  { slug: 'school-of-dentistry', type: 'SCHOOL', abbreviation: 'SoD', nameEn: 'School of Dentistry', nameSw: 'Skuli ya Udaktari wa Meno', legacyId: 8750, sortOrder: 8 },
  { slug: 'school-of-continuing-and-professional-education', type: 'SCHOOL', abbreviation: 'SCOPE', nameEn: 'School of Continuing and Professional Education', nameSw: 'Skuli ya Elimu Endelevu na Kitaaluma', legacyId: 9741, sortOrder: 9 },
  { slug: 'institute-of-tourism', type: 'INSTITUTE', abbreviation: 'IoT', nameEn: 'Institute of Tourism', nameSw: 'Taasisi ya Utalii', legacyId: 7685, sortOrder: 10 },
  { slug: 'institute-of-maritime-studies', type: 'INSTITUTE', abbreviation: 'IMS', nameEn: 'Institute of Maritime Studies', nameSw: 'Taasisi ya Mafunzo ya Ubaharia', legacyId: 15687, sortOrder: 11 },
  { slug: 'ict-centre', type: 'CENTRE', abbreviation: 'ICT', nameEn: 'ICT Centre', nameSw: 'Kituo cha TEHAMA', legacyId: 8539, sortOrder: 20 },
  { slug: 'centre-for-digital-learning', type: 'CENTRE', abbreviation: 'CDL', nameEn: 'Centre for Digital Learning', nameSw: 'Kituo cha Ujifunzaji wa Kidijitali', legacyId: 7695, sortOrder: 21 },
  { slug: 'trocen', type: 'CENTRE', abbreviation: 'TROCEN', nameEn: 'Tropical Research Centre for Oceanography, Environmental Sciences and Natural Resources', legacyId: 7691, sortOrder: 22 },
  { slug: 'directorate-of-undergraduate-studies', type: 'DIRECTORATE', abbreviation: 'DUS', nameEn: 'Directorate of Undergraduate Studies', nameSw: 'Kurugenzi ya Masomo ya Shahada ya Kwanza', legacyId: 7699, sortOrder: 30 },
  { slug: 'directorate-of-postgraduate-studies-research-and-consultancy', type: 'DIRECTORATE', abbreviation: 'DGSRC', nameEn: 'Directorate of Postgraduate Studies, Research and Consultancy', nameSw: 'Kurugenzi ya Masomo ya Uzamili, Utafiti na Ushauri', legacyId: 7701, sortOrder: 31 },
];

/** Leadership profiles on the old site (?personnel=...). */
export const LEADERSHIP = [
  { legacyPersonnel: 'prof-said-a-h-vuai', slug: 'prof-said-ali-hamad-vuai', positionEn: 'Vice Chancellor', positionSw: 'Makamu Mkuu wa Chuo', sortOrder: 2 },
  { legacyPersonnel: 'prof-jamal-jumanne-athuman', slug: 'prof-jamal-jumanne-athuman', positionEn: 'Deputy Vice Chancellor – Administration', positionSw: 'Naibu Makamu Mkuu wa Chuo – Utawala', sortOrder: 3 },
  { legacyPersonnel: 'prof-abdi-t-abdalla', slug: 'prof-abdi-t-abdalla', positionEn: 'Deputy Vice Chancellor – Academic', positionSw: 'Naibu Makamu Mkuu wa Chuo – Taaluma', sortOrder: 4 },
];

export const OLD_SITE = 'https://suza.ac.tz';

/**
 * Old "pretty" page names used in links on the old site's A–Z index (e.g. "/soe/").
 * They returned 404 on the old site too. Mapped to the new pages; null = no page exists → the link is removed.
 */
export const LEGACY_PRETTY_PATHS: Record<string, string | null> = {
  'a-z-academic_school_and_department': '/academics',
  'a-z-administrative_department': '/about/governance',
  'a-z-research_project': '/projects',
  'about-us': '/about/about-suza',
  academic_advisors: '/student-life/academic-advisors',
  academic_departments: '/academics',
  accomodetion: null,
  bsu: '/projects/bsu',
  cdl: '/academics/centre-for-digital-learning',
  chanchelor: '/about/leadership/chancellor',
  chater_and_accrediation: '/about/charter-and-accreditation',
  clubs: null,
  compus_area: '/about/campus-area',
  'course-search': '/admission',
  dean_and_directors: '/academics',
  dep_natural_sciences: '/academics/school-of-natural-and-social-sciences',
  dep_social_sciences: '/academics/school-of-natural-and-social-sciences',
  deputy_vc_academic: '/people/prof-abdi-t-abdalla',
  deputy_vc_administration: '/people/prof-jamal-jumanne-athuman',
  dgsrc: '/academics/directorate-of-postgraduate-studies-research-and-consultancy',
  diploma_and_certificate_programs: '/admission/diploma-and-certificate',
  dus: '/academics/directorate-of-undergraduate-studies',
  'ee-shea': null,
  'en-suza': null,
  'events/month': '/events',
  fee_and_cost: '/admission/fees',
  find_researcher: null,
  gcka: null,
  'geo-ict': 'https://www.geoict.org/',
  heads_of_department_and_unit: null,
  heet: '/projects/heet',
  huawei: null,
  ict_center: '/academics/ict-centre',
  iot: '/academics/institute-of-tourism',
  joint_marine: null,
  kiswahili_for_foreigners: '/admission/kiswahili-for-foreigners',
  library: '/services/library',
  list_vc: '/about/former-vice-chancellors',
  liverpool: null,
  master_programs: '/admission/masters-programmes',
  milele: null,
  partoma: null,
  phd_programs: '/admission/phd-programmes',
  policies_regulation_guidlines: '/about/governance/policies',
  'pre-vbd': null,
  publication: null,
  qa: '/services/quality-assurance',
  radic: '/projects/radic',
  researc_areas: '/research/research-areas',
  research_facilities: null,
  samaki: null,
  sccm: '/academics/school-of-computing-communication-and-media-studies',
  scopet: '/projects/sccopet',
  senate: null,
  shms: '/academics/school-of-health-and-medical-sciences',
  short_and_professional_courses: '/admission/short-courses',
  skfl: '/academics/school-of-kiswahili-and-foreign-languages',
  snss: '/academics/school-of-natural-and-social-sciences',
  soa: '/academics/school-of-agriculture',
  sob: '/academics/school-of-business',
  sod: '/academics/school-of-dentistry',
  soe: '/academics/school-of-education',
  staff_director: '/services/staff-directory',
  suza_anthem: '/about/suza-anthem',
  suza_by_numbers: '/about/suza-by-numbers',
  suza_organization_structure: '/about/governance/organization-structure',
  suzaso: '/student-life/suzaso',
  trocen: '/academics/trocen',
  university_acts: '/about/governance/university-acts',
  university_administration: '/about/governance',
  university_commitee: '/about/governance/university-committees',
  university_srtategic_plan: '/about/governance/strategic-plan',
  vc_message: '/about/vice-chancellors-message',
  vice_chancellor: '/people/prof-said-ali-hamad-vuai',
  vission: '/about/vision',
  zatobi: '/innovation/zatobi',
};
