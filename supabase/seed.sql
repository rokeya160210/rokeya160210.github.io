-- =====================================================================
-- Starting content, from the CV of December 2026 (and the 2022 website
-- where noted). Run ONCE, after the four migrations. Everything here can
-- be changed from the dashboard afterwards.
-- =====================================================================
begin;

insert into public.profiles (name, designation, department, institution, institution_url, intro, photo_path, author_aliases, biography, current_position, academic_background) values
  ('Rokeya Akter', 'Lecturer', 'Department of Computer Science and Engineering', 'Khwaja Yunus Ali University', 'https://kyau.edu.bd/kyau/', 'I teach computer science and engineering, coordinate the CSE program, and do research in human-computer interaction, computer vision, machine learning and image processing.', './profile.jpg', array['Miss. Rokeya Akter', 'Miss Rokeya Akter', 'Rokeya Akter']::text[], E'I am a Lecturer in the Department of Computer Science and Engineering at Khwaja Yunus Ali University, where I have taught since 2022. Since July 2024 I have also been the Program Coordinator of the department.\n\nI have worked as a Research Assistant with Sharifa Sultana, Assistant Professor of Computer Science at the University of Illinois Urbana-Champaign, USA, since 2020. Before joining the university I was a Software Engineer at W3 Engineers Ltd.', E'Lecturer and Program Coordinator, Department of Computer Science and Engineering, Khwaja Yunus Ali University.\n\nMember of the Program Self-Assessment Committee, the Departmental Quality Assurance Committee and the University Common Course Question Moderation Committee.', 'MSc and BSc in Computer Science and Engineering, Khulna University, Bangladesh.');

-- The second email and the address come from the 2022 website.
insert into public.contact_information (email, alternate_email, phone, address) values
  ('rokeya160210@gmail.com', 'rokeya.cse@kyau.edu.bd', '+880 1971 700139', 'Enayetpur, Chowhali, Sirajganj 6751, Bangladesh');

insert into public.site_settings default values;

-- Academic references start hidden. Built-in sections with nothing in them do not appear.
insert into public.site_sections (key, kind, title, nav_label, show_in_nav, is_published, sort_order) values
  ('about', 'builtin', 'About', 'About', true, true, 1),
  ('experience', 'builtin', 'Professional experience', 'Experience', true, true, 2),
  ('education', 'builtin', 'Education', 'Education', true, true, 3),
  ('publications', 'builtin', 'Research publications', 'Publications', true, true, 4),
  ('projects', 'builtin', 'Research projects', 'Projects', true, true, 5),
  ('skills', 'builtin', 'Technical skills', 'Skills', false, true, 6),
  ('teaching', 'builtin', 'Teaching experience', 'Teaching', true, true, 7),
  ('achievements', 'builtin', 'Honors and achievements', 'Honors', false, true, 8),
  ('training', 'builtin', 'Training and workshops', 'Training', false, true, 9),
  ('interests', 'builtin', 'Research interests', 'Interests', false, true, 10),
  ('profiles', 'builtin', 'Academic profiles', 'Profiles', false, true, 11),
  ('references', 'builtin', 'Academic references', 'References', false, false, 12),
  ('contact', 'builtin', 'Contact', 'Contact', true, true, 13);

insert into public.academic_links (platform, url, sort_order) values
  ('Google Scholar', 'https://scholar.google.com/citations?user=gkgQ-VcAAAAJ', 1),
  ('LinkedIn', 'https://www.linkedin.com/in/rokeya160210/', 2),
  ('GitHub', 'https://github.com/rokeya160210', 3);

insert into public.research_interests (name, sort_order) values
  ('Human Computer Interaction', 1),
  ('Computer Vision', 2),
  ('Machine Learning', 3),
  ('Image Processing', 4);

