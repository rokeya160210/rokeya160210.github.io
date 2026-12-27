import type { Bucket, ListTable, Singleton } from '../lib/types';

/** One description per kind of content. Lists and forms are generated from these. */
export interface Field {
  name: string; label: string; hint?: string; required?: boolean; max?: number; half?: boolean;
  type: 'text' | 'textarea' | 'number' | 'url' | 'email' | 'doi' | 'select' | 'tags' | 'checkbox' | 'links' | 'publications' | 'category' | 'image' | 'document';
  options?: readonly string[]; default?: unknown; bucket?: Bucket; rows?: number; min?: number; maxValue?: number;
}
export interface Entity {
  table: ListTable; path: string; one: string; many: string; title: (r: any) => string; detail?: (r: any) => string;
  fields: Field[]; filters?: { name: string; label: string }[]; newFirst?: boolean; orderHint?: string;
}

const text = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'text', max: 200, ...extra });
const long = (name: string, label: string, extra: Partial<Field> = {}): Field => ({ name, label, type: 'textarea', max: 5000, rows: 5, ...extra });
const bullets = 'Leave a blank line between paragraphs. Start a line with "- " for a bullet.';
const join = (...xs: unknown[]) => xs.filter(Boolean).join(' · ');
const dates = (r: any) => [r.start_date, r.is_current ? 'Present' : r.end_date].filter(Boolean).join(' – ');
const start = text('start_date', 'Start', { max: 40, half: true, hint: 'For example "July 2024" or "2022".' });
const end = text('end_date', 'End', { max: 40, half: true });

