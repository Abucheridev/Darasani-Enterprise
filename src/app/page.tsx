import Link from "next/link";

export default function Home() {
  return (
    <main className="landing-page">
      <nav className="landing-nav">
        <a className="auth-brand" href="/"><span className="brand-mark">D</span><span><strong>Darasani</strong><small>ENTERPRISE</small></span></a>
        <Link className="nav-signin" href="/sign-in">Sign in</Link>
      </nav>
      <section className="landing-hero">
        <div className="eyebrow">Built for Kenyan schools · Grades 4–12</div>
        <h1>One connected workspace for <span>better learning.</span></h1>
        <p>Manage your school, support teachers, connect families and follow learner progress through every stage of Kenya’s Competency-Based Education journey.</p>
        <div className="landing-actions"><Link className="primary-button link-button" href="/sign-in">Register your school</Link><Link className="secondary-button" href="/sign-in">Administrator sign in</Link></div>
        <div className="landing-levels"><div><strong>4–6</strong><span>Upper Primary</span></div><div><strong>7–9</strong><span>Junior School</span></div><div><strong>10–12</strong><span>Senior School</span></div></div>
      </section>
      <footer className="landing-footer">Darasani Enterprise · School management and digital learning</footer>
    </main>
  );
}
