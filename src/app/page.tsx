import Link from "next/link";
import {
  ArrowRight, BookOpen, BusFront, CalendarDays, ChartNoAxesCombined,
  CheckCircle2, ClipboardCheck, GraduationCap, Library, LockKeyhole,
  MessageCircle, NotebookPen, School, ShieldCheck, Sparkles, Stethoscope,
  Users, UserRoundCheck, Boxes, BellRing,
} from "lucide-react";

const modules = [
  { icon: Users, title: "Student information", text: "Keep admissions, learner profiles, guardian contacts, class placement and progression connected." },
  { icon: GraduationCap, title: "CBC & CBE academics", text: "Organise learning areas, pathways, competencies and learner progress across Grades 4–12." },
  { icon: ClipboardCheck, title: "Assessment & reporting", text: "Manage formative assessments, examinations, performance analysis and clear academic reports." },
  { icon: CalendarDays, title: "Timetables & planning", text: "Coordinate classes, teachers, learning time, school calendars and academic activities." },
  { icon: UserRoundCheck, title: "Attendance & welfare", text: "Record attendance, follow learner wellbeing and keep relevant staff informed." },
  { icon: MessageCircle, title: "School communication", text: "Bring school leaders, teachers, parents and learners into one communication space." },
  { icon: BookOpen, title: "Digital learning", text: "Share notes, assignments, quizzes and learning resources for classroom and independent study." },
  { icon: Library, title: "Library & resources", text: "Organise learning materials, books, borrowing and shared school resources." },
  { icon: BusFront, title: "Transport & boarding", text: "Coordinate routes, vehicles, boarding information and student movement records." },
  { icon: Stethoscope, title: "Health & student support", text: "Maintain appropriately restricted health and welfare records for authorised staff." },
  { icon: Boxes, title: "School operations", text: "Track non-financial assets, inventory, procurement requests and operational resources." },
  { icon: ChartNoAxesCombined, title: "Insights & analytics", text: "Turn school and academic records into useful summaries for informed decisions." },
];

const roles = [
  { icon: School, title: "School administrators", text: "A clearer view of school operations, people, academic setup and institutional performance." },
  { icon: NotebookPen, title: "Teachers", text: "Tools for lesson planning, class registers, assessments, learner progress and communication." },
  { icon: GraduationCap, title: "Students", text: "A learning space for timetables, assignments, resources, quizzes and academic progress." },
  { icon: Users, title: "Parents & guardians", text: "A connected view of school updates, attendance, learner progress and communication." },
];

const stages = [
  { grade: "04–06", name: "Upper Primary", detail: "Build strong foundations and follow learner development." },
  { grade: "07–09", name: "Junior School", detail: "Coordinate learning areas, assessments and progression." },
  { grade: "10–12", name: "Senior School", detail: "Support pathways, subject combinations and learner outcomes." },
];

