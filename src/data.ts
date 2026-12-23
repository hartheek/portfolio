export type Kind = 'ui' | 'api' | 'data' | 'ai' | 'ext'
export type Node = { id: string; label: string; sub: string; kind: Kind; c: number; r: number; about: string; planned?: boolean }
export type Step = { path: string[]; text: string }
export type Flow = { name: string; steps: Step[] }
export type Project = {
  id: string; name: string; short: string; year: string; status: string
  summary: string; problem: string
  nodes: Node[]; edges?: [string, string][]; flows: Flow[]
  decisions: { title: string; text: string }[]
  stack: string[]; link?: { label: string; href: string }
}

export const kindName: Record<Kind, string> = {
  ui: 'Interface', api: 'Logic', data: 'Storage', ai: 'AI model', ext: 'Outside service',
}

export const projects: Project[] = [
  {
    id: 'guiden', name: 'Guiden', short: 'Guiden', year: '2025 to 2026', status: 'Live, taking pilot schools',
    summary: 'An AI tutor for K–12 classrooms that asks questions instead of giving answers, and shows teachers how each student got there.',
    problem: 'A correct answer tells a teacher very little about understanding. Guiden makes the reasoning itself the thing a student submits, then grades it against the teacher’s own rubric.',
    nodes: [
      { id: 'web', label: 'Next.js app', sub: '4 role-based areas', kind: 'ui', c: 0, r: 1, about: 'Separate areas for students, teachers, parents and admins, with route protection by role.' },
      { id: 'api', label: 'NestJS API', sub: '155 routes', kind: 'api', c: 1, r: 1, about: 'One module per domain: classrooms, assignments, chat, curriculum, analytics, billing, support and more. JWT and Google sign-in.' },
      { id: 'safety', label: 'Safety filter', sub: 'Runs both ways', kind: 'api', c: 2, r: 0, about: 'A keyword classifier covering seven categories, backed by a moderation model. It checks what the student writes and what the tutor replies.' },
      { id: 'limits', label: 'Quota check', sub: 'Per student, per day', kind: 'api', c: 2, r: 1, about: 'Chat, message and assignment limits, checked and incremented in one database transaction so parallel requests can’t slip past.' },
      { id: 'db', label: 'PostgreSQL', sub: '33 Prisma models', kind: 'data', c: 2, r: 2, about: 'Schools, classrooms, submissions, chat history, grades, curriculum progress and learning KPIs.' },
      { id: 'ai', label: 'AI service', sub: 'Provider interface', kind: 'api', c: 3, r: 0, about: 'Tutor, grader, interviewer, curriculum and KPI prompts behind one provider interface, with retry and backoff. The model vendor can be swapped without touching the chat code.' },
      { id: 'llm', label: 'Language model', sub: 'Tutor, grader, voice', kind: 'ai', c: 4, r: 0, about: 'Tutoring runs conversationally. Grading runs at temperature 0 and must return JSON.' },
      { id: 'gc', label: 'Google Classroom', sub: 'Grade export', kind: 'ext', c: 4, r: 1, about: 'One-way export. Grades and feedback arrive as drafts for the teacher to review.' },
      { id: 'files', label: 'Cloud Storage', sub: 'Audio and materials', kind: 'data', c: 4, r: 2, about: 'Speaking-assessment recordings and uploaded class materials.' },
    ],
    edges: [['api', 'files'], ['api', 'gc']],
    flows: [
      { name: 'A student asks for help', steps: [
        { path: ['web', 'api'], text: 'A student sends a message. The API confirms that the chat session belongs to them.' },
        { path: ['api', 'safety'], text: 'The message goes through a keyword filter and a moderation model before anything is stored.' },
        { path: ['safety', 'limits'], text: 'The daily message quota is checked and incremented in one transaction.' },
        { path: ['limits', 'db'], text: 'The message is saved with a sequence number, so the conversation always replays in order.' },
        { path: ['db', 'ai'], text: 'Only the most recent turns go into the prompt. Token cost stays flat however long the chat gets.' },
        { path: ['ai', 'llm'], text: 'The tutor prompt is built for the student’s grade and subject, and tells the model to guide rather than answer.' },
        { path: ['llm', 'ai', 'safety'], text: 'The reply passes the same safety checks. A blocked reply is swapped for a safe redirect.' },
        { path: ['safety', 'api', 'web'], text: 'The student gets a guiding question. The full exchange stays available to the teacher.' },
      ] },
      { name: 'A chat gets graded', steps: [
        { path: ['web', 'api'], text: 'The student submits. The conversation is the submission.' },
        { path: ['api', 'limits', 'db'], text: 'The API marks it submitted and loads the whole conversation in order.' },
        { path: ['db', 'ai'], text: 'The grader prompt combines the teacher’s rubric weights, strictness setting and grade level.' },
        { path: ['ai', 'llm'], text: 'The grader runs at temperature 0 with JSON-only output, to keep scores as repeatable as possible.' },
        { path: ['llm', 'ai', 'db'], text: 'Score, rubric breakdown and written feedback are parsed and saved together in a transaction.' },
      ] },
    ],
    decisions: [
      { title: 'Check the tutor, not just the student', text: 'Children read these replies, so model output gets the same filter as student input.' },
      { title: 'Count hints with a marker', text: 'The tutor tags each guiding question in its output. The backend counts tags to measure independence, with no guesswork over free text.' },
      { title: 'Send only the diagrams a subject needs', text: 'The tutor can draw. Its diagram catalog is split by subject, so a history class doesn’t pay for chemistry instructions on every turn.' },
    ],
    stack: ['TypeScript', 'Next.js', 'NestJS', 'PostgreSQL', 'Prisma', 'Docker', 'OpenAI API', 'GCP Cloud Run', 'Web Speech API', 'JWT and RBAC'],
    link: { label: 'Visit Guiden', href: 'https://guidenfrontend.vercel.app' },
  },
  {
    id: 'donor-platform', name: 'Donor engagement platform', short: 'Donor platform', year: '2026', status: 'In progress: core built, live sync next',
    summary: 'A full-stack dashboard for a nonprofit fundraising team, designed around a CRM API with a strict monthly call limit.',
    problem: 'The team’s records live in a CRM whose API allows 25,000 calls a month and is too slow to sit behind a live dashboard. So the app never calls it while someone is waiting.',
    nodes: [
      { id: 'web', label: 'Next.js app', sub: 'Tabs by role', kind: 'ui', c: 0, r: 1, about: 'Dashboard tabs shown by staff role. Hiding a tab is only cosmetic; the API enforces access.' },
      { id: 'api', label: 'NestJS API', sub: 'Swagger docs', kind: 'api', c: 1, r: 1, about: 'Every route documents its error shape as well as its success shape.' },
      { id: 'guard', label: 'Access guards', sub: 'JWT, then role', kind: 'api', c: 2, r: 0, about: 'The first guard establishes who is asking. The second decides what they may do.' },
      { id: 'db', label: 'PostgreSQL', sub: 'Mirrors the CRM', kind: 'data', c: 3, r: 1, about: 'CRM-owned columns are prefixed and flow one way. Locally owned fields, such as pipeline stage, are never overwritten by a sync.' },
      { id: 'queue', label: 'Redis queue', sub: 'Planned', kind: 'data', c: 2, r: 2, planned: true, about: 'BullMQ will hold sync jobs with retry and backoff.' },
      { id: 'sync', label: 'Weekly sync', sub: 'Planned', kind: 'api', c: 3, r: 2, planned: true, about: 'An incremental job that pulls only records changed since the last run.' },
      { id: 'crm', label: 'SKY API', sub: '25,000 calls a month', kind: 'ext', c: 4, r: 2, about: 'The API for Raiser’s Edge NXT. Touched only by the background job.' },
    ],
    flows: [
      { name: 'Opening the dashboard', steps: [
        { path: ['web', 'api'], text: 'A staff member opens a tab. The request carries a 15-minute access token.' },
        { path: ['api', 'guard'], text: 'One guard checks identity, the next checks role.' },
        { path: ['guard', 'db'], text: 'Everything is read from Postgres, including pre-computed retention status and priority score.' },
        { path: ['db', 'guard', 'api', 'web'], text: 'The dashboard renders without spending a single CRM call.' },
      ] },
      { name: 'The weekly sync (planned)', steps: [
        { path: ['queue', 'sync'], text: 'A scheduled job is picked up from the queue.' },
        { path: ['sync', 'crm'], text: 'It asks only for records changed since the last successful run, in pages.' },
        { path: ['crm', 'sync', 'db'], text: 'New values fill tables the interface already knows how to read. Nothing on the front end changes.' },
      ] },
    ],
    decisions: [
      { title: 'Read from Postgres, always', text: 'One rule that settles the call limit, the latency and what happens when the CRM is down.' },
      { title: 'Rotate and hash refresh tokens', text: 'Each token works once and is stored only as a hash, so a stolen one can be revoked.' },
      { title: 'Keep scoring rules in a table', text: 'Adding a signal to the priority score is a row insert, not a deployment.' },
    ],
    stack: ['TypeScript', 'Next.js', 'NestJS', 'PostgreSQL', 'Prisma', 'Docker', 'Redis', 'SKY API', 'JWT and RBAC'],
  },
  {
    id: 'smart-acknowledge', name: 'Smart Acknowledge', short: 'Smart Acknowledge', year: '2026', status: 'Built for St. Patrick Center',
    summary: 'Turns one CRM export into print-ready Word thank-you letters and matching envelopes, entirely offline.',
    problem: 'Each gift type needs a different letter, and staff were bound to the exact Word templates already in use. Donor data also couldn’t leave the computer.',
    nodes: [
      { id: 'csv', label: 'Gift export', sub: 'One CSV', kind: 'ext', c: 0, r: 1, about: 'Every letter type in one file. The app separates them.' },
      { id: 'parse', label: 'CSV reader', sub: 'Matches columns', kind: 'api', c: 1, r: 1, about: 'Accepts columns in any order and lets staff correct the mapping.' },
      { id: 'rules', label: 'Letter rules', sub: 'Code, amount, history', kind: 'api', c: 2, r: 1, about: 'Picks a letter per gift, flags amount mismatches and lists letters that need a hand signature.' },
      { id: 'store', label: 'IndexedDB', sub: 'History and templates', kind: 'data', c: 2, r: 2, about: 'Remembers finished batches, edited templates and settings, with automatic backup to a folder.' },
      { id: 'tpl', label: 'Word templates', sub: 'Used as they are', kind: 'data', c: 3, r: 0, about: 'The team’s own .docx files, bundled into the app so it works from a double-click.' },
      { id: 'merge', label: 'Merge engine', sub: 'Edits Word XML', kind: 'api', c: 3, r: 1, about: 'Opens the .docx package and fills the merge fields directly, then adds letterhead, signature rules and page breaks.' },
      { id: 'out', label: 'Letters', sub: 'And envelopes, zipped', kind: 'ui', c: 4, r: 1, about: 'Normal Word files, still editable, with envelopes in the same order as the letters.' },
    ],
    flows: [{ name: 'Processing a batch', steps: [
      { path: ['csv', 'parse'], text: 'Staff drop in one export covering every letter type.' },
      { path: ['parse', 'rules'], text: 'Each gift is matched to a letter. Unknown codes are asked about once, then remembered.' },
      { path: ['rules', 'store'], text: 'Batch numbers are compared with history, so nobody gets thanked twice.' },
      { path: ['store', 'rules', 'merge'], text: 'After review and any edits, the approved rows go to the merge engine.' },
      { path: ['tpl', 'merge'], text: 'The original Word template is opened and its merge fields filled in place.' },
      { path: ['merge', 'out'], text: 'Out come letters, matching envelopes and a list of what needs signing by hand.' },
    ] }],
    decisions: [
      { title: 'No server and no install', text: 'It opens from a double-click in the browser. That removed the IT request and kept donor data on the machine.' },
      { title: 'Edit the Word file itself', text: 'Rebuilding the letters in HTML would have been easier, but they wouldn’t have matched the originals.' },
      { title: 'Test every letter type', text: 'A script runs a made-up export through the full engine and checks each output document.' },
    ],
    stack: ['JavaScript', 'IndexedDB', 'OOXML'],
  },
  {
    id: 'giving-analytics', name: 'Giving analytics and forecast', short: 'Giving forecast', year: '2026', status: 'Built for St. Patrick Center',
    summary: 'A fundraising dashboard that projects the year-end total two different ways, using nothing but a folder of CSV files.',
    problem: 'Fundraising is seasonal, so a straight-line projection misleads for most of the year. The team already works in Excel, so the tool had to fit around it.',
    nodes: [
      { id: 'csv', label: 'Gift folder', sub: 'One CSV a month', kind: 'data', c: 0, r: 1, about: 'File names don’t matter. Each gift’s own date decides its week and month.' },
      { id: 'fs', label: 'Folder access', sub: 'Reconnects itself', kind: 'api', c: 1, r: 1, about: 'The browser’s File System Access API reads the folder directly. Nothing is uploaded.' },
      { id: 'model', label: 'Data model', sub: 'Fiscal calendar', kind: 'api', c: 2, r: 1, about: 'Normalizes rows and assigns fiscal year, month and week.' },
      { id: 'rec', label: 'Recurring gifts', sub: 'Detected', kind: 'api', c: 3, r: 0, about: 'Finds the same donor, fund and similar amount repeating about monthly. Staff can override it.' },
      { id: 'fc', label: 'Forecast', sub: 'Two methods', kind: 'api', c: 3, r: 1, about: 'A linear run rate, plus a seasonal projection based on how earlier years were pacing on the same day.' },
      { id: 'ret', label: 'Retention', sub: 'New, kept, lapsed', kind: 'api', c: 3, r: 2, about: 'Compares donors between fiscal years.' },
      { id: 'dash', label: 'Dashboard', sub: 'Charts and reports', kind: 'ui', c: 4, r: 1, about: 'Overview, monthly, weekly, funds, donors, forecast, goals and activity.' },
      { id: 'xlsx', label: 'Goals workbook', sub: 'Excel as database', kind: 'data', c: 4, r: 2, about: 'Edits made in the dashboard save straight back into an .xlsx file.' },
    ],
    edges: [['model', 'rec'], ['model', 'ret'], ['rec', 'dash'], ['ret', 'dash']],
    flows: [{ name: 'Building a forecast', steps: [
      { path: ['csv', 'fs'], text: 'The app reads whatever is in the connected folder.' },
      { path: ['fs', 'model'], text: 'Rows are cleaned and placed on a July to June fiscal calendar.' },
      { path: ['model', 'fc'], text: 'For each past year: what share of its total had arrived by this day? Dividing this year’s total by that share gives one projection.' },
      { path: ['fc', 'dash'], text: 'The median becomes the forecast. The lowest and highest years become the range.' },
      { path: ['dash', 'xlsx'], text: 'Goals and notes entered here are written back to the workbook.' },
    ] }],
    decisions: [
      { title: 'Show a range, not one number', text: 'The spread between past years is the honest measure of how sure the forecast is.' },
      { title: 'Let Excel be the database', text: 'The team can open, check and keep the file without the app.' },
      { title: 'Write down the math', text: 'It ships with a calculation reference, so anyone can check a figure by hand.' },
    ],
    stack: ['JavaScript', 'Excel', 'File System Access API'],
  },
  {
    id: 'reconciliation', name: 'Donation reconciliation', short: 'Reconciliation', year: '2026', status: 'Built for St. Patrick Center',
    summary: 'Compares website donations with the donor database and explains every difference between the two.',
    problem: 'Two systems record the same gifts with different IDs, split amounts and typing errors. A simple lookup reports many differences that aren’t real.',
    nodes: [
      { id: 'a', label: 'Web export', sub: 'CSV', kind: 'ext', c: 0, r: 0, about: 'Donations as the website recorded them.' },
      { id: 'b', label: 'Database export', sub: 'CSV', kind: 'ext', c: 0, r: 2, about: 'The same gifts as entered in the donor database.' },
      { id: 'norm', label: 'Normalizer', sub: 'Dates, amounts, IDs', kind: 'api', c: 1, r: 1, about: 'Puts both files in one shape and sets invalid rows aside for review.' },
      { id: 'p1', label: '1. Exact match', sub: 'ID, date, amount', kind: 'api', c: 2, r: 0, about: 'The strictest rule runs first.' },
      { id: 'p2', label: '2. Loose ID', sub: 'Digits only', kind: 'api', c: 2, r: 1, about: 'Catches IDs that differ only by prefix or punctuation.' },
      { id: 'p3', label: '3. Split gifts', sub: 'Subset sum', kind: 'api', c: 2, r: 2, about: 'Finds a group of rows on one side that adds up to a single row on the other.' },
      { id: 'p4', label: '4. Name match', sub: 'Name, date, amount', kind: 'api', c: 3, r: 2, about: 'A fallback for gifts filed under a different ID scheme.' },
      { id: 'p5', label: '5. Near miss', sub: 'Closest amount', kind: 'api', c: 3, r: 1, about: 'Same donor and date but a different amount: shown as a mismatch, not as two missing gifts.' },
      { id: 'out', label: 'Report', sub: 'Every difference', kind: 'ui', c: 4, r: 1, about: 'Matched, missing from either side, mismatched, split and duplicate rows, each exportable.' },
    ],
    flows: [{ name: 'Five passes, strict to loose', steps: [
      { path: ['a', 'norm'], text: 'Both exports are read in the browser and put into the same shape.' },
      { path: ['b', 'norm', 'p1'], text: 'First pass: identical ID, date and amount.' },
      { path: ['p1', 'p2'], text: 'Whatever is left gets compared on the digits of the ID alone.' },
      { path: ['p2', 'p3'], text: 'Next, can several rows be one gift split across funds? A subset-sum search checks.' },
      { path: ['p3', 'p4'], text: 'Then by name, for records filed under different IDs.' },
      { path: ['p4', 'p5'], text: 'Rows that agree on donor and date but not amount are paired as mismatches.' },
      { path: ['p5', 'out'], text: 'Only what truly has no counterpart is reported as missing.' },
    ] }],
    decisions: [
      { title: 'Strict rules go first', text: 'Each pass sees only what earlier passes couldn’t place, so a loose rule never steals an exact match.' },
      { title: 'Say how each match was made', text: 'Every pair records the rule that found it, so staff know which ones to double-check.' },
      { title: 'Cap the subset search', text: 'It stops at ten items per group. That covers real gift splits and keeps the browser responsive.' },
    ],
    stack: ['JavaScript'],
  },
  {
    id: 'prospector', name: 'Sponsor prospector', short: 'Prospector', year: '2026', status: 'Built for the Vets 5K fundraiser',
    summary: 'Finds local companies likely to sponsor a charity 5K, scores them and drafts a reason to get in touch.',
    problem: 'Sponsor outreach usually starts from last year’s list. This builds a wider one from public data and ranks it by fit.',
    nodes: [
      { id: 'list', label: 'Company list', sub: 'Excel or CSV', kind: 'ext', c: 0, r: 0, about: 'Existing contacts, de-duplicated by normalized name.' },
      { id: 'osm', label: 'OpenStreetMap', sub: 'Local businesses', kind: 'ext', c: 0, r: 1, about: 'Offices, banks and other businesses across the metro area.' },
      { id: 'n990', label: '990 filings', sub: 'Foundation giving', kind: 'ext', c: 0, r: 2, about: 'Public nonprofit filings, used as a signal of giving capacity.' },
      { id: 'imp', label: 'Import scripts', sub: 'Resumable', kind: 'api', c: 1, r: 1, about: 'Safe to stop and re-run. Companies already checked are skipped.' },
      { id: 'db', label: 'PostgreSQL', sub: 'In Docker', kind: 'data', c: 2, r: 1, about: 'Companies, giving records, scores and outreach notes.' },
      { id: 'llm', label: 'Website reader', sub: 'Structured output', kind: 'ai', c: 2, r: 0, about: 'Reads a company homepage and returns sector, causes and an outreach angle in a strict schema.' },
      { id: 'score', label: 'Scoring', sub: '6 dimensions', kind: 'api', c: 3, r: 1, about: 'Capacity, precedent, alignment, location, relationship and event fit.' },
      { id: 'web', label: 'Next.js app', sub: 'Ranked list', kind: 'ui', c: 4, r: 1, about: 'Ranked companies with an explanation, a suggested ask and export.' },
    ],
    edges: [['list', 'imp']],
    flows: [{ name: 'From public data to a ranked list', steps: [
      { path: ['osm', 'imp'], text: 'Local businesses are pulled by map area and merged with the existing list.' },
      { path: ['n990', 'imp', 'db'], text: 'Each company is matched to a foundation’s public filings where one exists.' },
      { path: ['db', 'llm'], text: 'A model reads each company’s homepage for causes it supports and past giving.' },
      { path: ['llm', 'db', 'score'], text: 'Six scores are calculated and stored, along with how much evidence backs them.' },
      { path: ['score', 'web'], text: 'Thin evidence means “unscored” rather than a low score.' },
    ] }],
    decisions: [
      { title: 'Lock the sector to a list', text: 'As free text, one buzzword-heavy homepage sent the model into an 80,000-character loop. A fixed list makes that impossible.' },
      { title: 'One set of scores, two weightings', text: 'An event sponsor and a major donor need different things. The view switches weights without re-scoring.' },
      { title: 'Filter out other nonprofits', text: 'Map data put peer charities at the top because their program spending looked like giving capacity.' },
    ],
    stack: ['TypeScript', 'Next.js', 'PostgreSQL', 'Prisma', 'Docker', 'OpenAI API'],
  },
  {
    id: 'crm-pipeline', name: 'CRM reporting pipeline', short: 'CRM pipeline', year: '2026', status: 'Script and offline dashboard',
    summary: 'Scheduled Python scripts that move Raiser’s Edge NXT records into Power BI and a dashboard file anyone can open from a shared drive.',
    problem: 'Colleagues needed current numbers without CRM logins, a server or new licenses.',
    nodes: [
      { id: 'cron', label: 'Scheduler', sub: 'cron or Windows', kind: 'ext', c: 0, r: 1, about: 'Runs the script unattended.' },
      { id: 'crm', label: 'SKY API', sub: 'OAuth 2.0', kind: 'ext', c: 1, r: 0, about: 'Constituents, gifts, actions and opportunities, read page by page.' },
      { id: 'py', label: 'Python sync', sub: 'Pages and flattens', kind: 'api', c: 1, r: 1, about: 'Handles paging and rate limits, and turns nested records into flat tables.' },
      { id: 'tok', label: 'Token file', sub: 'Rotates each run', kind: 'data', c: 1, r: 2, about: 'Each run saves the newest refresh token, so sign-in is a one-time step.' },
      { id: 'csv', label: 'Flat CSVs', sub: '9 tables and a log', kind: 'data', c: 2, r: 0, about: 'One row per record, with gift splits in a table of their own.' },
      { id: 'html', label: 'Dashboard file', sub: 'Data baked in', kind: 'data', c: 2, r: 2, about: 'A single HTML file with data, charts and styling inside.' },
      { id: 'pbi', label: 'Power BI', sub: 'Reports', kind: 'ui', c: 3, r: 0, about: 'Reads the CSVs directly.' },
      { id: 'team', label: 'Shared drive', sub: 'Any browser', kind: 'ui', c: 3, r: 2, about: 'Opens offline. It shows data as of the last successful sync.' },
    ],
    flows: [{ name: 'A scheduled refresh', steps: [
      { path: ['cron', 'py'], text: 'The scheduler starts the script.' },
      { path: ['tok', 'py'], text: 'It trades the saved refresh token for a new one and stores the replacement.' },
      { path: ['py', 'crm'], text: 'Records are requested page by page. A full export usually takes under 50 calls.' },
      { path: ['crm', 'py', 'csv'], text: 'Nested fields are flattened into plain tables with a fiscal-year column.' },
      { path: ['csv', 'pbi'], text: 'Power BI picks up the refreshed files.' },
      { path: ['py', 'html', 'team'], text: 'The companion script writes a self-contained dashboard to the shared drive.' },
    ] }],
    decisions: [
      { title: 'Put the data inside the page', text: 'With everything in one file there is no server to run and nothing to log in to.' },
      { title: 'Split gifts get their own table', text: 'Fund and campaign live on the split, so totals by fund come out right.' },
    ],
    stack: ['Python', 'SKY API', 'Power BI', 'OAuth 2.0'],
  },
  {
    id: 'orders', name: 'Distributed order management', short: 'Order system', year: '2022', status: 'Personal project',
    summary: 'A microservices order system where creation, payment and inventory talk through events instead of calling each other.',
    problem: 'Built to practice what goes wrong in distributed systems: partial failure, retries and work that finishes out of order.',
    nodes: [
      { id: 'client', label: 'Client', sub: 'Places an order', kind: 'ui', c: 0, r: 1, about: 'Starts the flow with a single request.' },
      { id: 'order', label: 'Order service', sub: 'Spring Boot', kind: 'api', c: 1, r: 1, about: 'Accepts the order and publishes an event.' },
      { id: 'redis', label: 'Redis', sub: 'Cache', kind: 'data', c: 1, r: 0, about: 'Caches hot reads.' },
      { id: 'kafka', label: 'Kafka', sub: 'Event topics', kind: 'ext', c: 2, r: 1, about: 'Carries order, payment and inventory events between services.' },
      { id: 'pay', label: 'Payment service', sub: 'Consumer', kind: 'api', c: 3, r: 0, about: 'Reacts to new orders at its own pace.' },
      { id: 'inv', label: 'Inventory service', sub: 'Consumer', kind: 'api', c: 3, r: 2, about: 'Reserves stock from the same event stream.' },
      { id: 'rds', label: 'AWS RDS', sub: 'Durable state', kind: 'data', c: 4, r: 1, about: 'Relational storage for the services.' },
    ],
    edges: [['order', 'redis']],
    flows: [{ name: 'An order is placed', steps: [
      { path: ['client', 'order'], text: 'A request creates an order and returns without waiting for the rest.' },
      { path: ['order', 'kafka'], text: 'The order service publishes an event to a Kafka topic.' },
      { path: ['kafka', 'pay'], text: 'Payment consumes the event independently.' },
      { path: ['kafka', 'inv'], text: 'Inventory consumes the same event. If it is down, the event waits.' },
      { path: ['inv', 'rds'], text: 'Each service writes its own result to durable storage.' },
    ] }],
    decisions: [
      { title: 'Events over direct calls', text: 'One slow service doesn’t hold up the others.' },
      { title: 'Containers throughout', text: 'Each service ships as a Docker image, so it runs the same way locally and on AWS.' },
    ],
    stack: ['Java', 'Spring Boot', 'Kafka', 'Redis', 'Docker', 'AWS'],
  },
  {
    id: 'alerts', name: 'Risk notification dashboard', short: 'Risk alerts', year: '2021', status: 'Personal project',
    summary: 'A live alert screen: events go into Kafka and appear in the browser over WebSockets.',
    problem: 'Polling makes alerts late and wastes requests. This pushes each alert as it happens and puts urgent ones first.',
    nodes: [
      { id: 'src', label: 'Risk events', sub: 'Simulated', kind: 'ext', c: 0, r: 1, about: 'The incoming stream of risk events.' },
      { id: 'prod', label: 'Producer', sub: 'Spring Boot', kind: 'api', c: 1, r: 1, about: 'Publishes each event to a topic.' },
      { id: 'kafka', label: 'Kafka', sub: 'Priority and retry', kind: 'ext', c: 2, r: 1, about: 'Holds events until they have been processed.' },
      { id: 'ws', label: 'WebSocket feed', sub: 'Push, not poll', kind: 'api', c: 3, r: 1, about: 'Keeps one open connection per browser.' },
      { id: 'ui', label: 'React dashboard', sub: 'Alerts and charts', kind: 'ui', c: 4, r: 1, about: 'Shows alerts at once, with lightweight charts.' },
    ],
    flows: [{ name: 'An alert reaches the screen', steps: [
      { path: ['src', 'prod'], text: 'A risk event arrives.' },
      { path: ['prod', 'kafka'], text: 'The producer publishes it with a priority.' },
      { path: ['kafka', 'ws'], text: 'A consumer picks it up. Failures are retried.' },
      { path: ['ws', 'ui'], text: 'The open socket delivers it to the dashboard without a page refresh.' },
    ] }],
    decisions: [
      { title: 'One open socket', text: 'It removes polling delay and repeated connection setup.' },
      { title: 'Urgent first', text: 'Prioritization keeps a burst of minor events from burying a serious one.' },
    ],
    stack: ['Java', 'Spring Boot', 'Kafka', 'React', 'WebSockets'],
  },
]

