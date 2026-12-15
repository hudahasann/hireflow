import { Link } from 'react-router-dom';
import { Ring } from '../ui';

const features = [
  ['CV parsing and scoring', 'Upload a PDF and HireFlow reads the name, email and skills, then scores the match against the job from 0 to 100.'],
  ['Bias free shortlisting', 'Scores use skills and experience only. Names are hidden during review. 80 and above is shortlisted, below 50 gets a polite rejection.'],
  ['Self scheduling interviews', 'Shortlisted candidates pick a slot from HR availability. A meeting link and confirmations go to both sides.'],
  ['One click offer letters', 'Click Hire, enter the salary, and a professional offer letter PDF is generated with the candidate details.'],
  ['Ghosting preventer', 'Any CV left under review for more than 3 days triggers a reminder to the HR manager.'],
  ['Live status tracking', 'Candidates follow their application from Under Review to Offered, and every automated email is logged.']
];
const steps = [
  ['HR posts a job', 'Choose required skills, minimum experience and interview slots.'],
  ['Candidate applies', 'Upload a PDF CV from the candidate dashboard.'],
  ['HireFlow screens', 'The CV is parsed, scored and routed to shortlist, review or rejection.'],
  ['HR decides', 'A human reviews the shortlist and clicks Hire. The software never decides alone.']
];
const faq = [
  ['Does the software decide who gets hired?', 'No. HireFlow screens CVs and schedules interviews, but only a human HR manager can click Hire.'],
  ['How is a CV scored?', 'Required skills make up 85 points and experience makes up 15. With an AI key configured, Claude reads the CV with the name and contact details removed.'],
  ['Are candidate names hidden?', 'Yes. During screening HR sees an anonymous ID, the score and the skills. The name appears once an interview is booked.'],
  ['Do candidates get emails?', 'Yes. Shortlist invitations, rejections, interview confirmations and offers are emailed when email sending is configured.'],
  ['What if a CV is ignored?', 'After 3 days under review, HireFlow reminds the HR manager automatically.']
];
const Row = ({ n, s, t, c }) => (
  <div className="mk"><b>{s}%</b><div style={{ flex: 1 }}><div>Candidate #{n}</div><small>{t}</small></div>
    <div className="bar"><i style={{ width: s + '%', background: c }} /></div></div>
);

export default function Landing() {
  return (
    <>
      <div className="hero"><div className="hi">
        <div>
          <h1>From CV to offer letter, without the inbox.</h1>
          <p>HireFlow screens applications, schedules interviews and drafts offers automatically. Your HR team only steps in to make the final call.</p>
          <div className="cta">
            <Link to="/login?mode=up">Get started</Link>
            <Link className="g" to="/login">Sign in</Link>
          </div>
        </div>
        <div>
          <div className="mock">
            <h3>Full Stack Developer, live pipeline</h3>
            <Row n="1042" s={92} t="Auto shortlisted, interview invite sent" c="#46c2a8" />
            <Row n="1043" s={67} t="Under review, waiting for HR" c="#e3a53f" />
            <Row n="1044" s={38} t="Polite rejection sent" c="#f0877e" />
          </div>
          <div className="mock" style={{ marginTop: '.8rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <Ring n={92} /><div><b>Interview booked</b><div style={{ color: 'var(--mut)', fontSize: '.9rem' }}>Tuesday 10:00, meeting link sent to both sides</div></div>
          </div>
        </div>
      </div></div>

      <div className="band">
        <h2>Everything between application and offer, handled.</h2>
        <p>HR teams lose most of their week to repetitive work. HireFlow takes it over.</p>
        <div className="grid">{features.map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
      </div>

      <div className="alt"><div className="band">
        <h2>How it works</h2>
        <div className="grid">{steps.map(([t, d], i) => <div className="card" key={t}><div className="n">{i + 1}</div><h3>{t}</h3><p>{d}</p></div>)}</div>
      </div></div>

      <div className="band">
        <h2>Built to be fair and accountable.</h2>
        <div className="grid">
          <div className="card"><h3>Bias elimination</h3><p>Matching looks at skills and experience only. Name, gender and age never reach the scorer, and the server hides names from HR until the interview stage.</p></div>
          <div className="card"><h3>Human in the loop</h3><p>Automation screens and schedules. A person always makes the hiring decision.</p></div>
          <div className="card"><h3>Data privacy</h3><p>Each HR account only sees the applications for its own jobs. Passwords are hashed and sessions use signed tokens.</p></div>
        </div>
      </div>

      <div className="band">
        <h2>Questions, answered.</h2>
        <section>
          {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><pre>{a}</pre></details>)}
        </section>
      </div>

      <div className="alt"><div className="band" style={{ textAlign: 'center' }}>
        <h2 style={{ margin: '0 auto 1rem' }}>Ready to hire without the busywork?</h2>
        <div className="cta" style={{ justifyContent: 'center' }}><Link to="/login?mode=up">Create your account</Link></div>
      </div></div>
      <footer>HireFlow, the autonomous recruitment engine</footer>
    </>
  );
}