export const entities: Entity[] = [
  {
    table: 'publications', path: 'publications', one: 'publication', many: 'Publications', newFirst: true,
    orderHint: 'The website shows featured papers first, then newest. This order decides between papers of the same year.',
    title: (r) => r.title, detail: (r) => join(r.year, r.status, r.type),
    filters: [{ name: 'year', label: 'Year' }, { name: 'type', label: 'Type' }, { name: 'status', label: 'Status' }],
    fields: [
      long('title', 'Title', { required: true, max: 500, rows: 2 }),
      long('authors', 'Authors', { required: true, max: 2000, rows: 2, hint: 'In the published order, separated by commas.' }),
      text('venue', 'Journal or conference', { max: 500 }),
      text('details', 'Volume, issue, pages', { max: 300, hint: 'For example "vol. 10, no. 9, pp. 1–7".' }),
      { name: 'year', label: 'Year', type: 'number', min: 1950, maxValue: 2100, half: true },
      { name: 'type', label: 'Type', type: 'select', half: true, default: 'Conference paper', options: ['Journal article', 'Conference paper', 'Workshop paper', 'Extended abstract', 'Poster', 'Book chapter', 'Book', 'Thesis', 'Preprint', 'Other'] },
      { name: 'status', label: 'Status', type: 'select', half: true, default: 'Published', options: ['Published', 'Accepted', 'Presented', 'Submitted', 'Under Review'] },
      { name: 'doi', label: 'DOI', type: 'doi', half: true, hint: 'For example 10.1145/3555132. A pasted doi.org link also works.' },
      { name: 'url', label: 'Publication link', type: 'url' },
      { name: 'pdf_path', label: 'PDF', type: 'document', bucket: 'publication-pdfs', hint: 'Only upload a version you are allowed to share.' },
      long('abstract', 'Abstract', { max: 10000 }),
      long('citation', 'Citation text', { max: 4000, rows: 3, hint: 'Leave empty to build it from the fields above.' }),
      text('indexing', 'Indexed in', { max: 300, half: true, hint: 'For example "Scopus".' }),
      { name: 'cited_by', label: 'Cited by', type: 'number', min: 0, half: true },
      { name: 'is_featured', label: 'Feature this publication', type: 'checkbox', default: false },
    ],
  },
  {
    table: 'research_projects', path: 'projects', one: 'research project', many: 'Research projects', newFirst: true,
    title: (r) => r.title, detail: (r) => join(r.status, dates(r)), filters: [{ name: 'status', label: 'Status' }],
    fields: [
      long('title', 'Title', { required: true, max: 400, rows: 2 }),
      { name: 'status', label: 'Status', type: 'select', options: ['Ongoing', 'Completed', 'Planned'], default: 'Ongoing' },
      start, end,
      long('description', 'Description', { max: 8000, hint: bullets }), long('objectives', 'Objectives', { hint: bullets }), long('methodology', 'Methodology', { hint: bullets }),
      { name: 'technologies', label: 'Technologies', type: 'tags', default: [], hint: 'Separate with commas.' },
      { name: 'publication_ids', label: 'Related publications', type: 'publications', default: [] },
      { name: 'links', label: 'Datasets and links', type: 'links', default: [] },
      { name: 'image_path', label: 'Image', type: 'image', bucket: 'project-images' },
    ],
  },
  {
    table: 'experiences', path: 'experience', one: 'position', many: 'Professional experience', newFirst: true, title: (r) => r.title, detail: (r) => join(r.organization, dates(r)),
    fields: [
      text('title', 'Position', { required: true }), text('organization', 'Organization', { required: true, max: 300 }),
      { name: 'organization_url', label: 'Organization website', type: 'url' }, text('department', 'Department', { half: true }), text('location', 'Location', { half: true }),
      start, end, { name: 'is_current', label: 'This is a current position', type: 'checkbox', default: false }, long('description', 'Responsibilities', { hint: bullets, rows: 8 }),
    ],
  },
  {
    table: 'education', path: 'education', one: 'qualification', many: 'Education', newFirst: true, title: (r) => r.degree, detail: (r) => join(r.institution, dates(r)),
    fields: [
      text('degree', 'Degree or certificate', { required: true }), text('institution', 'Institution', { max: 300 }), { name: 'institution_url', label: 'Institution website', type: 'url' },
      text('location', 'Location', { half: true }), text('result', 'Result', { half: true, max: 120, hint: 'For example "CGPA 3.60 out of 4.00".' }), start, end,
      long('thesis', 'Thesis title', { max: 600, rows: 2 }), long('description', 'More details', { hint: bullets }),
    ],
  },
  {
    table: 'skills', path: 'skills', one: 'skill', many: 'Skills', title: (r) => r.name, filters: [{ name: 'category_id', label: 'Category' }],
    fields: [text('name', 'Skill', { required: true, max: 120 }), { name: 'category_id', label: 'Category', type: 'category', required: true }],
  },
  { table: 'skill_categories', path: 'skill-categories', one: 'skill category', many: 'Skill categories', title: (r) => r.name, fields: [text('name', 'Category name', { required: true, max: 120, hint: 'A category appears on the website once it has a skill.' })] },
  {
    table: 'teaching_experience', path: 'teaching', one: 'teaching item', many: 'Teaching experience', title: (r) => r.title, detail: (r) => join(r.kind, r.course_code, r.term), filters: [{ name: 'kind', label: 'Kind' }],
    fields: [
      text('title', 'Course or activity', { required: true, max: 300 }),
      { name: 'kind', label: 'Kind', type: 'select', default: 'Theory and lab course', options: ['Theory and lab course', 'Theory course', 'Laboratory course', 'Advising and mentoring', 'Teaching activity'] },
      text('course_code', 'Course code', { half: true, max: 40 }), text('term', 'Term', { half: true, max: 120 }), text('level', 'Level or program', { half: true, max: 160 }), text('institution', 'Institution', { half: true, max: 300 }),
      long('description', 'Description', { hint: bullets }), { name: 'url', label: 'Course link', type: 'url' },
    ],
  },
  {
    table: 'achievements', path: 'achievements', one: 'achievement', many: 'Honors and achievements', newFirst: true, title: (r) => r.title, detail: (r) => join(r.year, r.issuer),
    fields: [
      long('title', 'Title', { required: true, max: 400, rows: 2 }), text('year', 'Year', { half: true, max: 40 }), text('issuer', 'Given by', { half: true, max: 300 }), long('description', 'Description', { hint: bullets }),
      { name: 'certificate_path', label: 'Certificate', type: 'document', bucket: 'achievement-certificates' },
    ],
  },
  {
    table: 'training_workshops', path: 'training', one: 'training or workshop', many: 'Training and workshops', newFirst: true, title: (r) => r.title, detail: (r) => join(r.date, r.organizer),
    fields: [
      long('title', 'Name', { required: true, max: 400, rows: 2 }), text('organizer', 'Organizer', { max: 300 }), text('date', 'Date', { half: true, max: 80 }), text('location', 'Location', { half: true }), long('description', 'Description', { hint: bullets }),
      { name: 'certificate_path', label: 'Certificate', type: 'document', bucket: 'training-certificates' },
    ],
  },
  { table: 'research_interests', path: 'interests', one: 'research interest', many: 'Research interests', title: (r) => r.name, fields: [text('name', 'Interest', { required: true, max: 120 }), long('description', 'Description', { max: 1000, rows: 3 })] },
  {
    table: 'academic_links', path: 'links', one: 'profile link', many: 'Academic profile links', title: (r) => r.label || r.platform, detail: (r) => r.url,
    fields: [
      { name: 'platform', label: 'Platform', type: 'select', default: 'ORCID', options: ['Google Scholar', 'ORCID', 'ResearchGate', 'LinkedIn', 'GitHub', 'Scopus', 'Web of Science', 'DBLP', 'University profile', 'Facebook', 'X', 'YouTube', 'Website'] },
      { name: 'url', label: 'Link', type: 'url', required: true }, text('label', 'Text to show instead of the platform name', { max: 80 }),
    ],
  },
  {
    table: 'academic_references', path: 'references', one: 'reference', many: 'Academic references', title: (r) => r.name, detail: (r) => join(r.position, r.organization),
    orderHint: 'Visitors see these only while "Academic references" is switched on under Page sections. Ask referees before publishing their contact details.',
    fields: [text('name', 'Name', { required: true, max: 160 }), text('position', 'Position'), text('organization', 'Organization', { max: 300 }), { name: 'email', label: 'Email', type: 'email', half: true }, text('phone', 'Phone', { half: true, max: 60 })],
  },
  {
    table: 'site_sections', path: 'sections', one: 'section', many: 'Page sections', title: (r) => r.title, detail: (r) => (r.kind === 'custom' ? 'Your own section' : ''),
    orderHint: 'This is the order of the website. A section with nothing in it stays off the website.',
    fields: [
      text('title', 'Heading', { required: true, max: 120 }), text('nav_label', 'Short name for the menu', { max: 40 }), text('subtitle', 'Line under the heading', { max: 400 }), long('body', 'Text', { max: 20000, rows: 8, hint: bullets }),
      { name: 'show_in_nav', label: 'Show in the top menu on large screens', type: 'checkbox', default: true },
    ],
  },
];