export const more = [
  { name: 'Donor retention dashboard', text: 'Multi-year view of new, kept and lapsed donors, read from a local folder.', tech: 'JavaScript' },
  { name: 'Fundraising goal tracker', text: 'A 52-week goal planner that saves back into the team’s Excel file.', tech: 'JavaScript, Excel' },
  { name: 'ThoughtMatch', text: 'Grades by meaning, comparing a student’s answer with the teacher’s rather than matching words.', tech: 'NestJS, Next.js, OpenAI API' },
  { name: 'ClassPresence', text: 'Attendance check-in that uses location, IP address and device fingerprint to catch duplicates.', tech: 'Node.js, React, PostgreSQL' },
  { name: 'CareerAlign', text: 'Campus recruiting platform where students keep profiles and employers search them.', tech: 'Express, GraphQL, PostgreSQL' },
  { name: 'Healthcare access dashboard', text: 'Encounters, coverage and cost trends across California, from synthetic patient data.', tech: 'Next.js, NestJS, PostgreSQL' },
  { name: 'DriftWatch', text: 'Early prototype: NestJS middleware that logs when an API response changes shape.', tech: 'NestJS, OpenAPI' },
]

export type Unit = { t: string; d: string }
export type Role = {
  id: string; org: string; short: string; place: string; when: string
  figures: [string, string][]; units: Unit[]; stack: string[]
  map: Pick<Project, 'name' | 'nodes' | 'edges' | 'flows'>
}

