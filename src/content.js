export const EMAIL = 'meetkapadia722@gmail.com';
export const LINKS = {
  github: 'https://github.com/MeeTKapadiA',
  linkedin: 'https://www.linkedin.com/in/meet--kapadia',
  resume: '/Meet-Kapadia-Resume.pdf',
};

export const SCAN = [
  {
    title: 'I built software that measures diamonds.',
    body: 'A stone sits on a motorised stage. A laser line falls across it while a Basler camera records the full 360° turn.',
  },
  {
    title: 'Each line of light becomes points.',
    body: 'Triangulating the laser line gives real positions in space. It replaced my first approach, voxel carving, because it was faster.',
  },
  {
    title: 'The points become a stone you can measure.',
    body: 'Output dimensions and weight landed within about 3% of a commercial reference system.',
    note: 'Freelance, 2026. Python, PyQt6, OpenCV, Open3D, with hardware-locked offline licensing.',
  },
];

export const WORK = [
  {
    name: 'Frame & Flow',
    kind: 'Client project, 2026',
    lead: 'Quotations for a window and door fabricator.',
    body: 'The workshop priced aluminium windows by hand, and the maths drifted. This app takes the measurements, applies the same area and rounding rules every time, compares finishes side by side, and prints the quotation, measurement sheet and workshop plan.',
    proof: '139+ automated tests cover the calculations, API, PDFs and interface.',
    tech: 'React, Express, SQLite, PDFKit',
  },
  {
    name: 'Prabhuratna',
    kind: 'Client project, 2026',
    lead: 'The till, stockroom and ledger for a kitchenware shop.',
    body: 'Barcode-first billing with GST invoices, customer credit, purchases, returns, a cashbook and a public storefront. Issued invoices can’t be edited, only cancelled with a credit note, so the books stay honest.',
    proof: 'Billing has an offline queue, so a dropped connection doesn’t stop the counter.',
    tech: 'React, Express, SQLite, JWT roles',
    links: [['Visit the storefront', 'https://prabhuratna.vercel.app']],
  },
  {
    name: 'WhatsApp onboarding',
    kind: 'Multiplus Finserve, 2026',
    lead: 'Opening an account without leaving the chat.',
    body: 'I led the design and built part of an onboarding flow on the WhatsApp Business Cloud API: multi-screen forms inside WhatsApp, exchanging RSA and AES encrypted data with internal Java services.',
    proof: 'Built alongside the Mitra partner platform: referrals, client onboarding and relationship-manager tools.',
    tech: 'Java, Spring Boot, Quarkus, React, MySQL, AWS',
  },
  {
    name: 'Memoir',
    kind: 'Independent product, 2026',
    lead: 'A journal you can ask questions.',
    body: 'Type or speak an entry. GPT-4o writes it up and pulls out the people, places, moods and decisions. Later you can ask “When did I meet Priya?” and get the answer from your own words.',
    proof: 'There’s a demo account on the sign-in page.',
    tech: 'Next.js, TypeScript, PostgreSQL, Prisma, GPT-4o',
    links: [
      ['Open the app', 'https://memoir-hazel-theta.vercel.app'],
      ['Read the code', 'https://github.com/MeeTKapadiA/memoir'],
    ],
  },
];

export const AUTOMATION = [
  {
    title: 'Customer conversations that finish the job',
    body: 'Sign-ups, forms and handoffs inside WhatsApp, connected to the systems you already run.',
    from: 'From the WhatsApp onboarding flow at Multiplus',
  },
  {
    title: 'Paperwork that reads itself',
    body: 'Invoices and scans turned into structured data, with a confidence score so a person checks only the doubtful ones.',
    from: 'From my invoice extractor, built on LayoutLMv3',
    href: 'https://github.com/MeeTKapadiA/invoice-ml-extractor',
  },
  {
    title: 'Answers from your own documents',
    body: 'Ask a question across manuals and long PDFs. It can run entirely offline when the files can’t leave the building.',
    from: 'From PDF Intelligence, an offline RAG system',
    href: 'https://github.com/MeeTKapadiA/pdf-intelligence',
  },
  {
    title: 'The spreadsheet, replaced',
    body: 'Quotes, billing, stock and ledgers moved out of manual work and into one tool the whole team can use.',
    from: 'From Frame & Flow and Prabhuratna',
  },
];

export const EXPERIENCE = [
  ['Oct 2026 – now', 'SAVOmart', 'Bengaluru', 'Technology for retail and supply chain operations, with a focus on warehouse management systems.'],
  ['Aug – Sep 2026', 'Freelance', 'Computer vision and desktop', 'Gem and diamond inspection software: camera, motor and lighting control, automated 360° capture and 3D reconstruction.'],
  ['Jan – Aug 2026', 'Multiplus Finserve', 'Full-stack, fintech', 'Core modules of the Mitra partner platform, a goals calculator for investment projections, and the WhatsApp onboarding flow. Deployed and monitored on AWS.'],
  ['Jun – Jul 2025', 'HKRP Innovations', 'Software engineer intern', 'Real-time power monitoring. Rebuilt a dashboard backend from REST to WebSockets and RabbitMQ on .NET Core.'],
  ['2022 – 2026', 'Symbiosis University of Applied Sciences', 'B.Tech, Computer and Information Sciences', 'CGPA 8.9.'],
];

export const SKILLS = [
  ['AI and automation', 'Business process automation, LLM integration (GPT-4o, Claude), RAG, prompt engineering, document extraction, WhatsApp Business API'],
  ['Backend', 'Java, Quarkus, Spring Boot, Python, FastAPI, C#, .NET Core, Node.js'],
  ['Frontend', 'TypeScript, React, Next.js, Angular'],
  ['Vision and desktop', 'OpenCV, Open3D, PyQt6, Basler cameras, motor and lighting control'],
  ['Data and cloud', 'MySQL, PostgreSQL, MongoDB, SQLite, Supabase, RabbitMQ, AWS (EC2, S3, RDS, CloudWatch)'],
];
