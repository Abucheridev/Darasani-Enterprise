const navigation = [
  { group: "Workspace", items: [["⌂", "Overview"], ["▦", "Schools"], ["♙", "People"], ["▤", "Academics"]] },
  { group: "School operations", items: [["✓", "Attendance"], ["▣", "Assessments"], ["▤", "Reports"]] },
  { group: "Communication", items: [["✉", "Messages"], ["◉", "Notifications"]] },
];

const stats = [
  { label: "Schools", value: "—", note: "Registered institutions", icon: "▦" },
  { label: "Students", value: "—", note: "Across all schools", icon: "♙" },
  { label: "Teachers", value: "—", note: "Teaching staff", icon: "♧" },
  { label: "Active classes", value: "—", note: "Learning groups", icon: "▤" },
];

export default function Home() {
  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">D</div>
          <div><div className="brand-name">Darasani</div><div className="brand-sub">ENTERPRISE</div></div>
        </div>
        {navigation.map((section) => (
          <div key={section.group}>
            <div className="nav-label">{section.group}</div>
            {section.items.map(([icon, label]) => (
              <a className={label === "Overview" ? "nav-link active" : "nav-link"} href="#" key={label}>
                <span aria-hidden="true">{icon}</span><span>{label}</span>
              </a>
            ))}
          </div>
        ))}
        <div className="sidebar-foot">Darasani Enterprise<br/>School management platform<br/>Build preview · 0.1.0</div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div className="crumb">Workspace&nbsp; / &nbsp;<strong>Overview</strong></div>
          <div className="top-actions"><span>Platform setup</span><div className="avatar">D</div></div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">School management platform</div>
              <h1 className="page-title">Welcome to Darasani Enterprise</h1>
              <p className="page-subtitle">Your central workspace for managing schools, learning and progress.</p>
            </div>
            <span className="period">Platform overview&nbsp; ▾</span>
          </div>

          <div className="stats">
            {stats.map((stat) => (
              <article className="stat-card" key={stat.label}>
                <div className="stat-head"><span>{stat.label}</span><span className="stat-icon">{stat.icon}</span></div>
                <div className="stat-value">{stat.value}</div>
                <div className="stat-note">{stat.note}</div>
              </article>
            ))}
          </div>

          <div className="dashboard-grid">
            <section className="panel">
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
                <div><h2 className="panel-title">Project setup</h2><div className="panel-desc">The foundation is being prepared in stages.</div></div>
                <span className="status"><span className="status-dot"/> In progress</span>
              </div>
              <div className="setup-list">
                <div className="setup-item"><div className="setup-dot">✓</div><div><strong>Project repository created</strong><span>Dedicated GitHub repository for Darasani Enterprise.</span></div></div>
                <div className="setup-item"><div className="setup-dot">✓</div><div><strong>Application foundation added</strong><span>Next.js, TypeScript and responsive dashboard starter.</span></div></div>
                <div className="setup-item"><div className="setup-dot">3</div><div><strong>Database connection</strong><span>Neon PostgreSQL setup and secure credentials are next.</span></div></div>
                <div className="setup-item"><div className="setup-dot">4</div><div><strong>School accounts and access</strong><span>Authentication, school registration and role permissions.</span></div></div>
              </div>
            </section>

            <section className="panel">
              <h2 className="panel-title">Supported school levels</h2>
              <div className="panel-desc">Designed around Kenya’s Competency-Based Education structure.</div>
              <div className="grade-list">
                <div className="grade-row"><div><strong>Upper Primary</strong><br/><span>Grades 4–6</span></div><span>3 grades</span></div>
                <div className="grade-row"><div><strong>Junior School</strong><br/><span>Grades 7–9</span></div><span>3 grades</span></div>
                <div className="grade-row"><div><strong>Senior School</strong><br/><span>Grades 10–12 · pathways</span></div><span>3 grades</span></div>
              </div>
            </section>
          </div>
          <div className="footer-note">Darasani Enterprise · A connected learning and school management experience</div>
        </div>
      </section>
    </main>
  );
}