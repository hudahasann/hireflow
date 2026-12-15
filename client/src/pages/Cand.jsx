import { useEffect, useState } from 'react';
import { api, openOffer } from '../api';
import { useAuth } from '../auth';
import { Empty, Kpis, Ring, cls, fd, toast } from '../ui';

const NAV = [
  { group: 'Applicant Portal', items: [
    ['overview', 'Overview'],
    ['jobs', 'Open Roles'],
    ['applications', 'My Applications'],
    ['interviews', 'Interviews'],
    ['messages', 'Messages & Alerts']
  ]}
];

const UploadIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

export default function Cand() {
  const { user, refresh } = useAuth();
  const [tab, setTab] = useState('overview');
  const [jobs, setJobs] = useState([]), [apps, setApps] = useState([]), [alerts, setAlerts] = useState([]);
  const [q, setQ] = useState(''), [files, setFiles] = useState({}), [pick, setPick] = useState({});
  const [busy, setBusy] = useState(''), [ready, setReady] = useState(false);

  const load = () => Promise.all([
    api.get('/jobs'),
    api.get('/applications'),
    api.get('/hrm/notifications').catch(() => [])
  ]).then(([j, a, n]) => {
    setJobs(j); setApps(a); setAlerts(n); setReady(true);
  });

  useEffect(() => { load().catch(e => toast(e.message)); }, []);

  const act = async (k, fn, m, reloadUser = false) => {
    setBusy(k);
    try {
      await fn();
      toast(m);
      if (reloadUser && refresh) await refresh();
      await load();
    } catch (e) { toast(e.message); }
    setBusy('');
  };

  if (!ready) return <div className="workspace"><p className="mut">Loading your applicant workspace...</p></div>;

  const byJob = Object.fromEntries(apps.map(a => [a.job?._id || a.job, a]));
  const filteredJobs = jobs.filter(j => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return j.title.toLowerCase().includes(s) || (j.department || '').toLowerCase().includes(s) || (j.skills || []).some(sk => sk.includes(s));
  });
  const interviews = apps.filter(a => a.status === 'Interview Scheduled' || a.status === 'Shortlisted');
  const offers = apps.filter(a => ['Offered', 'Offer Sent', 'Hired'].includes(a.status));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div style={{ padding: '.35rem .75rem .65rem', borderBottom: '1px solid var(--ln)', marginBottom: '.35rem' }}>
          <div style={{ fontWeight: 700, fontSize: '.96rem' }}>{user.name}</div>
          <div className="mut" style={{ fontSize: '.8rem' }}>{user.email}</div>
        </div>
        {NAV.map(g => (
          <div key={g.group}>
            <div className="sb-group">{g.group}</div>
            {g.items.map(([id, label]) => (
              <button key={id} className={'sb-btn' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>
                <span>{label}</span>
                {id === 'jobs' && <span className="pill">{jobs.length}</span>}
                {id === 'applications' && apps.length > 0 && <span className="pill">{apps.length}</span>}
                {id === 'interviews' && interviews.length > 0 && <span className="pill">{interviews.length}</span>}
              </button>
            ))}
          </div>
        ))}
      </aside>

      <div className="workspace" style={{ paddingTop: '2rem' }}>
        {tab === 'overview' && (
          <>
            <div className="ph">
              <div><h1>Welcome back, {user.name}</h1><p className="mut">Explore open positions, submit your resume for instant AI screening, and manage interviews.</p></div>
              <button className="p" onClick={() => setTab('jobs')}>Browse Open Roles</button>
            </div>

            <Kpis items={[
              ['Open Roles', jobs.length, 'Active positions'],
              ['Applications', apps.length, 'Submitted resumes'],
              ['Shortlisted', apps.filter(a => a.status === 'Shortlisted').length, 'Action needed'],
              ['Interviews', apps.filter(a => a.status === 'Interview Scheduled').length, 'Confirmed slots'],
              ['Offers', offers.length, 'Ready to review']
            ]} />

            <div className="grid2">
              <section>
                <div className="jh"><h3>Recent Applications</h3><button onClick={() => setTab('applications')}>View all</button></div>
                {!apps.length ? <Empty title="No applications yet" text="Submit your resume to any open role to view your AI match score." /> : apps.slice(0, 3).map(a => (
                  <div className="mail" key={a._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '.75rem' }}>
                    <div>
                      <b>{a.job?.title || 'Position'}</b>
                      <div className="mut" style={{ fontSize: '.83rem' }}>Applied {fd(a.createdAt)} · <span className={'badge-pill ' + cls(a.status)}>{a.status}</span></div>
                    </div>
                    <Ring n={a.score} />
                  </div>
                ))}
              </section>

              <section>
                <div className="jh"><h3>Featured Open Roles</h3><button onClick={() => setTab('jobs')}>Explore all</button></div>
                {!jobs.length ? <Empty title="No open roles right now" text="New positions appear here as soon as HR publishes them." /> : jobs.slice(0, 3).map(j => (
                  <div className="mail" key={j._id}>
                    <div className="jh" style={{ marginBottom: '.25rem' }}>
                      <b>{j.title}</b>
                      <span className="pill">{j.department || 'General'}</span>
                    </div>
                    <div className="mut" style={{ fontSize: '.83rem' }}>{j.minYears ?? 0} yr(s) min exp · {(j.skills || []).slice(0, 4).join(', ')}</div>
                  </div>
                ))}
              </section>
            </div>
          </>
        )}

        {tab === 'jobs' && (
          <>
            <div className="ph">
              <div><h1>Open Roles</h1><p className="mut">Attach a text-based PDF resume to apply and receive an instant AI match score.</p></div>
              <input style={{ maxWidth: 320 }} value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by title, department, or skill..." />
            </div>

            {!filteredJobs.length && <Empty title="No matching roles found" text="Try clearing your search filter or check back soon." />}
            {filteredJobs.map(j => {
              const applied = byJob[j._id];
              const picked = files[j._id];
              const meta = [j.company, j.department || 'General', `${j.minYears ?? 0} yr${j.minYears === 1 ? '' : 's'} min exp`].filter(Boolean).join(' · ');
              return (
                <section key={j._id}>
                  <div className="jh">
                    <div>
                      <h3>{j.title}</h3>
                      <div className="mut">{meta}</div>
                    </div>
                    {applied ? <span className={'badge-pill ' + cls(applied.status)}>{applied.status}</span> : <span className="pill">Open</span>}
                  </div>
                  {j.description && <p className="mut">{j.description}</p>}
                  <div style={{ margin: '.55rem 0 1rem' }}>{(j.skills || []).map(s => <span className="chip y" key={s}>{s}</span>)}</div>
                  {applied ? (
                    <div className="row">
                      <span className="mut">Applied on {fd(applied.createdAt)} (Match Score: <b>{applied.score}%</b>)</span>
                      <button onClick={() => setTab('applications')}>Track Application</button>
                    </div>
                  ) : (
                    <div className="row">
                      <label className="btn" style={{ borderStyle: picked ? 'solid' : 'dashed', borderColor: picked ? 'var(--ac)' : '#bfc7c4', background: picked ? 'var(--ac-soft)' : 'var(--bg)', color: picked ? 'var(--ac)' : 'var(--ink)' }}>
                        <UploadIcon />
                        <span>{picked ? picked.name : 'Attach Resume (PDF)'}</span>
                        <input type="file" accept="application/pdf" style={{ display: 'none' }} onChange={e => setFiles({ ...files, [j._id]: e.target.files?.[0] })} />
                      </label>
                      <button className="p" disabled={busy === j._id} onClick={() => act(j._id, async () => {
                        if (!files[j._id]) throw new Error('Attach your PDF resume first.');
                        const fdObj = new FormData();
                        fdObj.append('job', j._id);
                        fdObj.append('cv', files[j._id]);
                        await api.post('/applications', fdObj);
                        setTab('applications');
                      }, 'Application submitted & screened!')}>
                        {busy === j._id ? 'Submitting...' : 'Apply Now'}
                      </button>
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}

        {tab === 'applications' && (
          <>
            <div className="ph">
              <div><h1>My Applications</h1><p className="mut">Live status tracking, interview slot booking, and offer acceptance.</p></div>
            </div>
            {!apps.length && <Empty title="No applications submitted yet" text="Go to Open Roles to apply with your resume." />}
            {apps.map(a => (
              <section key={a._id}>
                <div className="jh">
                  <div>
                    <h3>{a.job?.title || 'Position'} <span className={'badge-pill ' + cls(a.status)}>{a.status}</span></h3>
                    <div className="mut">{a.job?.department || 'General'} · Applied {fd(a.createdAt)}</div>
                  </div>
                  <div className="row"><Ring n={a.score} /><span className="pill">Match Score</span></div>
                </div>

                {a.summary && <p className="mut">{a.summary}</p>}
                {a.matched?.length > 0 && (
                  <div style={{ marginBottom: '.75rem' }}>
                    {a.matched.map(m => <span className="chip g" key={m}>{m}</span>)}
                  </div>
                )}

                {a.status === 'Shortlisted' && (
                  <div className="mail">
                    <b>Action Required: Book Your Interview Slot</b>
                    {a.job?.slots?.length ? (
                      <div className="row" style={{ marginTop: '.5rem' }}>
                        <select style={{ maxWidth: 290 }} value={pick[a._id] || ''} onChange={e => setPick({ ...pick, [a._id]: e.target.value })}>
                          <option value="">-- Select an available date & time --</option>
                          {a.job.slots.map(s => <option key={s} value={s}>{fd(s)}</option>)}
                        </select>
                        <button className="p" disabled={busy === a._id} onClick={() => act(a._id, () => api.post(`/applications/${a._id}/book`, { slot: pick[a._id] }), 'Interview confirmed!')}>Confirm Slot</button>
                      </div>
                    ) : <p className="mut" style={{ marginTop: '.35rem' }}>HR is adding new interview slots shortly. You will be notified by email.</p>}
                  </div>
                )}

                {a.status === 'Interview Scheduled' && (
                  <div className="mail">
                    <b>Confirmed Interview: {fd(a.slot)}</b>
                    <div className="row" style={{ marginTop: '.5rem' }}>
                      {a.meet && <a className="btn p" href={a.meet} target="_blank" rel="noreferrer">Join Google Meet</a>}
                    </div>
                  </div>
                )}

                {['Offered', 'Offer Sent', 'Hired'].includes(a.status) && a.offer?.salary && (
                  <div className="mail">
                    <b>Official Employment Offer: {a.offer.designation} ({a.offer.salary})</b>
                    <div className="mut">Department: {a.offer.department} · Joining Date: {a.offer.joiningDate}</div>
                    <div className="row" style={{ marginTop: '.6rem' }}>
                      <button onClick={() => openOffer(a._id)}>Download Offer Letter PDF</button>
                      {!a.accepted && a.status !== 'Hired' && (
                        <button className="p" disabled={busy === a._id} onClick={() => act(a._id, () => api.post(`/applications/${a._id}/accept`, {}), 'Offer accepted! Welcome aboard — unlocking Employee Portal...', true)}>
                          Accept Offer & Join Team
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            ))}
          </>
        )}

        {tab === 'interviews' && (
          <>
            <div className="ph">
              <div><h1>Interviews & Scheduling</h1><p className="mut">Manage upcoming interviews and join video calls directly.</p></div>
            </div>
            {!interviews.length && <Empty title="No interviews scheduled yet" text="Once shortlisted for a role, you can choose your interview time slot here." />}
            {interviews.map(a => (
              <section key={a._id}>
                <div className="jh">
                  <div>
                    <h3>{a.job?.title}</h3>
                    <div className="mut">{a.slot ? `Scheduled for ${fd(a.slot)}` : 'Awaiting your slot selection'}</div>
                  </div>
                  <span className={'badge-pill ' + cls(a.status)}>{a.status}</span>
                </div>
                {a.status === 'Interview Scheduled' && a.meet && (
                  <a className="btn p" href={a.meet} target="_blank" rel="noreferrer">Join Google Meet</a>
                )}
                {a.status === 'Shortlisted' && (
                  <button className="p" onClick={() => setTab('applications')}>Choose Interview Slot</button>
                )}
              </section>
            ))}
          </>
        )}

        {tab === 'messages' && (
          <>
            <div className="ph">
              <div><h1>Messages & Alerts</h1><p className="mut">Status updates, interview invitations, and offer notifications.</p></div>
            </div>
            {!apps.length && !alerts.length && <Empty title="No messages yet" text="Application confirmations and interview updates will appear here." />}
            {alerts.map(n => (
              <section key={n._id}>
                <div className="jh"><h3>{n.title}</h3><span className="pill">{fd(n.createdAt)}</span></div>
                <p className="mut" style={{ margin: 0 }}>{n.message}</p>
              </section>
            ))}
            {apps.map(a => (
              <section key={a._id}>
                <div className="jh"><h3>Application Update: {a.job?.title}</h3><span className="pill">{fd(a.updatedAt || a.createdAt)}</span></div>
                <p className="mut" style={{ margin: 0 }}>
                  Current Status: <b>{a.status}</b> · AI Match Score: <b>{a.score}%</b>. {a.summary}
                </p>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