insert into public.experiences (title, organization, organization_url, department, start_date, end_date, is_current, description, sort_order) values
  ('Program Coordinator', 'Khwaja Yunus Ali University', 'https://kyau.edu.bd/kyau/', 'Department of Computer Science and Engineering', 'July 2024', null, true, E'- Coordinate day-to-day academic and administrative operations of the department.\n- Oversee departmental operations in the absence of the Head of Department.\n- Led the planning and execution of departmental academic and co-curricular programs, coordinating faculty, students and external guests.', 1),
  ('Lecturer', 'Khwaja Yunus Ali University', 'https://kyau.edu.bd/kyau/', 'Department of Computer Science and Engineering', '2022', null, true, E'- Teach undergraduate courses in the Computer Science and Engineering program, including lectures, laboratory sessions, and related academic activities.\n- Provide academic advising and mentorship to students, including guidance on undergraduate thesis and project work.\n- Serve as a member of the Program Self-Assessment Committee (PSAC) for the CSE Department, overseeing the accreditation process for the Bangladesh Accreditation Council (BAC).\n- Contribute as a member of the Departmental Quality Assurance Committee (DQAC), supporting the review and improvement of academic quality standards within the CSE Department.\n- Review and moderate examination questions as a member of the University Common Course Question Moderation Committee, ensuring fairness, clarity, and alignment with course outcomes.', 2),
  ('Research Assistant', 'University of Illinois Urbana-Champaign, USA', null, 'Computer Science', '2020', null, true, 'Research Assistant of Sharifa Sultana, Assistant Professor, Computer Science.', 3),
  ('Software Engineer', 'W3 Engineers Ltd.', null, null, '2021', '2021', false, null, 4);

insert into public.education (degree, institution, institution_url, location, start_date, end_date, result, thesis, description, sort_order) values
  ('MSc in Computer Science and Engineering', 'Khulna University', 'https://ku.ac.bd/', 'Khulna, Bangladesh', '2021', '2022', 'CGPA 3.60 out of 4.00', 'Automatic Change Propagation in micro-clones', E'Computer Science and Engineering Discipline, School of Science, Engineering and Technology.\n\nResult published on 16 July 2025.', 1),
  ('BSc in Computer Science and Engineering', 'Khulna University', 'https://ku.ac.bd/', 'Khulna, Bangladesh', '2015', '2016', 'CGPA 3.54 out of 4.00', 'Development Of a System For Detection And Extraction Of Camera Inserted Date From Image', E'Computer Science and Engineering Discipline, School of Science, Engineering and Technology.\n\nResult published on 22 July 2020.', 2),
  ('Higher Secondary Certificate (HSC)', 'Sheikh Akiz Uddin Higher Secondary School', null, 'Navaron, Jessore, Bangladesh', '2013', '2014', 'GPA 4.92 out of 5.00', null, 'Result published on 9 August 2015.', 3),
  ('Secondary School Certificate (SSC)', 'Sheikh Akiz Uddin High School', null, 'Navaron, Jessore, Bangladesh', '2011', '2012', 'GPA 5.00 out of 5.00', null, 'Result published on 9 May 2013.', 4);

