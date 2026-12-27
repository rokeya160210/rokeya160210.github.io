export interface Row { id: string; sort_order: number; is_published: boolean; created_at: string; updated_at: string }

export interface Profile {
  id: string; name: string; designation: string | null; department: string | null; institution: string | null;
  institution_url: string | null; intro: string | null; photo_path: string | null; author_aliases: string[];
  biography: string | null; current_position: string | null; academic_background: string | null; teaching_interests: string | null;
}
export interface ContactInformation {
  id: string; email: string | null; alternate_email: string | null; phone: string | null; office: string | null;
  address: string | null; office_hours: string | null; note: string | null;
}
export interface SiteSettings {
  id: string; site_title: string | null; meta_description: string | null; share_image_path: string | null; footer_text: string | null;
  publications_per_page: number; show_citation_counts: boolean; show_last_updated: boolean; contact_form_enabled: boolean;
}
export interface CvDocument { id: string; title: string; file_path: string; file_size: number | null; is_active: boolean; created_at: string; updated_at: string }
export interface ContactMessage { id: string; name: string; email: string; subject: string | null; message: string; is_read: boolean; created_at: string }
export interface Reference extends Row { name: string; position: string | null; organization: string | null; email: string | null; phone: string | null }
export interface Section extends Row {
  key: string | null; kind: 'builtin' | 'custom'; title: string; nav_label: string | null; subtitle: string | null;
  body: string | null; show_in_nav: boolean;
}
export interface SocialLink extends Row { platform: string; label: string | null; url: string }
export interface Interest extends Row { name: string; description: string | null }
export interface Experience extends Row {
  title: string; organization: string; organization_url: string | null; department: string | null; location: string | null;
  start_date: string | null; end_date: string | null; is_current: boolean; description: string | null;
}
export interface Education extends Row {
  degree: string; institution: string | null; institution_url: string | null; location: string | null;
  start_date: string | null; end_date: string | null; result: string | null; thesis: string | null; description: string | null;
}
export interface Publication extends Row {
  title: string; authors: string; venue: string | null; details: string | null; year: number | null; type: string; status: string;
  doi: string | null; url: string | null; pdf_path: string | null; abstract: string | null; citation: string | null;
  indexing: string | null; cited_by: number | null; is_featured: boolean;
}
export interface LabelledLink { label: string; url: string }
export interface Project extends Row {
  title: string; status: string; start_date: string | null; end_date: string | null; description: string | null;
  objectives: string | null; methodology: string | null; technologies: string[]; image_path: string | null; publication_ids: string[]; links: LabelledLink[];
}
export interface SkillCategory extends Row { name: string }
export interface Skill extends Row { category_id: string; name: string }
export interface Teaching extends Row {
  title: string; kind: string; course_code: string | null; level: string | null; term: string | null;
  institution: string | null; description: string | null; url: string | null;
}
export interface Achievement extends Row {
  title: string; year: string | null; issuer: string | null; description: string | null; certificate_path: string | null;
}
export interface Training extends Row {
  title: string; organizer: string | null; date: string | null; location: string | null; description: string | null;
  certificate_path: string | null;
}

export interface SiteContent {
  profiles: Profile | null; contact_information: ContactInformation | null; site_settings: SiteSettings | null; last_updated: string | null;
  cv_documents: CvDocument[]; site_sections: Section[]; academic_links: SocialLink[]; research_interests: Interest[];
  experiences: Experience[]; education: Education[]; publications: Publication[]; research_projects: Project[];
  skill_categories: SkillCategory[]; skills: Skill[]; teaching_experience: Teaching[]; achievements: Achievement[];
  training_workshops: Training[]; academic_references: Reference[];
}
export type Singleton = 'profiles' | 'contact_information' | 'site_settings';
export type ListTable = Exclude<keyof SiteContent, Singleton | 'last_updated' | 'cv_documents'>;
export type Bucket = 'profile-images' | 'project-images' | 'publication-pdfs' | 'achievement-certificates' | 'training-certificates' | 'cv-documents';