export const roles: Role[] = [
  {
    id: 'spc', org: 'St. Patrick Center', short: 'St. Patrick Center', place: 'St. Louis, MO', when: 'June 2026 to present',
    figures: [['50+', 'staff served'], ['15+', 'hours saved weekly'], ['1,200+', 'companies profiled']],
    units: [
      { t: 'PostgreSQL reporting database', d: 'Designed and own it. Fed from Raiser’s Edge NXT through the SKY API with OAuth 2.0, plus recurring CSV and Excel exports.' },
      { t: 'Ingestion pipelines', d: 'Schema auto-mapping, validation and time-period rollups. Reporting turnaround went from days to minutes.' },
      { t: 'Full-stack staff applications', d: 'KPI views, multi-year trends, filtered exports and PDF reports on donor and program data.' },
      { t: 'Power BI delivery', d: 'Dashboards for more than 50 leadership and program staff, replacing hand-assembled spreadsheets.' },
      { t: 'Record matching', d: 'Reconciles constituents by unique ID and normalized name, then routes likely duplicates to staff for review.' },
      { t: 'AI prospect enrichment', d: 'Profiles and ranks more than 1,200 St. Louis companies for the Vets 5K fundraiser.' },
      { t: 'Rule-based segmentation', d: 'Turns multi-year activity into prioritized follow-up lists with measurable outcomes.' },
      { t: 'System of record and data standards', d: 'Administer Raiser’s Edge NXT, keep constituent data in-house and train non-technical staff.' },
    ],
    stack: ['PostgreSQL', 'SKY API', 'OAuth 2.0', 'Power BI', 'Docker', 'Excel'],
    map: { name: 'St. Patrick Center data platform', nodes: [
      { id: 're', label: 'Raiser’s Edge NXT', sub: 'System of record', kind: 'ext', c: 0, r: 0, about: 'Donor and constituent records, which I administer.' },
      { id: 'xl', label: 'CSV and Excel', sub: 'Recurring exports', kind: 'ext', c: 0, r: 2, about: 'Scheduled files from other sources.' },
      { id: 'sky', label: 'SKY API', sub: 'OAuth 2.0', kind: 'ext', c: 1, r: 0, about: 'Authorized access to Raiser’s Edge NXT data.' },
      { id: 'ing', label: 'Ingestion', sub: 'Map and validate', kind: 'api', c: 2, r: 1, about: 'Matches columns to the schema, validates rows and rolls up time periods.' },
      { id: 'match', label: 'Record matching', sub: 'ID, then name', kind: 'api', c: 3, r: 0, about: 'Finds likely duplicates and sends them to a person to decide.' },
      { id: 'pg', label: 'PostgreSQL', sub: 'Reporting database', kind: 'data', c: 3, r: 1, about: 'The one place reports read from.' },
      { id: 'app', label: 'Web apps', sub: 'KPIs and PDFs', kind: 'ui', c: 4, r: 0, about: 'KPI views, trends, filtered exports and PDF reports.' },
      { id: 'bi', label: 'Power BI', sub: '50+ staff', kind: 'ui', c: 4, r: 2, about: 'Dashboards for leadership and program staff.' },
    ], flows: [{ name: 'From source to report', steps: [
      { path: ['re', 'sky'], text: 'Records leave the system of record through an authorized API.' },
      { path: ['sky', 'ing'], text: 'The pipeline maps incoming fields to the schema automatically.' },
      { path: ['xl', 'ing'], text: 'Spreadsheet exports go through the same validation.' },
      { path: ['ing', 'pg'], text: 'Clean rows and time-period rollups land in PostgreSQL.' },
      { path: ['pg', 'match'], text: 'Likely duplicates are flagged for staff review.' },
      { path: ['pg', 'app'], text: 'Staff applications read the prepared data.' },
      { path: ['pg', 'bi'], text: 'Power BI reads from the same source, so the numbers agree.' },
    ] }] },
  },
  {
    id: 'cck', org: 'Color Coded Kids', short: 'Color Coded Kids', place: 'Missouri', when: 'June 2025 to present',
    figures: [['100+', 'active users'], ['4', 'access tiers'], ['33', 'database models']],
    units: [
      { t: 'Multi-tenant backend on Cloud Run', d: 'Led backend engineering for the AI learning platform, containerized and running on GCP Cloud Run.' },
      { t: 'Generated learning activities', d: 'OpenAI models turn a teacher’s lesson details into self-contained interactive activities.' },
      { t: 'Voice tutoring', d: 'Real-time spoken sessions using the Web Speech API with AI tutor personas.' },
      { t: 'Provider-independent model layer', d: 'Tutor and grader code depends on an interface, not on one model vendor.' },
      { t: 'Four-tier access control', d: 'Student, teacher, parent and admin roles enforced with NestJS guards and custom decorators.' },
      { t: 'Observability', d: 'Structured logs and Cloud Monitoring alerts on error rate, latency and restarts.' },
      { t: 'Relational schema', d: 'Tables, relationships and migrations in Prisma and PostgreSQL.' },
    ],
    stack: ['TypeScript', 'NestJS', 'PostgreSQL', 'Prisma', 'OpenAI API', 'GCP Cloud Run', 'Web Speech API', 'Docker', 'JWT and RBAC', 'Cloud Monitoring'],
    map: { name: 'Guiden on Cloud Run', nodes: [
      { id: 'web', label: 'Next.js app', sub: '4 roles', kind: 'ui', c: 0, r: 1, about: 'Student, teacher, parent and admin areas.' },
      { id: 'speech', label: 'Web Speech API', sub: 'In the browser', kind: 'ext', c: 0, r: 0, about: 'Speech recognition without sending a live audio stream to the server.' },
      { id: 'run', label: 'Cloud Run', sub: 'NestJS container', kind: 'api', c: 1, r: 1, about: 'The container applies database migrations on start, then serves the API.' },
      { id: 'guard', label: 'Guards', sub: 'Four-tier RBAC', kind: 'api', c: 2, r: 1, about: 'Checks identity and role before any handler runs.' },
      { id: 'mon', label: 'Cloud Monitoring', sub: 'Logs and alerts', kind: 'ext', c: 1, r: 2, about: 'Error rate, latency and restart alerts.' },
      { id: 'ai', label: 'Model interface', sub: 'OpenAI API', kind: 'ai', c: 3, r: 0, about: 'One interface for tutoring, grading and activity generation.' },
      { id: 'pg', label: 'PostgreSQL', sub: 'Prisma schema', kind: 'data', c: 3, r: 2, about: 'Tenants, classrooms, chats and grades.' },
    ], flows: [{ name: 'A spoken question', steps: [
      { path: ['speech', 'web'], text: 'The browser turns the student’s speech into text.' },
      { path: ['web', 'run'], text: 'The request reaches a container on Cloud Run.' },
      { path: ['run', 'guard'], text: 'Guards check who is asking and what that role may do.' },
      { path: ['guard', 'ai'], text: 'The tutor persona replies through the model interface.' },
      { path: ['guard', 'pg'], text: 'The exchange is stored for the teacher.' },
      { path: ['run', 'mon'], text: 'Structured logs feed latency and error alerts.' },
    ] }] },
  },
  {
    id: 'amniscient', org: 'Amniscient', short: 'Amniscient', place: 'Missouri', when: 'June 2024 to December 2025',
    figures: [['1M+', 'transactions a day'], ['500K+', 'accounts secured'], ['25%', 'lower cloud cost']],
    units: [
      { t: 'Claims and eligibility microservices', d: 'Spring Boot and REST services supporting more than a million real-time healthcare transactions a day.' },
      { t: 'OAuth 2.0 and Spring Security', d: 'Secured internal applications covering more than 500,000 provider and member accounts.' },
      { t: 'Migration to AWS', d: 'Moved legacy claims and enrollment modules: reliability up 40%, infrastructure cost down 25%.' },
      { t: 'S3 storage layers', d: 'Medical records and eligibility files, with retrieval latency down 25%.' },
      { t: 'Spring Batch ETL', d: 'Nightly reconciliation jobs finish 30% faster.' },
      { t: 'React and Redux applications', d: 'Single-page member, provider and coverage views for operations teams.' },
      { t: 'MongoDB metadata store', d: 'High-volume provider and member metadata with a schema that can change.' },
      { t: 'Terraform and Jenkins', d: 'Repeatable environments with 30% fewer configuration errors, and 20% shorter release cycles.' },
    ],
    stack: ['Java', 'Spring Boot', 'React', 'AWS', 'MongoDB', 'OAuth 2.0', 'Terraform', 'Jenkins'],
    map: { name: 'Healthcare claims platform', nodes: [
      { id: 'spa', label: 'React apps', sub: 'Redux state', kind: 'ui', c: 0, r: 1, about: 'Member, provider and coverage views.' },
      { id: 'sec', label: 'Spring Security', sub: 'OAuth 2.0', kind: 'api', c: 1, r: 1, about: 'Every request is authorized before it reaches a service.' },
      { id: 'claims', label: 'Claims service', sub: 'Spring Boot', kind: 'api', c: 2, r: 0, about: 'REST microservice for claims.' },
      { id: 'elig', label: 'Eligibility service', sub: 'Spring Boot', kind: 'api', c: 2, r: 2, about: 'REST microservice for coverage checks.' },
      { id: 'batch', label: 'Spring Batch', sub: 'Nightly ETL', kind: 'api', c: 3, r: 0, about: 'Reconciliation for downstream reporting.' },
      { id: 's3', label: 'AWS S3', sub: 'Records and files', kind: 'data', c: 3, r: 1, about: 'Medical records and eligibility artifacts.' },
      { id: 'mongo', label: 'MongoDB', sub: 'Metadata', kind: 'data', c: 3, r: 2, about: 'Provider and member metadata.' },
    ], flows: [{ name: 'An eligibility check', steps: [
      { path: ['spa', 'sec'], text: 'An operations user opens a coverage view.' },
      { path: ['sec', 'elig'], text: 'The OAuth 2.0 token is verified, then the eligibility service takes over.' },
      { path: ['elig', 'mongo'], text: 'Member metadata is read from MongoDB.' },
      { path: ['elig', 's3'], text: 'Supporting documents come from S3.' },
    ] }, { name: 'A claim is processed', steps: [
      { path: ['spa', 'sec', 'claims'], text: 'An authorized request reaches the claims service.' },
      { path: ['claims', 's3'], text: 'Claim artifacts are stored in S3.' },
      { path: ['claims', 'batch'], text: 'Spring Batch reconciles the day’s claims overnight.' },
    ] }] },
  },
  {
    id: 'bosch', org: 'Robert Bosch', short: 'Robert Bosch', place: 'India', when: 'June 2022 to August 2023',
    figures: [['80%+', 'test coverage'], ['25%', 'faster queries'], ['20%', 'lower MTTR']],
    units: [
      { t: 'Enterprise Java applications', d: 'Java 8, J2EE, Struts and Spring MVC, with scheduling, caching and indexing work that cut query time by 25%.' },
      { t: 'SOAP web services', d: 'Secure data exchange across financial and insurance systems, staying compatible with legacy platforms.' },
      { t: 'Hibernate and Oracle SQL', d: 'Data access layers and query tuning that raised transaction throughput by 25%.' },
      { t: 'ELK logging and monitoring', d: 'Log4j and ELK pipelines that cut time to resolve production incidents by 20%.' },
      { t: 'Automated testing', d: 'JUnit, Mockito and Selenium suites with more than 80% coverage.' },
      { t: 'Monolith to microservices', d: 'Helped move modules to REST services that deploy separately.' },
      { t: 'Angular components', d: 'Reusable interface modules with 20% lower rendering latency.' },
    ],
    stack: ['Java', 'Spring MVC', 'Angular', 'Oracle', 'ELK', 'Selenium'],
    map: { name: 'Enterprise Java system', nodes: [
      { id: 'ng', label: 'Angular UI', sub: 'Servicing screens', kind: 'ui', c: 0, r: 0, about: 'Modular interface components.' },
      { id: 'ext', label: 'Partner systems', sub: 'Finance, insurance', kind: 'ext', c: 0, r: 2, about: 'External and legacy platforms.' },
      { id: 'mvc', label: 'Spring MVC', sub: 'Java 8', kind: 'api', c: 1, r: 0, about: 'Application layer with caching and scheduling.' },
      { id: 'soap', label: 'SOAP services', sub: 'Data exchange', kind: 'api', c: 1, r: 2, about: 'Backward-compatible service contracts.' },
      { id: 'hib', label: 'Hibernate', sub: 'Data access', kind: 'api', c: 2, r: 1, about: 'Mapped entities and tuned queries.' },
      { id: 'ora', label: 'Oracle', sub: 'Indexed SQL', kind: 'data', c: 3, r: 1, about: 'The relational store.' },
      { id: 'elk', label: 'ELK stack', sub: 'Logs and search', kind: 'ext', c: 3, r: 0, about: 'Central logging for production incidents.' },
    ], flows: [{ name: 'A partner request', steps: [
      { path: ['ext', 'soap'], text: 'A partner system calls a SOAP endpoint.' },
      { path: ['soap', 'hib'], text: 'The service uses the shared data access layer.' },
      { path: ['hib', 'ora'], text: 'A tuned, indexed query runs in Oracle.' },
      { path: ['ng', 'mvc', 'hib'], text: 'Staff screens reach the same data through Spring MVC.' },
      { path: ['mvc', 'elk'], text: 'Application logs go to ELK, where incidents are traced.' },
    ] }] },
  },
]