export interface SingletonPage { table: Singleton; path: string; title: string; fields: Field[] }
export const singletons: SingletonPage[] = [
  {
    table: 'profiles', path: 'profile', title: 'Profile information', fields: [
      text('name', 'Name', { required: true, max: 120 }), text('designation', 'Designation', { max: 160 }), text('department', 'Department'), text('institution', 'Institution'), { name: 'institution_url', label: 'Institution website', type: 'url' },
      long('intro', 'Short introduction', { max: 600, rows: 3 }), { name: 'photo_path', label: 'Profile photo', type: 'image', bucket: 'profile-images', hint: 'An upright photo works best.' },
      { name: 'author_aliases', label: 'Your name as written in papers', type: 'tags', default: [], hint: 'Separate with commas. These are shown in bold in author lists.' },
    ],
  },
  {
    table: 'profiles', path: 'about', title: 'About me', fields: [
      long('biography', 'Biography', { max: 8000, rows: 9, hint: bullets }), long('current_position', 'Current role', { max: 4000, hint: bullets }), long('academic_background', 'Academic background', { max: 4000, hint: bullets }), long('teaching_interests', 'Teaching interests', { max: 4000, hint: bullets }),
    ],
  },
  {
    table: 'contact_information', path: 'contact', title: 'Contact information', fields: [
      { name: 'email', label: 'Email', type: 'email', half: true }, { name: 'alternate_email', label: 'Alternate email', type: 'email', half: true }, text('phone', 'Phone', { max: 60, half: true, hint: 'Leave empty to keep it off the website.' }), text('office', 'Office', { max: 300, half: true }),
      long('address', 'Address', { max: 500, rows: 2 }), text('office_hours', 'Office hours', { max: 300 }), long('note', 'Note', { max: 1000, rows: 3 }),
    ],
  },
  {
    table: 'site_settings', path: 'settings', title: 'Website settings', fields: [
      text('site_title', 'Title in search results and browser tabs', { max: 120, hint: 'Leave empty to use your name, designation and university.' }), long('meta_description', 'Description in search results', { max: 320, rows: 3, hint: 'Leave empty to use your short introduction.' }),
      { name: 'share_image_path', label: 'Picture for shared links', type: 'image', bucket: 'profile-images', hint: 'Leave empty to use your profile photo.' }, text('footer_text', 'Footer text', { max: 300 }),
      { name: 'publications_per_page', label: 'Publications shown at first', type: 'number', min: 3, maxValue: 100, default: 8, required: true },
      { name: 'show_citation_counts', label: 'Show "Cited by" numbers', type: 'checkbox', default: true }, { name: 'show_last_updated', label: 'Show the last updated date', type: 'checkbox', default: true }, { name: 'contact_form_enabled', label: 'Accept messages through the contact form', type: 'checkbox', default: true },
    ],
  },
];
