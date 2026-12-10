/**
 * Every value below is copied VERBATIM from Noah's resume (Noah_Hagad_Resume.docx.pdf).
 * Rule for this project: do not add, embellish or paraphrase. If something isn't in the
 * resume (or provided later by the client), it does not go on the site.
 */

export const site = {
  name: 'NOAH HAGAD',
  title: 'Virtual Assistant',
  phone: '09278452647', // provided by the client (replaces the number on the resume)
  phoneHref: 'tel:+639278452647',
  email: 'noahhagad25@gmail.com',
  location: 'Sorsogon City',
  url: 'https://noahhagad.com', // TODO: set to the real domain once deployed
};

export const summary =
  'Proven expertise in scientific research with a focus on audience engagement and content development, honed at the Philippine Science High School System. Demonstrated ability to communicate complex concepts clearly, utilizing guest communication skills, while presenting empirical research findings. Successfully collaborated in multidisciplinary environments, enhancing animal health diagnostics through precise data analysis and reporting.';

export const skills = [
  'Guest communication',
  'Stage presence',
  'Audience entertainment',
  'Content development',
  'Audience analysis',
  'Social media promotion',
];

export const experience = [
  {
    role: 'Participant / Presenter',
    org: 'Science Research Summit',
    place: 'Batangas, CALABARZON',
    employer: 'Philippine Science High School System',
    date: 'April 2025 – April 2025',
    points: [
      'Presented empirical research findings and methodology outcomes at a national science research summit.',
      'Communicated complex scientific concepts and technical data clearly to panels of evaluators, peers, and academic professionals.',
      'Defended research conclusions through rigorous scientific inquiry, critical analysis, and structured question-and-answer sessions.',
    ],
  },
  {
    role: 'Intern',
    org: 'Animal Diagnostics Laboratory, Department',
    place: 'Pili, Camarines Sur',
    employer: 'Department of Agriculture – Bicol Region',
    date: 'July 2024 – July 2024',
    points: [
      'Processed biological samples and assisted laboratory personnel with diagnostic testing procedures for animal disease surveillance.',
      'Operated laboratory equipment and maintained accurate records of specimen logs and test results with strict attention to detail.',
      'Collaborated with veterinarians and laboratory technicians to support animal health evaluations and disease prevention protocols.',
      'Communicated findings effectively through verbal reports and written documentation within a multidisciplinary team environment.',
    ],
  },
  {
    role: 'Mentee',
    org: 'Tsunagu Research Mentorship Program',
    place: 'Remote',
    employer: 'Leave a Nest Co., Ltd.',
    date: 'June 2023 – October 2023',
    points: [
      'Completed structured training modules focused on research methodologies, literature reviews, and academic writing under the guidance of assigned mentors.',
      'Formulated research questions and analyzed relevant data sources to build foundational investigative and critical thinking skills.',
      'Collaborated with peers in research discussions to exchange insights, critique scientific literature, and refine project outlines.',
      'Compiled final research documentation and presented findings effectively to program coordinators and fellow participants.',
    ],
  },
];

export const education = [
  {
    degree: 'Bachelor of Science in Nursing',
    place: 'Sorsogon City',
    school: 'Sorsogon State University',
    date: 'Expected graduation May 2029',
    points: [
      'Member, Philippine Red Cross – Sorsogon Chapter (2026–Present)',
      'Member, Philippine Nursing Students Association – Sorsogon State University Chapter (2026–Present)',
    ],
  },
  {
    degree: 'High School Diploma',
    place: 'Goa, Camarines Sur',
    school: 'Philippine Science High School – Bicol',
    date: 'May 2025',
    points: [
      'Student Government, Philippine Science High School System — Documentation Committee Co-Head (SY 2024–2025)',
      'Batch Council, Philippine Science High School System — Documentation Committee Head (SY 2023–2024)',
      'History Club, Philippine Science High School System — Secretary (SY 2023–2024)',
      'Photography Club, Philippine Science High School System — Photographer (SY 2024–2025)',
      'Philippine Science High School System — PSHS Scholarship Recipient',
      'Thesis — Abaca (Musa textilis) Cellulose-Based Hydrogels for Agricultural Applications',
      'Chung Ling International Cultural Exchange Programme 2023 — Best Performance Award Recipient',
    ],
  },
];

export const languages = [
  { name: 'English', level: 'Native' },
  { name: 'Filipino', level: 'Fluent' },
];

/** Photographer identity — location provided by the client; roles taken from the resume. */
export const photographer = {
  headline: 'Photographer based in Sorsogon City',
  roles: [
    { role: 'Photographer', org: 'Photography Club, Philippine Science High School System', date: 'SY 2024–2025' },
    { role: 'Photographer and Coordinator', org: 'Gawad Kalinga Outreach Program', date: 'December 2024' },
    { role: 'Documentation Committee Co-Head', org: 'Student Government, Philippine Science High School System', date: 'SY 2024–2025' },
    { role: 'Documentation Committee Head', org: 'Batch Council, Philippine Science High School System', date: 'SY 2023–2024' },
  ],
};

/** Organizations & affiliations (from the resume; photography/documentation roles live in `photographer`). */
export const organizations = [
  { name: 'Philippine Red Cross – Sorsogon Chapter', role: 'Member', date: '2026–Present' },
  { name: 'Philippine Nursing Students Association – Sorsogon State University Chapter', role: 'Member', date: '2026–Present' },
  { name: 'History Club, Philippine Science High School System', role: 'Secretary', date: 'SY 2023–2024' },
];

/** Education (from the resume). */
export const schooling = [
  {
    degree: 'Bachelor of Science in Nursing',
    school: 'Sorsogon State University',
    place: 'Sorsogon City',
    date: 'Expected graduation May 2029',
    highlights: [] as string[],
  },
  {
    degree: 'High School Diploma',
    school: 'Philippine Science High School – Bicol',
    place: 'Goa, Camarines Sur',
    date: 'May 2025',
    highlights: [
      'PSHS Scholarship Recipient',
      'Thesis — Abaca (Musa textilis) Cellulose-Based Hydrogels for Agricultural Applications',
      'Chung Ling International Cultural Exchange Programme 2023 — Best Performance Award Recipient',
    ],
  },
];

export const volunteer = ['Photographer and Coordinator, Gawad Kalinga Outreach Program (December 2024)'];

export const nav = [
  { label: 'Home', href: '/#home' },
  { label: 'Albums', href: '/albums' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/#contact' },
];