export const education = [
  { school: 'Saint Louis University', degree: 'Master of Science, Information Systems and Technology', note: 'Software engineering, distributed systems, cloud computing, database design' },
  { school: 'JNTUH', degree: 'Bachelor of Technology, Information Technology', note: '' },
]

/** Tools by the layer they work at. Where each was used comes from the stacks above. */
export const layers: { name: string; tools: string[] }[] = [
  { name: 'Interface', tools: ['Next.js', 'React', 'Angular', 'Power BI', 'Web Speech API'] },
  { name: 'Services', tools: ['TypeScript', 'NestJS', 'Java', 'Spring Boot', 'Spring MVC', 'Python', 'JavaScript'] },
  { name: 'Security', tools: ['OAuth 2.0', 'JWT and RBAC'] },
  { name: 'Transport', tools: ['Kafka', 'WebSockets', 'SKY API'] },
  { name: 'AI', tools: ['OpenAI API'] },
  { name: 'Data', tools: ['PostgreSQL', 'Prisma', 'MongoDB', 'Oracle', 'Redis', 'IndexedDB', 'Excel'] },
  { name: 'Cloud and delivery', tools: ['GCP Cloud Run', 'AWS', 'Docker', 'Terraform', 'Jenkins'] },
  { name: 'Observability', tools: ['Cloud Monitoring', 'ELK', 'Selenium'] },
]

/**
 * Badges and certificates. Add one object per badge and the section appears by itself.
 * { title: 'Course name', issuer: 'Anthropic', date: 'December 2026', href: 'https://…', image: './badges/name.png' }
 */
export const badges: { title: string; issuer: string; date: string; href: string; image?: string }[] = []
