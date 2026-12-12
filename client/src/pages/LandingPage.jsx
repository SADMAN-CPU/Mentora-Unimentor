import { Link } from "react-router-dom";
import "./LandingPage.css";

const features = [
  {
    title: "Find Mentors",
    description: "Connect with senior students, alumni and industry experts who understand your goals.",
    icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
  },
  {
    title: "Career Roadmaps",
    description: "Turn your ambitions into a semester-wise plan, with clear skills and milestones to work toward.",
    icon: "M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3ZM9 3v15M15 6v15"
  },
  {
    title: "Book Sessions",
    description: "Find a time that works, book a mentorship session and take your next step with guidance.",
    icon: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M8 15l3 3 5-5"
  },
  {
    title: "Anonymous Q&A",
    description: "Ask what’s on your mind and get thoughtful answers from verified mentors, anonymously.",
    icon: "M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5ZM8 12h.01M12 12h.01M16 12h.01"
  }
];

function LandingPage() {
  return (
    <div className="landing-page" id="home">
      <header className="landing-header">
        <div className="landing-container landing-nav">
          <Link to="/" className="landing-logo" aria-label="Mentora home" onClick={() => window.scrollTo(0, 0)}>
            <span className="landing-logo-mark" aria-hidden="true">M</span>
            Mentora<span className="landing-logo-dot">.</span>
          </Link>
          <nav className="landing-nav-links" aria-label="Main navigation">
            <Link to="/" onClick={() => window.scrollTo(0, 0)}>Home</Link>
            <a href="#features">Features</a>
            <a href="#about">About</a>
            <Link to="/login" className="landing-nav-login">Login <span aria-hidden="true">↗</span></Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-container">
            <p className="landing-eyebrow">A little guidance. A world of possibility.</p>
            <h1 id="landing-title">Learn. Connect. <span>Grow.</span></h1>
            <p className="landing-subtitle">Find the right mentor. Build your future.</p>
            <p className="landing-description">
              Your next chapter starts with the right support. Mentora connects
              students with experienced mentors to explore careers, build skills
              and move forward with confidence.
            </p>
            <div className="landing-actions">
              <Link to="/register" className="landing-cta landing-cta-primary">
                Get Started <span aria-hidden="true">→</span>
              </Link>
              <Link to="/login" className="landing-cta landing-cta-secondary">Login</Link>
            </div>
            <p className="landing-hero-note">For students. With mentors. Together.</p>
          </div>
        </section>

        <section className="landing-features landing-container" id="features" aria-labelledby="landing-features-title">
          <p className="landing-section-label">Built for your journey</p>
          <h2 id="landing-features-title">The support to take your next step.</h2>
          <p className="landing-section-description">From your first question to your next milestone, find your way with Mentora.</p>
          <div className="landing-feature-grid">
            {features.map(feature => (
              <article className="landing-feature-card" key={feature.title}>
                <span className="landing-feature-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                    <path d={feature.icon} />
                  </svg>
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-about" id="about" aria-labelledby="landing-about-title">
          <div className="landing-container landing-about-content">
            <div>
              <p className="landing-section-label">About Mentora</p>
              <h2 id="landing-about-title">You don’t have to figure it all out alone.</h2>
            </div>
            <p>
              Mentora brings students, senior students, alumni and industry experts
              together in one mentorship community. Through meaningful connections
              and practical guidance, we help turn today’s questions into tomorrow’s possibilities.
            </p>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <p>Mentora – Learn Together, Grow Together.</p>
        <div className="landing-footer-credit">
          <p>Designed &amp; Developed by <strong>MD SADMAN SHAID</strong></p>
          <div className="landing-footer-contact">
            <p>Email: <a href="mailto:mdsadmanshaid@gmail.com">mdsadmanshaid@gmail.com</a></p>
            <p>GitHub: <a href="https://github.com/SADMAN-CPU" target="_blank" rel="noopener noreferrer">https://github.com/SADMAN-CPU</a></p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