export default function Home() {
  return (
    <main className="home-page">
      <header className="home-header">
        <div className="home-container home-nav">
          <Link className="home-brand" href="/" aria-label="Darasani Enterprise home">
            <span className="home-brand-mark">D</span>
            <span><strong>Darasani</strong><small>ENTERPRISE</small></span>
          </Link>
          <nav className="home-nav-links" aria-label="Main navigation">
            <a href="#platform">Features</a>
            <a href="#about">About</a>
            <a href="#who-its-for">Who it’s for</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="home-nav-actions">
            <Link className="home-login" href="/sign-in">Sign in</Link>
            <Link className="home-button home-button-small" href="/sign-in">Get started <ArrowRight size={15} /></Link>
          </div>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-container home-hero-grid">
          <div className="home-hero-copy">
            <div className="home-kicker"><span className="home-kicker-dot" /> BUILT FOR KENYAN SCHOOLS · GRADES 4–12</div>
            <h1>Run your school with clarity. <em>Help every learner thrive.</em></h1>
            <p className="home-hero-lede">One connected platform for school administration, teaching, learning and family engagement—designed around Kenya’s Competency-Based Education journey.</p>
            <div className="home-hero-actions">
              <Link className="home-button" href="/sign-in">Register your school <ArrowRight size={17} /></Link>
              <a className="home-button-quiet" href="#platform">Explore the platform <span>↓</span></a>
            </div>
            <div className="home-proof-points">
              <span><CheckCircle2 size={16} /> CBE-focused workflows</span>
              <span><CheckCircle2 size={16} /> Web and mobile friendly</span>
              <span><CheckCircle2 size={16} /> Role-based workspaces</span>
            </div>
          </div>

          <div className="home-visual-wrap" aria-label="Illustrative Darasani school dashboard preview">
            <div className="home-orbit home-orbit-one" />
            <div className="home-orbit home-orbit-two" />
            <div className="home-dashboard">
              <div className="home-dash-top">
                <div className="home-dash-brand"><span>D</span><strong>Darasani</strong></div>
                <div className="home-dash-user"><span>School workspace</span><i /></div>
              </div>
              <div className="home-dash-body">
                <div className="home-dash-greeting"><div><small>SCHOOL OVERVIEW</small><h3>Your school at a glance</h3></div><span className="home-dash-date">Academic view</span></div>
                <div className="home-dash-stats">
                  <div><span>Learners</span><strong>1,248</strong><small>Illustrative data</small></div>
                  <div><span>Attendance</span><strong>96.4%</strong><small>Illustrative data</small></div>
                  <div><span>Learning areas</span><strong>12</strong><small>Illustrative data</small></div>
                </div>
                <div className="home-dash-lower">
                  <div className="home-dash-chart">
                    <div className="home-dash-panel-title"><strong>Learning progress</strong><span>Sample view</span></div>
                    <div className="home-chart-bars"><i style={{height:"44%"}}/><i style={{height:"62%"}}/><i style={{height:"54%"}}/><i style={{height:"78%"}}/><i style={{height:"68%"}}/><i style={{height:"90%"}}/><i style={{height:"82%"}}/></div>
                    <div className="home-chart-labels"><span>W1</span><span>W2</span><span>W3</span><span>W4</span><span>W5</span><span>W6</span><span>W7</span></div>
                  </div>
                  <div className="home-dash-tasks">
                    <div className="home-dash-panel-title"><strong>Quick access</strong></div>
                    <div><span className="home-task-icon"><Users size={13}/></span><span>Student records</span><ArrowRight size={13}/></div>
                    <div><span className="home-task-icon"><ClipboardCheck size={13}/></span><span>Assessments</span><ArrowRight size={13}/></div>
                    <div><span className="home-task-icon"><MessageCircle size={13}/></span><span>Messages</span><ArrowRight size={13}/></div>
                  </div>
                </div>
              </div>
              <div className="home-dash-foot"><span><i/> Connected school workspace</span><span>Preview · Sample figures</span></div>
            </div>
            <div className="home-float-card"><span><ShieldCheck size={17}/></span><div><strong>One connected school</strong><small>People · Learning · Operations</small></div></div>
          </div>
        </div>
      </section>

      <section className="home-trust-strip">
        <div className="home-container home-trust-inner">
          <span>ONE CONNECTED PLATFORM</span><b>School administration</b><i/><b>Teaching & learning</b><i/><b>Parent engagement</b><i/><b>School operations</b>
        </div>
      </section>

      <section className="home-section home-platform" id="platform">
        <div className="home-container">
          <div className="home-section-heading">
            <div className="home-kicker">THE DARASANI PLATFORM</div>
            <h2>Everything working together.<br/><em>Nothing lost between departments.</em></h2>
            <p>Bring the essential parts of school life into one secure, organised workspace. Start with the tools your school needs and build from there.</p>
          </div>
          <div className="home-module-grid">
            {modules.map((item, index) => {
              const Icon = item.icon;
              return <article className="home-module-card" key={item.title}>
                <div className="home-module-top"><span className="home-module-icon"><Icon size={20}/></span><small>{String(index + 1).padStart(2,"0")}</small></div>
                <h3>{item.title}</h3><p>{item.text}</p>
                <span className="home-module-line" />
              </article>;
            })}
          </div>
        </div>
      </section>

      <section className="home-curriculum" id="curriculum">
        <div className="home-container home-curriculum-grid">
          <div className="home-curriculum-copy">
            <div className="home-kicker home-kicker-light">MADE FOR KENYA’S EDUCATION JOURNEY</div>
            <h2>Designed around <em>CBE.</em><br/>Ready to grow with your school.</h2>
            <p>Darasani is being built for the changing needs of Kenyan schools, with academic structures that support learning progression from Upper Primary through Senior School.</p>
            <ul>
              <li><CheckCircle2 size={17}/> Grade and class organisation</li>
              <li><CheckCircle2 size={17}/> Learning-area and subject tracking</li>
              <li><CheckCircle2 size={17}/> Assessment and learner progress records</li>
              <li><CheckCircle2 size={17}/> Configurable Senior School pathways</li>
            </ul>
          </div>
          <div className="home-stage-list">
            {stages.map((stage, i) => <article className="home-stage-card" key={stage.grade}>
              <div className="home-stage-number">0{i+1}</div><div className="home-stage-grade">{stage.grade}</div>
              <div className="home-stage-text"><h3>{stage.name}</h3><p>{stage.detail}</p></div><ArrowRight size={19}/>
            </article>)}
            <div className="home-stage-note"><Sparkles size={16}/> Academic structures can be configured to match each school’s programme.</div>
          </div>
        </div>
      </section>

      <section className="home-section home-audience" id="who-its-for">
        <div className="home-container">
          <div className="home-section-heading home-section-heading-center">
            <div className="home-kicker">ONE SCHOOL COMMUNITY</div>
            <h2>The right tools for <em>every role.</em></h2>
            <p>Each person gets a workspace focused on the information and tasks relevant to them.</p>
          </div>
          <div className="home-audience-grid">
            {roles.map((role) => { const Icon = role.icon; return <article className="home-audience-card" key={role.title}><span><Icon size={22}/></span><h3>{role.title}</h3><p>{role.text}</p></article>; })}
          </div>
        </div>
      </section>

      <section className="home-section home-about" id="about">
        <div className="home-container">
          <div className="home-about-intro">
            <div>
              <div className="home-kicker">ABOUT DARASANI</div>
              <h2>Technology that gives schools more room to <em>focus on learning.</em></h2>
            </div>
            <p>Darasani Enterprise is being built to simplify the work of running a school and strengthen the connection between the people who make learning possible. We bring school administration, teaching, learning and family engagement into one organised digital environment, shaped around the Kenyan education context.</p>
          </div>
          <div className="home-story-grid">
            <article className="home-story-card home-story-main">
              <span className="home-story-label">OUR STORY</span>
              <h3>A more connected way to run a school</h3>
              <p>School teams manage many responsibilities every day: learner records, academic planning, attendance, communication, resources and student support. Darasani's purpose is to help bring these activities together, reduce fragmented processes and make useful information easier to access.</p>
              <p>Our work is grounded in the needs of schools in Kenya, with support for the education journey from Upper Primary through Junior and Senior School.</p>
            </article>
            <article className="home-story-card">
              <span className="home-story-label">OUR MISSION</span>
              <h3>Empower the school community</h3>
              <p>Equip schools with practical, secure and accessible digital tools that improve organisation, support teaching and learning, and strengthen collaboration between administrators, teachers, learners and families.</p>
            </article>
            <article className="home-story-card">
              <span className="home-story-label">OUR VISION</span>
              <h3>Better connected schools across Africa</h3>
              <p>Contribute to an education environment where every school can use technology to work more effectively and keep learner progress at the centre of its decisions.</p>
            </article>
          </div>
          <div className="home-values">
            <div className="home-kicker">OUR CORE VALUES</div>
            <div className="home-values-grid">
              <div><strong>Innovation</strong><p>Improve continuously and thoughtfully.</p></div>
              <div><strong>Collaboration</strong><p>Connect the people who support learners.</p></div>
              <div><strong>Simplicity</strong><p>Make everyday school tasks easier to manage.</p></div>
              <div><strong>Integrity</strong><p>Handle school information responsibly.</p></div>
              <div><strong>Impact</strong><p>Keep better learning experiences in focus.</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="home-why">
        <div className="home-container">
          <div className="home-section-heading home-section-heading-center">
            <div className="home-kicker">WHY DARASANI</div>
            <h2>Built around the realities of <em>school life.</em></h2>
            <p>A practical platform should support the whole school community without making everyday work more complicated.</p>
          </div>
          <div className="home-why-grid">
            <article><span>01</span><h3>Kenyan education context</h3><p>Academic structures designed with the local school environment and CBE journey in mind.</p></article>
            <article><span>02</span><h3>One connected workspace</h3><p>Bring people, academic activities, communication and school resources into a coordinated environment.</p></article>
            <article><span>03</span><h3>Access across devices</h3><p>A responsive experience for school teams and families using computers, tablets and smartphones.</p></article>
            <article><span>04</span><h3>Designed to grow</h3><p>Configurable school structures that can support different school sizes and education stages.</p></article>
            <article><span>05</span><h3>Responsible data access</h3><p>Role-based permissions and school-level separation are foundational design requirements.</p></article>
            <article><span>06</span><h3>Support for the community</h3><p>Tools intended to strengthen collaboration among administrators, teachers, learners and guardians.</p></article>
          </div>
        </div>
      </section>

      <section className="home-assurance">
        <div className="home-container home-assurance-inner">
          <div><div className="home-kicker">BUILT WITH RESPONSIBILITY</div><h2>School information deserves <em>care.</em></h2><p>Darasani is being developed with school-level data separation, role-based access and secure cloud infrastructure as core design requirements.</p></div>
          <div className="home-assurance-points">
            <div><LockKeyhole size={20}/><span><strong>Role-based access</strong><small>Access follows each person's school role.</small></span></div>
            <div><ShieldCheck size={20}/><span><strong>School data separation</strong><small>Each school's records stay within its workspace.</small></span></div>
            <div><BellRing size={20}/><span><strong>Connected communication</strong><small>Keep the school community informed.</small></span></div>
          </div>
        </div>
      </section>

      <section className="home-contact" id="contact">
        <div className="home-container home-contact-inner">
          <div>
            <div className="home-kicker">CONTACT DARASANI</div>
            <h2>Let’s move your school <em>forward.</em></h2>
            <p>Interested in bringing your school onto Darasani? Start the school registration process to create your school workspace. Registrations are reviewed before a school is activated.</p>
          </div>
          <div className="home-contact-action">
            <span className="home-contact-note"><ShieldCheck size={19}/> School onboarding and verification</span>
            <Link className="home-button" href="/sign-in">Start school registration <ArrowRight size={17}/></Link>
            <Link className="home-contact-login" href="/sign-in">Already have an account? Sign in</Link>
          </div>
        </div>
      </section>

      <section className="home-cta">
        <div className="home-container home-cta-inner">
          <div className="home-kicker home-kicker-light">YOUR SCHOOL. ONE CONNECTED SPACE.</div>
          <h2>Make more room for <em>learning.</em></h2>
          <p>Bring your school administration, teaching teams and families onto a clearer digital journey with Darasani Enterprise.</p>
          <Link className="home-button home-button-white" href="/sign-in">Get started with Darasani <ArrowRight size={17}/></Link>
          <small>School registration is subject to verification.</small>
        </div>
      </section>

      <footer className="home-footer">
        <div className="home-container">
          <div className="home-footer-main">
            <Link className="home-brand home-brand-footer" href="/"><span className="home-brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></Link>
            <p>A connected school management and digital learning platform for Kenyan schools.</p>
            <div className="home-footer-links"><a href="#platform">Features</a><a href="#about">About</a><a href="#curriculum">CBE</a><a href="#contact">Contact</a><Link href="/sign-in">Sign in</Link></div>
          </div>
          <div className="home-footer-bottom"><span>© {new Date().getFullYear()} Darasani Enterprise. All rights reserved.</span><span>Built for better school experiences.</span></div>
        </div>
      </footer>
    </main>
  );
}