-- Order, authors, years, statuses and "cited by" numbers are from the CV. Each DOI was checked against a publisher, Crossref or university record.
insert into public.publications (title, authors, venue, details, year, type, status, doi, cited_by, sort_order) values
  ('AdTriMaR-Net: Compressible masked cross-modal fusion of MRI, PET and clinical data for Alzheimer’s disease diagnosis', 'Md. Abdus Salam, Md. Rahat Khan, Mst. Farhana Akter, Miss. Rokeya Akter, Ishrat Zahan Raka, F M Javed Mehedi Shamrat', '4th World Congress on Smart Computing (WCSC 2027), Bangkok, Thailand, Springer Lecture Notes in Networks and Systems', null, 2027, 'Conference paper', 'Accepted', null, null, 1),
  ('External validation of a three-backbone heterogeneous CNN ensemble for six-class skin lesion classification: A cross-dataset study', 'Miss. Rokeya Akter, Krishna Kumar Karmoker, Md. Harun Or Roshid, A. Hasib Uddin', '11th IEEE Asia-Pacific Conference on Computer Science and Data Engineering (IEEE CSDE 2026)', null, 2026, 'Conference paper', 'Accepted', null, null, 2),
  ('An exploratory study on automatic synchronization of micro-clones', 'Miss. Rokeya Akter, Manishankar Mondal', 'International Conference on Computing and Information Technology, Tokyo, Japan', 'Proceedings forthcoming', 2025, 'Conference paper', 'Presented', null, null, 3),
  ('Internet Disconnection as a Risk to Cross-Border Human Rights', 'Zinnat Sultana, Miss. Rokeya Akter, Tanveer Ehsanur Rahman, Hasan Shahid Ferdous, Teresa Wulandari, M Ashraful Amin, Syed Ishtiaque Ahmed, Sharifa Sultana', 'Proceedings of the Extended Abstracts of the CHI Conference on Human Factors in Computing Systems', 'pp. 1–7', 2025, 'Extended abstract', 'Published', '10.1145/3706599.3720245', 2, 4),
  ('The Ancient Elephant in the Room: Stigma, Gender Norms, and Cultural Barriers in Reproductive Care in Bangladesh', 'Hafsah Mahzabin Chowdhury, Atm Mizanur Rahman, Rokeya Akter, Zinnat Sultana, Syed Ishtiaque Ahmed, Sharifa Sultana', 'Proceedings of the 13th International Conference on Information & Communication Technologies and Development', 'pp. 1–15', 2024, 'Conference paper', 'Published', '10.1145/3700794.3700797', 10, 5),
  ('Understanding Environmental Sustainability and Information Practices in Global South Fish Farming', 'Sharifa Sultana, Rokeya Akter, Zinnat Sultana, Salim Reza, Syed Ishtiaque Ahmed, Jeffrey M. Rzeszotarski', 'Extended Abstracts of the CHI Conference on Human Factors in Computing Systems', 'pp. 1–7', 2024, 'Extended abstract', 'Published', '10.1145/3613905.3650831', 3, 6),
  ('Colon and lung cancer classification from multi-modal images using resilient and efficient neural network architectures', 'A. Hasib Uddin, Yen-Lin Chen, Miss Rokeya Akter, Chin Soon Ku, Jing Yang, Lip Yee Por', 'Heliyon', 'vol. 10, no. 9', 2024, 'Journal article', 'Published', '10.1016/j.heliyon.2024.e30625', 116, 7),
  ('Toleration Factors: The Expectations of Decorum, Civility, and Certainty on Rural Social Media', 'Sharifa Sultana, Rokeya Akter, Zinnat Sultana, Syed Ishtiaque Ahmed', 'Proceedings of the 2022 International Conference on Information and Communication Technologies and Development', 'pp. 1–14', 2022, 'Conference paper', 'Published', '10.1145/3572334.3572378', 7, 8),
  ('Imagined Online Communities: Communionship, Sovereignty, and Inclusiveness in Facebook Groups', 'Sharifa Sultana, Pratyasha Saha, Shaid Hasan, S.M. Raihanul Alam, Rokeya Akter, Md Mirajul Islam, Raihan Islam Arnob, A.K.M. Najmul Islam, Mahdi Nasrullah Al-Ameen, Syed Ishtiaque Ahmed', 'Proceedings of the ACM on Human-Computer Interaction', 'vol. 6, no. CSCW2, pp. 1–29', 2022, 'Journal article', 'Published', '10.1145/3555132', 22, 9),
  ('ShishuShurokkha: A Transformative Justice Approach for Combating Child Sexual Abuse in Bangladesh', 'Sharifa Sultana, Sadia Tasnuva Pritha, Rahnuma Tasnim, Anik Das, Rokeya Akter, Shaid Hasan, S.M. Raihanul Alam, Muhammad Ashad Kabir, Syed Ishtiaque Ahmed', 'Proceedings of the 2022 CHI Conference on Human Factors in Computing Systems', 'pp. 1–23', 2022, 'Conference paper', 'Published', '10.1145/3491102.3517543', 34, 10),
  ('Faith in Wellbeing-HCI: A Study on Islamic-Parareligious Practices in Bangladeshi Rural-Wellbeing', 'Sharifa Sultana, Tanjina Tamanna, Rokeya Akter, Zinnat Sultana, Syed Ishtiaque Ahmed', 'Islamic-HCI Workshop, CHI 2020', null, 2020, 'Workshop paper', 'Published', null, null, 11),
  ('Understanding the Sensibility of Social Media Use and Privacy with Bangladeshi Facebook Group Users', 'Sharifa Sultana, Pratyasha Saha, Shaid Hasan, S.M. Raihanul Alam, Rokeya Akter, Md. Mirajul Islam, Raihan Islam Arnob, Mahdi Nasrullah Al-Ameen, Syed Ishtiaque Ahmed', 'Proceedings of the 3rd ACM SIGCAS Conference on Computing and Sustainable Societies', 'pp. 317–318', 2020, 'Conference paper', 'Published', '10.1145/3378393.3402235', 20, 12),
  ('The generalization gap in deep learning for wound image segmentation: A systematic review', 'Miss. Rokeya Akter, A. Hasib Uddin, Romana Rahman', 'Health Science Reports (Wiley)', null, 2026, 'Journal article', 'Submitted', null, null, 13),
  ('Panel-aware prediction of antimicrobial resistance from MALDI-TOF mass spectra using attention over partial susceptibility results', 'F M Javed Mehedi Shamrat, Syed Muntasin Fayaz, Md. Shoriful Islam, Tanvir Hasan Tanim, Miss. Rokeya Akter, Md. Tanvir Hossain, Rashiduzzaman Shakil, Pronab Ghosh, Hamim Abdullah Hasib', 'Artificial Intelligence and Applications (BonView Press)', null, 2026, 'Journal article', 'Submitted', null, null, 14),
  ('Real-time municipal solid waste classification using fine-tuned MobileNetV2 with CLAHE-based enhancement', 'Md. Abdus Salam, Md. Rahat Khan, Mst. Farhana Akter, Miss. Rokeya Akter, Ishrat Zahan Raka, F M Javed Mehedi Shamrat', 'International Conference on Computing and Machine Learning (CML 2027)', null, 2027, 'Conference paper', 'Submitted', null, null, 15);

