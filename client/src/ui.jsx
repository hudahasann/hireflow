export const STAGES = [
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Interview Completed',
  'Selected',
  'Offer Sent',
  'Hired',
  'Rejected'
];

export const fd = t => t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '-';
export const fdate = t => t ? new Date(t).toLocaleDateString([], { dateStyle: 'medium' }) : '-';
export const cls = s => String(s || '').replace(/ /g, '');

export const toast = m => {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = m;
  t.style.display = 'block';
  setTimeout(() => (t.style.display = 'none'), 3400);
};

export const Logo = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#0f6b5c" />
    <path d="M9 17l4.5 4.5L23 11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="24" cy="9" r="2.3" fill="#8fe3bf" />
  </svg>
);

export const Ring = ({ n }) => (
  <div className="rg" style={{ '--p': Math.round((n || 0) * 3.6) + 'deg' }}><span>{n || 0}</span></div>
);

export const Kpis = ({ items }) => (
  <div className="kp">{items.map(([l, v, sub]) => (
    <div className="k" key={l}>
      <span>{l}</span>
      <b>{v}</b>
      {sub && <small className="mut">{sub}</small>}
    </div>
  ))}</div>
);

export const Empty = ({ title, text }) => (
  <div className="em"><h3>{title}</h3><p>{text}</p></div>
);