insert into public.skill_categories (name, sort_order) values
  ('Programming Languages', 1),
  ('Machine Learning and Deep Learning', 2),
  ('Computer Vision and Image Processing', 3),
  ('Web Development', 4),
  ('Databases', 5),
  ('Frameworks and Tools', 6),
  ('Research and Academic Skills', 7),
  ('Communication and Soft Skills', 8),
  ('Languages', 9);

-- The last five are from the 2022 website and not in the CV, so they start hidden.
insert into public.skills (category_id, name, sort_order, is_published)
select c.id, s.name, s.n, s.shown from public.skill_categories c join (values
  ('Programming Languages', 'Java', 1, true),
  ('Programming Languages', 'Python', 2, true),
  ('Programming Languages', 'C', 3, true),
  ('Programming Languages', 'JavaScript', 4, true),
  ('Web Development', 'HTML', 1, true),
  ('Web Development', 'CSS', 2, true),
  ('Databases', 'MySQL', 1, true),
  ('Databases', 'PostgreSQL', 2, true),
  ('Databases', 'Elasticsearch', 3, true),
  ('Frameworks and Tools', 'React', 1, true),
  ('Frameworks and Tools', 'Vue', 2, true),
  ('Frameworks and Tools', 'Angular', 3, true),
  ('Frameworks and Tools', 'Express', 4, true),
  ('Frameworks and Tools', 'Twig', 5, true),
  ('Frameworks and Tools', 'Chakra UI', 6, true),
  ('Communication and Soft Skills', 'Communication and presentation', 1, true),
  ('Communication and Soft Skills', 'Energetic', 2, true),
  ('Communication and Soft Skills', 'Teamwork', 3, true),
  ('Communication and Soft Skills', 'Fast learner', 4, true),
  ('Languages', 'Bangla', 1, true),
  ('Languages', 'English', 2, true),
  ('Frameworks and Tools', 'Node.js', 10, false),
  ('Frameworks and Tools', 'Bootstrap', 11, false),
  ('Frameworks and Tools', 'Git', 12, false),
  ('Frameworks and Tools', 'Linux', 13, false),
  ('Frameworks and Tools', 'VS Code', 14, false)
) s(category, name, n, shown) on s.category = c.name;

insert into public.teaching_experience (title, kind, institution, description, sort_order) values
  ('Operating System', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 1),
  ('Data Structure', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 2),
  ('Object Oriented Programming-II', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 3),
  ('Digital Logic Design', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 4),
  ('Digital System Design', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 5),
  ('Database Management Systems', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 6),
  ('Web Engineering', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 7),
  ('Digital Image Processing', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 8),
  ('Computer Graphics and Animation', 'Theory and lab course', 'Khwaja Yunus Ali University', null, 9),
  ('Data Mining', 'Theory course', 'Khwaja Yunus Ali University', null, 10),
  ('Discrete Mathematics', 'Theory course', 'Khwaja Yunus Ali University', null, 11),
  ('Numerical Methods', 'Theory course', 'Khwaja Yunus Ali University', null, 12),
  ('Computer Applications', 'Theory course', 'Khwaja Yunus Ali University', null, 13),
  ('Academic advising and mentorship', 'Advising and mentoring', 'Khwaja Yunus Ali University', 'Guidance to students, including undergraduate thesis and project work.', 14),
  ('Program Self-Assessment Committee (PSAC)', 'Teaching activity', 'Khwaja Yunus Ali University', 'Member for the CSE Department, overseeing the accreditation process for the Bangladesh Accreditation Council (BAC).', 15),
  ('Departmental Quality Assurance Committee (DQAC)', 'Teaching activity', 'Khwaja Yunus Ali University', 'Member, supporting the review and improvement of academic quality standards within the CSE Department.', 16),
  ('University Common Course Question Moderation Committee', 'Teaching activity', 'Khwaja Yunus Ali University', 'Member, reviewing and moderating examination questions.', 17);

-- The last two are from the 2022 website and not in the CV, so they start hidden.
insert into public.achievements (title, year, issuer, description, is_published, sort_order) values
  ('1st Position in the Essay Competition for Lecturers', '2026', 'Khwaja Yunus Ali University', 'Held in commemoration of the 14th Death Anniversary of Dr. M. M. Amjad Hussain, Founder, Khwaja Yunus Ali University.', true, 1),
  ('Won prize at the event “Dialogue On Jongi Prevention”', '2018', 'Annual Cultural Competition and Indoor Games, Khulna University', null, true, 2),
  ('BRAC Bank Medhabikash scholarship for SSC', '2013', null, null, true, 3),
  ('Merit Scholarships for 8 successive terms', null, 'Khulna University', null, true, 4),
  ('6th for the Life Science School and 21st for the SET School in the admission test', null, 'Khulna University', null, false, 5),
  ('General Scholarship in JSC', null, null, null, false, 6);

insert into public.training_workshops (title, organizer, date, description, sort_order) values
  ('Faculty Development', 'Institutional Quality Assurance Cell (IQAC), Khwaja Yunus Ali University', '30–31 October 2024', 'Two-day workshop.', 1),
  ('Outcome Based Education (OBE) Curriculum Development', 'Institutional Quality Assurance Cell (IQAC), Khwaja Yunus Ali University', '30 June 2022', 'Day-long workshop.', 2),
  ('Micro-teaching and Teaching-Learning Methods', 'Institutional Quality Assurance Cell (IQAC), Khwaja Yunus Ali University', '9 February 2022', 'Day-long workshop.', 3);

-- Phone numbers and emails of the referees are left out on purpose. Add them in the dashboard if they agree.
insert into public.academic_references (name, position, organization, sort_order) values
  ('Dr. G M Atiqur Rahaman', 'Professor', 'Computer Science and Engineering Discipline, Khulna University, Khulna-9208, Bangladesh', 1),
  ('Sharifa Sultana', 'Assistant Professor', 'Computer Science, University of Illinois Urbana-Champaign, USA', 2);

commit;
