import { useEffect, useMemo, useState } from 'react';
import { api, exportReportCsv, openGeneratedDoc, openOffer } from '../api';
import { useAuth } from '../auth';
import { Empty, Kpis, Ring, STAGES, cls, fd, fdate, toast } from '../ui';

const NAV_ITEMS = [
  { group: 'Overview', id: 'dashboard', label: 'HR Dashboard', empLabel: 'My Portal', roles: ['super_admin', 'hr', 'recruiter', 'employee'] },
  { group: 'Talent & Hiring', id: 'recruitment', label: 'Recruitment Positions', roles: ['super_admin', 'hr', 'recruiter'] },
  { group: 'Talent & Hiring', id: 'screening', label: 'AI CV Screening', roles: ['super_admin', 'hr', 'recruiter'] },
  { group: 'Talent & Hiring', id: 'candidates', label: 'Candidate Pipeline', roles: ['super_admin', 'hr', 'recruiter'] },
  { group: 'Talent & Hiring', id: 'interviews', label: 'Interview Management', roles: ['super_admin', 'hr', 'recruiter'] },
  { group: 'Workforce Ops', id: 'employees', label: 'Employee Directory', empLabel: 'My Employment Record', roles: ['super_admin', 'hr', 'employee'] },
  { group: 'Workforce Ops', id: 'attendance', label: 'Attendance Tracking', empLabel: 'My Attendance', roles: ['super_admin', 'hr', 'employee'] },
  { group: 'Workforce Ops', id: 'leaves', label: 'Leave Management', empLabel: 'My Leaves', roles: ['super_admin', 'hr', 'employee'] },
  { group: 'Automation & AI', id: 'documents', label: 'Document Automation', empLabel: 'My Documents', roles: ['super_admin', 'hr', 'employee'] },
  { group: 'Automation & AI', id: 'notifications', label: 'Notification Center', empLabel: 'Notifications', roles: ['super_admin', 'hr', 'recruiter', 'employee'] },
  { group: 'Automation & AI', id: 'assistant', label: 'AI HR Assistant', roles: ['super_admin', 'hr', 'recruiter'] },
  { group: 'Governance', id: 'reports', label: 'Reports & Analytics', roles: ['super_admin', 'hr', 'recruiter'] },
  { group: 'Governance', id: 'settings', label: 'Settings & Security', empLabel: 'Account & Password', roles: ['super_admin', 'hr', 'employee'] }
];

export default function HR() {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [ready, setReady] = useState(false);

  const [dash, setDash] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [docs, setDocs] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [reports, setReports] = useState(null);
  const [settingsData, setSettingsData] = useState({ settings: {}, logs: [] });
  const [usersList, setUsersList] = useState([]);

  const [jobForm, setJobForm] = useState({ title: '', department: 'Engineering', description: '', minYears: '1', skills: '', deadline: '', slot: '' });
  const [jobSlots, setJobSlots] = useState([]);
  const [slotInput, setSlotInput] = useState({});
  const [editJob, setEditJob] = useState(null);

  const [screenJobId, setScreenJobId] = useState('');
  const [bulkFiles, setBulkFiles] = useState([]);
  const [screeningBusy, setScreeningBusy] = useState(false);

  const [candSearch, setCandSearch] = useState('');
  const [candStage, setCandStage] = useState('ALL');
  const [selectedCand, setSelectedCand] = useState(null);
  const [candNote, setCandNote] = useState('');
  const [offerForm, setOfferForm] = useState({ salary: '', designation: '', joiningDate: '', department: 'Engineering', markHired: false });

  const [empForm, setEmpForm] = useState({ name: '', email: '', phone: '', department: 'Engineering', position: '', joiningDate: '', salary: '', password: '', accountRole: 'employee' });
  const [deptForm, setDeptForm] = useState({ name: '', head: '', description: '' });

  const [attForm, setAttForm] = useState({ employeeId: '', date: new Date().toISOString().slice(0, 10), status: 'Present', checkIn: '09:00', checkOut: '17:30', correctionNote: '' });
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'Annual', startDate: '', endDate: '', reason: '' });

  const [docForm, setDocForm] = useState({
    templateType: 'Offer Letter', recipientName: '', recipientEmail: '', designation: '',
    department: 'Engineering', salary: '', joiningDate: '', employeeCode: '', customBody: ''
  });

  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([
    { sender: 'bot', text: `Hello ${user.name}! I am your HireFlow AI HR Assistant. Ask me to summarize candidate profiles, explain CV match scores, check employee stats, or list pending HR tasks.` }
  ]);

  const [newUserForm, setNewUserForm] = useState({ name: '', email: '', password: '', role: 'recruiter', department: 'Human Resources' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [profileForm, setProfileForm] = useState({ name: user.name || '', phone: user.phone || '', department: user.department || '', position: user.position || '' });

  const isStaff = ['super_admin', 'hr', 'recruiter'].includes(user.role);
  const isHR = ['super_admin', 'hr'].includes(user.role);
  const minDt = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

  const loadAll = async () => {
    const calls = [
      api.get('/hrm/dashboard'),
      api.get('/jobs'),
      api.get('/applications'),
      api.get('/hrm/employees'),
      api.get('/hrm/departments'),
      api.get('/hrm/attendance'),
      api.get('/hrm/leaves'),
      api.get('/hrm/documents'),
      api.get('/hrm/notifications'),
      api.get('/hrm/settings')
    ];
    if (isStaff) calls.push(api.get('/hrm/reports/summary'));
    if (isHR) calls.push(api.get('/auth/users'));

    const res = await Promise.all(calls);
    setDash(res[0]);
    setJobs(res[1]);
    if (!screenJobId && res[1]?.[0]?._id) setScreenJobId(res[1][0]._id);
    setApps(res[2]);
    setEmployees(res[3]);
    setDepartments(res[4]);
    setAttendance(res[5]);
    setLeaves(res[6]);
    setDocs(res[7]);
    setNotifs(res[8]);
    setSettingsData(res[9]);
    if (isStaff) setReports(res[10]);
    if (isHR) setUsersList(res[11] || []);
    setReady(true);
  };

  useEffect(() => { loadAll().catch(e => toast(e.message)); }, []);

  const run = async (fn, okMsg) => {
    try {
      await fn();
      if (okMsg) toast(okMsg);
      await loadAll();
    } catch (e) {
      toast(e.message);
    }
  };

  const allowedNav = useMemo(() => NAV_ITEMS.filter(n => n.roles.includes(user.role)), [user.role]);
  const unreadCount = notifs.filter(n => !n.read).length;

  const filteredCandidates = useMemo(() => {
    return apps.filter(a => {
      const matchStage = candStage === 'ALL' || a.status === candStage;
      const q = candSearch.toLowerCase();
      const matchText = !q || (a.name + ' ' + a.email + ' ' + (a.skills || []).join(' ') + ' ' + (a.job?.title || '')).toLowerCase().includes(q);
      return matchStage && matchText;
    });
  }, [apps, candStage, candSearch]);

  if (!ready) return <div className="workspace" onKeyDown={e => {
        if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.target.type === 'file') return;
        const form = e.target.closest('form, section');
        if (!form) return;
        const fields = Array.from(form.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([disabled]), select:not([disabled])'));
        const idx = fields.indexOf(e.target);
        if (idx > -1 && idx < fields.length - 1) {
          e.preventDefault();
          fields[idx + 1].focus();
        }
      }}><p className="mut">Loading HireFlow HRM Workspace...</p></div>;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        {['Overview', 'Talent & Hiring', 'Workforce Ops', 'Automation & AI', 'Governance'].map(grp => {
          const items = allowedNav.filter(i => i.group === grp);
          if (!items.length) return null;
          return (
            <div key={grp}>
              <div className="sb-group">{grp}</div>
              {items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={'sb-btn' + (tab === item.id ? ' on' : '')}
                  onClick={() => setTab(item.id)}
                >
                  <span>{user.role === 'employee' && item.empLabel ? item.empLabel : item.label}</span>
                  {item.id === 'notifications' && unreadCount > 0 && <span className="pill">{unreadCount}</span>}
                </button>
              ))}
            </div>
          );
        })}
      </aside>

      <div className="workspace">
                {tab === 'dashboard' && dash && user.role === 'employee' && (
          <>
            <div className="ph">
              <div>
                <h1>Welcome back, {user.name}</h1>
                <p className="mut">
                  {user.company || 'HireFlow'} Employee Self-Service Portal
                  {dash.employeeProfile?.employeeCode ? ` · ID: ${dash.employeeProfile.employeeCode}` : ''}
                  {dash.employeeProfile?.department ? ` · ${dash.employeeProfile.department}` : ''}
                  {dash.employeeProfile?.position ? ` (${dash.employeeProfile.position})` : ''}
                </p>
              </div>
              <div className="row">
                <button className="p" onClick={() => setTab('attendance')}>Daily Check-In / Out</button>
                <button onClick={() => setTab('leaves')}>Request Leave</button>
              </div>
            </div>

            <Kpis items={[
              ["Today's Status", dash.todayRecord?.status || 'Not Checked In', dash.todayRecord?.checkIn ? `In: ${new Date(dash.todayRecord.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Mark attendance in My Attendance'],
              ['Days Present', dash.kpis?.presentDays ?? 0, `${dash.kpis?.lateDays ?? 0} Late arrivals`],
              ['Approved Leaves', dash.kpis?.approvedLeaves ?? 0, 'Total approved days'],
              ['Pending Leaves', dash.kpis?.pendingLeaves ?? 0, 'Awaiting HR review'],
              ['My Documents', docs.length, 'Letters & certificates']
            ]} />

            <div className="grid2">
              <section>
                <h3>My Employment Profile</h3>
                {dash.employeeProfile ? (
                  <div className="mail">
                    <div><b>Employee ID:</b> {dash.employeeProfile.employeeCode}</div>
                    <div><b>Department:</b> {dash.employeeProfile.department}</div>
                    <div><b>Designation:</b> {dash.employeeProfile.position}</div>
                    <div><b>Status:</b> <span className={'badge-pill ' + cls(dash.employeeProfile.status)}>{dash.employeeProfile.status}</span></div>
                    <div><b>Joined:</b> {fdate(dash.employeeProfile.joiningDate)}</div>
                  </div>
                ) : (
                  <p className="mut">Your account is linked to {user.company}. Update your details in Account & Password.</p>
                )}
                <div className="row" style={{ marginTop: '.75rem' }}>
                  <button onClick={() => setTab('documents')}>View My Documents</button>
                  <button onClick={() => setTab('settings')}>Edit Profile</button>
                </div>
              </section>

              <section>
                <h3>Recent Notifications</h3>
                {dash.notifications?.length ? dash.notifications.slice(0, 6).map(n => (
                  <div className="mail" key={n._id}>
                    <b>{n.title}</b> <span className="pill">{n.category}</span>
                    <div className="mut">{n.message}</div>
                  </div>
                )) : <p className="mut">No personal notifications yet.</p>}
              </section>
            </div>
          </>
        )}

        {tab === 'dashboard' && dash && isStaff && (
          <>
            <div className="ph">
              <div>
                <h1>{user.company || 'HireFlow'} HR Command Center</h1>
                <p className="mut">Real-time workforce, recruitment pipeline, attendance, and automation overview</p>
              </div>
              <div className="row">
                <button className="p" onClick={() => setTab(isStaff ? 'screening' : 'attendance')}>
                  {isStaff ? 'Screen New CVs' : 'Daily Check-In'}
                </button>
                <button onClick={() => setTab('assistant')}>Ask AI Assistant</button>
              </div>
            </div>

            <Kpis items={[
              ['Total Employees', dash.kpis.totalEmployees, `${dash.kpis.activeEmployees} Active`],
              ['Total Candidates', dash.kpis.totalCandidates, `${dash.kpis.newApplications} New`],
              ['Active Positions', dash.kpis.activeJobs, 'Open requisitions'],
              ['Shortlisted', dash.kpis.shortlistedCandidates, 'Ready to interview'],
              ['Upcoming Interviews', dash.kpis.upcomingInterviews, 'Scheduled slots'],
              ['Pending Leaves', dash.kpis.pendingLeaves, 'Awaiting approval'],
              ["Today's Attendance", dash.kpis.presentToday, `${dash.kpis.lateToday} Late arrivals`]
            ]} />

            <div className="grid2">
              <section>
                <h3>Recruitment Pipeline Funnel</h3>
                <p className="mut">Live distribution across candidate application stages</p>
                {Object.entries(dash.stageCounts || {}).map(([stage, count]) => {
                  const pct = dash.kpis.totalCandidates ? Math.round((count / dash.kpis.totalCandidates) * 100) : 0;
                  return (
                    <div className="chart-row" key={stage}>
                      <span className="chart-lbl">{stage}</span>
                      <div className="chart-track"><div className="chart-fill" style={{ width: `${pct}%` }} /></div>
                      <b>{count}</b>
                    </div>
                  );
                })}
              </section>

              <section>
                <h3>Department Headcount Distribution</h3>
                <p className="mut">Active workforce breakdown by organizational unit</p>
                {dash.departmentStats?.length ? dash.departmentStats.map(d => {
                  const pct = dash.kpis.totalEmployees ? Math.round((d.count / dash.kpis.totalEmployees) * 100) : 0;
                  return (
                    <div className="chart-row" key={d.name}>
                      <span className="chart-lbl">{d.name}</span>
                      <div className="chart-track"><div className="chart-fill" style={{ width: `${pct}%` }} /></div>
                      <b>{d.count}</b>
                    </div>
                  );
                }) : <Empty title="No department headcount yet" text="Add employees or hire candidates to populate department analytics." />}
              </section>
            </div>

            <div className="grid2">
              <section>
                <h3>Recent System Activities</h3>
                {dash.recentActivities?.length ? dash.recentActivities.map(act => (
                  <div className="mail" key={act._id}>
                    <b>{act.action}</b> <span className="pill">{act.module}</span>
                    <div className="mut">{act.actorName} ({act.actorRole}) - {fd(act.createdAt)}</div>
                    {act.details && <div className="mut">{act.details}</div>}
                  </div>
                )) : <p className="mut">No activity recorded yet.</p>}
              </section>

              <section>
                <h3>Recent Notifications</h3>
                {dash.notifications?.length ? dash.notifications.slice(0, 6).map(n => (
                  <div className="mail" key={n._id}>
                    <b>{n.title}</b> <span className="pill">{n.category}</span>
                    <div className="mut">{n.message}</div>
                  </div>
                )) : <p className="mut">No notifications yet.</p>}
              </section>
            </div>
          </>
        )}

        {tab === 'recruitment' && isStaff && (
          <>
            <div className="ph">
              <div><h1>Recruitment Management</h1><p className="mut">Internal job requisitions, required skills, deadlines, and stage progress</p></div>
            </div>
            <div className="cols">
              <div className="scroll-pane">
                {!jobs.length && <Empty title="No recruitment positions yet" text="Create your first internal job requirement on the right." />}
                {jobs.map(j => {
                  const jobApps = apps.filter(a => String(a.job?._id || a.job) === String(j._id));
                  return (
                    <section key={j._id}>
                      <div className="jh">
                        <div>
                          <h2>{j.title} <span className={'badge-pill ' + cls(j.status)}>{j.status}</span></h2>
                          <div className="mut">Dept: {j.department} · Min Exp: {j.minYears} yrs · Deadline: {j.deadline ? fdate(j.deadline) : 'Rolling'} · {j.slots?.length ? ` interview slot` : 'No interview slots'}</div>
                        </div>
                        <div className="row">
                          <span className="pill">{jobApps.length} candidates</span>
                          <button type="button" title="Edit job & interview slots" aria-label="Edit job" style={{ padding: '.42rem .6rem' }} onClick={() => setEditJob({
                            _id: j._id,
                            title: j.title,
                            department: j.department || 'Engineering',
                            skills: (j.skills || []).join(', '),
                            minYears: j.minYears ?? 0,
                            deadline: j.deadline ? new Date(j.deadline).toISOString().slice(0, 10) : '',
                            description: j.description || '',
                            slots: j.slots || [],
                            newSlot: ''
                          })}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      {j.description && <p className="mut">{j.description}</p>}
                      <div style={{ margin: '.45rem 0 .85rem' }}>{(j.skills || []).map(s => <span className="chip y" key={s}>{s}</span>)}</div>
                      <div className="row">
                        <button className="p" onClick={() => { setScreenJobId(j._id); setTab('screening'); }}>Screen CVs for Role</button>
                        <button onClick={() => run(() => api.patch(`/jobs/${j._id}`, { status: j.status === 'Active' ? 'Closed' : 'Active' }), 'Position status updated.')}>
                          {j.status === 'Active' ? 'Close Position' : 'Reopen Position'}
                        </button>
                      </div>
                    </section>
                  );
                })}
              </div>

              <aside className="sd">
                <section>
                  <h2>Create Job Requirement</h2>
                  <label className="fl">Position Title<input value={jobForm.title} onChange={e => setJobForm({ ...jobForm, title: e.target.value })} placeholder="e.g. Senior React Developer" /></label>
                  <label className="fl">Department<input value={jobForm.department} onChange={e => setJobForm({ ...jobForm, department: e.target.value })} placeholder="Engineering" /></label>
                  <label className="fl">Required Skills (comma-separated)<input value={jobForm.skills} onChange={e => setJobForm({ ...jobForm, skills: e.target.value })} placeholder="react, node.js, mongodb, typescript" /></label>
                  <label className="fl">Minimum Experience (Years)<input type="number" min="0" value={jobForm.minYears} onChange={e => setJobForm({ ...jobForm, minYears: e.target.value })} /></label>
                  <label className="fl">Application Deadline<input type="date" value={jobForm.deadline} onChange={e => setJobForm({ ...jobForm, deadline: e.target.value })} /></label>
                  <label className="fl">Job Description<textarea rows="3" value={jobForm.description} onChange={e => setJobForm({ ...jobForm, description: e.target.value })} placeholder="Responsibilities and qualifications..." /></label>
                  <label className="fl">Initial Interview Slot<input type="datetime-local" min={minDt} value={jobForm.slot} onChange={e => setJobForm({ ...jobForm, slot: e.target.value })} /></label>
                  <div className="row">
                    <button type="button" onClick={() => {
                      if (!jobForm.slot) return toast('Pick a slot date/time first.');
                      setJobSlots([...jobSlots, jobForm.slot]);
                      setJobForm({ ...jobForm, slot: '' });
                    }}>Add Slot</button>
                    {jobSlots.map(s => <span className="chip" key={s}>{fd(s)}</span>)}
                  </div>
                  <button className="p big" onClick={() => run(async () => {
                    await api.post('/jobs', {
                      ...jobForm,
                      slots: jobForm.slot ? [...jobSlots, jobForm.slot] : jobSlots
                    });
                    setJobForm({ title: '', department: 'Engineering', description: '', minYears: '1', skills: '', deadline: '', slot: '' });
                    setJobSlots([]);
                  }, 'Job requirement created.')}>Save Job Requirement</button>
                </section>
              </aside>
            </div>
          </>
        )}

        {tab === 'screening' && isStaff && (
          <>
            <div className="ph">
              <div><h1>AI CV Screening & Parsing Engine</h1><p className="mut">Upload single or batch PDF resumes, extract structured data, detect duplicates, and review AI match scores</p></div>
            </div>

            <section>
              <h2>Batch Upload CVs for Automated Screening</h2>
              <div className="row">
                <label className="fl" style={{ minWidth: 260 }}>Target Job Position
                  <select value={screenJobId} onChange={e => setScreenJobId(e.target.value)}>
                    <option value="">-- Select Position --</option>
                    {jobs.map(j => <option key={j._id} value={j._id}>{j.title} ({j.department})</option>)}
                  </select>
                </label>
                <label className="fl">Select PDF CVs (Multi-select supported)
                  <input type="file" accept="application/pdf" multiple onChange={e => setBulkFiles(Array.from(e.target.files || []))} />
                </label>
                <button
                  className="p"
                  disabled={screeningBusy}
                  onClick={() => run(async () => {
                    if (!screenJobId) throw new Error('Select a target job position first.');
                    if (!bulkFiles.length) throw new Error('Choose one or more PDF files.');
                    setScreeningBusy(true);
                    try {
                      const fdObj = new FormData();
                      fdObj.append('job', screenJobId);
                      bulkFiles.forEach(f => fdObj.append('cvs', f));
                      const out = await api.post('/applications/bulk-screen', fdObj);
                      setBulkFiles([]);
                      toast(`Parsed & scored ${out.processed} CV(s) for HR verification.`);
                    } finally {
                      setScreeningBusy(false);
                    }
                  })}
                >
                  {screeningBusy ? 'Parsing CVs...' : `Parse & Score ${bulkFiles.length || ''} CV(s)`}
                </button>
              </div>
            </section>

            <section>
              <h2>Screened & Parsed Candidate Results ({apps.length})</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Candidate</th><th>Applied Role</th><th>Extracted Skills & Exp</th><th>Education</th><th>Match Score</th><th>HR Action</th></tr>
                  </thead>
                  <tbody>
                    {apps.map(a => (
                      <tr key={a._id}>
                        <td>
                          <b>{a.name}</b>
                          {a.isDuplicate && <span className="badge-pill bad" style={{ marginLeft: 6 }}>Duplicate CV</span>}
                          <div className="mut">{a.email} {a.phone && `- ${a.phone}`}</div>
                        </td>
                        <td>{a.job?.title || '-'}</td>
                        <td>
                          <div>{a.yrs} yrs exp</div>
                          {(a.skills || []).slice(0, 6).map(s => (
                            <span className={'chip ' + ((a.matched || []).includes(s) ? 'g' : '')} key={s}>{s}</span>
                          ))}
                        </td>
                        <td className="mut">{a.education || '-'}</td>
                        <td>
                          <div className="row">
                            <Ring n={a.score} />
                            <div>
                              <span className={'badge-pill ' + (a.score >= 75 ? 'ok' : a.score >= 50 ? 'warn' : 'bad')}>
                                {a.score >= 75 ? 'AI Recommended' : a.score >= 50 ? 'Review' : 'Low Match'}
                              </span>
                              <div className="mut" style={{ maxWidth: 220 }}>{a.summary}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="row">
                            <button className="p" onClick={() => run(() => api.patch(`/applications/${a._id}/shortlist`), 'Shortlisted')}>Shortlist</button>
                            <button className="d" onClick={() => run(() => api.patch(`/applications/${a._id}/reject`), 'Rejected')}>Reject</button>
                            <button onClick={() => setSelectedCand(a)}>Inspect / Edit</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'candidates' && isStaff && (
          <>
            <div className="ph">
              <div><h1>Candidate Pipeline & Profiles</h1><p className="mut">Search, filter by recruitment stage, verify parsed profiles, and generate offers</p></div>
            </div>

            <section>
              <div className="row">
                <input
                  style={{ maxWidth: 320 }}
                  placeholder="Search by name, skill, email, or role..."
                  value={candSearch}
                  onChange={e => setCandSearch(e.target.value)}
                />
                <div className="tabs">
                  <button className={candStage === 'ALL' ? 'on' : ''} onClick={() => setCandStage('ALL')}>All ({apps.length})</button>
                  {STAGES.map(st => (
                    <button key={st} className={candStage === st ? 'on' : ''} onClick={() => setCandStage(st)}>
                      {st} ({apps.filter(a => a.status === st).length})
                    </button>
                  ))}
                </div>
              </div>

              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Candidate</th><th>Position</th><th>Score</th><th>Stage</th><th>Interview</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {filteredCandidates.map(a => (
                      <tr key={a._id}>
                        <td><b>{a.name}</b><div className="mut">{a.email}</div></td>
                        <td>{a.job?.title || '-'}</td>
                        <td><b>{a.score}%</b></td>
                        <td>
                          <select
                            value={a.status}
                            onChange={e => run(() => api.patch(`/applications/${a._id}`, { status: e.target.value }), `Moved to ${e.target.value}`)}
                          >
                            {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </td>
                        <td className="mut">{a.slot ? fd(a.slot) : 'Not scheduled'}</td>
                        <td>
                          <div className="row">
                            <button onClick={() => {
                              setSelectedCand(a);
                              setOfferForm({
                                salary: a.offer?.salary || '',
                                designation: a.offer?.designation || a.job?.title || '',
                                joiningDate: a.offer?.joiningDate || '',
                                department: a.offer?.department || a.job?.department || 'Engineering',
                                markHired: false
                              });
                            }}>Manage Profile</button>
                            {a.offer?.salary && <button onClick={() => openOffer(a._id)}>Offer PDF</button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'interviews' && isStaff && (
          <>
            <div className="ph">
              <div><h1>Interview Management</h1><p className="mut">Schedule or reschedule interviews, record feedback, and track evaluation outcomes</p></div>
            </div>
            <section>
              <h2>Active Interview Candidates</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Candidate</th><th>Role</th><th>Scheduled Time</th><th>Meeting Link</th><th>Result & Feedback</th><th>Schedule / Update</th></tr>
                  </thead>
                  <tbody>
                    {apps.filter(a => ['Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected'].includes(a.status)).map(a => (
                      <tr key={a._id}>
                        <td><b>{a.name}</b><div className="mut">{a.email}</div></td>
                        <td>{a.job?.title}</td>
                        <td>{a.slot ? fd(a.slot) : 'Awaiting schedule'}</td>
                        <td>{a.meet ? <a className="btn" href={a.meet} target="_blank" rel="noreferrer">Join Meet</a> : '-'}</td>
                        <td>
                          <select
                            value={a.interviewResult || 'Pending'}
                            onChange={e => run(() => api.patch(`/applications/${a._id}`, {
                              interviewResult: e.target.value,
                              status: e.target.value === 'Passed' ? 'Selected' : 'Interview Completed'
                            }), 'Interview outcome saved')}
                          >
                            {['Pending', 'Passed', 'Failed', 'On Hold'].map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                          {a.interviewFeedback && <div className="mut">{a.interviewFeedback}</div>}
                        </td>
                        <td>
                          <div className="row">
                            <input
                              type="datetime-local"
                              min={minDt}
                              onChange={e => {
                                if (e.target.value) run(() => api.patch(`/applications/${a._id}`, { slot: e.target.value, status: 'Interview Scheduled' }), 'Interview scheduled & candidate notified.');
                              }}
                            />
                            <button onClick={() => setSelectedCand(a)}>Notes</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'employees' && (
          <>
            <div className="ph">
              <div><h1>Employee Directory & Organization</h1><p className="mut">Centralized employee profiles, IDs, departments, employment status, and history</p></div>
            </div>

            {isHR && (
              <div className="grid2">
                <section>
                  <h2>Add New Employee</h2>
                  <div className="grid2">
                    <label className="fl">Full Name<input value={empForm.name} onChange={e => setEmpForm({ ...empForm, name: e.target.value })} placeholder="Employee name" /></label>
                    <label className="fl">Work Email<input type="email" value={empForm.email} onChange={e => setEmpForm({ ...empForm, email: e.target.value })} placeholder="name@company.com" /></label>
                    <label className="fl">Phone<input value={empForm.phone} onChange={e => setEmpForm({ ...empForm, phone: e.target.value })} placeholder="+92 300 1234567" /></label>
                    <label className="fl">Department<input value={empForm.department} onChange={e => setEmpForm({ ...empForm, department: e.target.value })} placeholder="Engineering" /></label>
                    <label className="fl">Job Position<input value={empForm.position} onChange={e => setEmpForm({ ...empForm, position: e.target.value })} placeholder="Software Engineer" /></label>
                    <label className="fl">Salary (PKR)<input value={empForm.salary} onChange={e => setEmpForm({ ...empForm, salary: e.target.value })} placeholder="PKR 150,000 / month" /></label>
                    <label className="fl">Joining Date<input type="date" value={empForm.joiningDate} onChange={e => setEmpForm({ ...empForm, joiningDate: e.target.value })} /></label>
                  </div>
                  <div className="grid2" style={{ marginBottom: '.5rem' }}>
                    <label className="fl">Portal Login Password (optional)<input type="password" value={empForm.password || ''} onChange={e => setEmpForm({ ...empForm, password: e.target.value })} placeholder="Set password for direct login" /></label>
                    <label className="fl">Portal Role Access
                      <select value={empForm.accountRole || 'employee'} onChange={e => setEmpForm({ ...empForm, accountRole: e.target.value })}>
                        <option value="employee">Employee (Self-Service Portal)</option>
                        <option value="recruiter">Recruiter (Hiring & Screening)</option>
                        <option value="hr">HR Manager (Full Access)</option>
                      </select>
                    </label>
                  </div>
                  <button className="p" onClick={() => run(async () => {
                    await api.post('/hrm/employees', empForm);
                    setEmpForm({ name: '', email: '', phone: '', department: 'Engineering', position: '', joiningDate: '', salary: '', password: '', accountRole: 'employee' });
                  }, 'Employee profile & portal access created.')}>+ Add Employee</button>
                </section>

                <section>
                  <h2>Departments ({departments.length})</h2>
                  <div className="row">
                    <input placeholder="Department name" value={deptForm.name} onChange={e => setDeptForm({ ...deptForm, name: e.target.value })} />
                    <input placeholder="Department head" value={deptForm.head} onChange={e => setDeptForm({ ...deptForm, head: e.target.value })} />
                    <button className="p" onClick={() => run(async () => {
                      await api.post('/hrm/departments', deptForm);
                      setDeptForm({ name: '', head: '', description: '' });
                    }, 'Department created.')}>Add</button>
                  </div>
                  <div style={{ height: 18 }} />
                  {departments.map(d => (
                    <div className="mail row" style={{ justifyContent: 'space-between' }} key={d._id}>
                      <div><b>{d.name}</b> {d.head && <span className="mut">- Head: {d.head}</span>}</div>
                      <button className="d" onClick={() => run(() => api.del(`/hrm/departments/${d._id}`), 'Department removed')}>Remove</button>
                    </div>
                  ))}
                </section>
              </div>
            )}

            <section>
              <h2>Employee Records ({employees.length})</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Employee</th><th>Department & Role</th><th>Joining Date</th><th>Salary (PKR)</th><th>Leave Balance</th><th>Status</th>{isHR && <th>Actions</th>}</tr>
                  </thead>
                  <tbody>
                    {employees.map(emp => (
                      <tr key={emp._id}>
                        <td><b>{emp.employeeCode}</b></td>
                        <td><b>{emp.name}</b><div className="mut">{emp.email}</div></td>
                        <td>{emp.department} - {emp.position}</td>
                        <td>{fdate(emp.joiningDate)}</td>
                        <td>{emp.salary || '-'}</td>
                        <td className="mut">A:{emp.leaveBalance?.annual} S:{emp.leaveBalance?.sick} C:{emp.leaveBalance?.casual}</td>
                        <td><span className={'badge-pill ' + cls(emp.status)}>{emp.status}</span></td>
                        {isHR && (
                          <td>
                            <div className="row">
                              <button onClick={() => run(() => api.patch(`/hrm/employees/${emp._id}`, { status: emp.status === 'Active' ? 'Inactive' : 'Active' }), 'Status updated')}>
                                Toggle Status
                              </button>
                              <button onClick={() => {
                                setDocForm({
                                  templateType: 'Experience Certificate',
                                  recipientName: emp.name,
                                  recipientEmail: emp.email,
                                  designation: emp.position,
                                  department: emp.department,
                                  salary: emp.salary,
                                  joiningDate: emp.joiningDate ? new Date(emp.joiningDate).toISOString().slice(0, 10) : '',
                                  employeeCode: emp.employeeCode,
                                  customBody: ''
                                });
                                setTab('documents');
                              }}>Issue Letter</button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'attendance' && (
          <>
            <div className="ph">
              <div><h1>Attendance Tracking</h1><p className="mut">Daily check-in/check-out logs, late detection, and HR attendance corrections</p></div>
              <div className="row">
                <button className="p" onClick={() => run(() => api.post('/hrm/attendance/check-in', {}), 'Checked in for today.')}>Check In Now</button>
                <button onClick={() => run(() => api.post('/hrm/attendance/check-out', {}), 'Checked out for today.')}>Check Out Now</button>
              </div>
            </div>

            {isHR && (
              <section>
                <h2>HR Attendance Entry / Correction</h2>
                <div className="row">
                  <select value={attForm.employeeId} onChange={e => setAttForm({ ...attForm, employeeId: e.target.value })}>
                    <option value="">-- Select Employee --</option>
                    {employees.map(e => <option key={e._id} value={e._id}>{e.employeeCode} - {e.name}</option>)}
                  </select>
                  <input type="date" value={attForm.date} onChange={e => setAttForm({ ...attForm, date: e.target.value })} />
                  <select value={attForm.status} onChange={e => setAttForm({ ...attForm, status: e.target.value })}>
                    {['Present', 'Late', 'Absent', 'Half Day'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <input type="time" value={attForm.checkIn} onChange={e => setAttForm({ ...attForm, checkIn: e.target.value })} />
                  <input type="time" value={attForm.checkOut} onChange={e => setAttForm({ ...attForm, checkOut: e.target.value })} />
                  <input placeholder="Correction note" value={attForm.correctionNote} onChange={e => setAttForm({ ...attForm, correctionNote: e.target.value })} />
                  <button className="p" onClick={() => run(() => api.post('/hrm/attendance/mark', attForm), 'Attendance record saved.')}>Save Record</button>
                </div>
              </section>
            )}

            <section>
              <h2>Attendance Log ({attendance.length})</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Date</th><th>Employee</th><th>Department</th><th>Check In</th><th>Check Out</th><th>Status</th><th>Audit</th></tr>
                  </thead>
                  <tbody>
                    {attendance.map(rec => (
                      <tr key={rec._id}>
                        <td>{rec.date}</td>
                        <td><b>{rec.employee?.name || '-'}</b> <span className="mut">{rec.employee?.employeeCode}</span></td>
                        <td>{rec.employee?.department || '-'}</td>
                        <td>{rec.checkIn ? new Date(rec.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                        <td>{rec.checkOut ? new Date(rec.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                        <td><span className={'badge-pill ' + cls(rec.status)}>{rec.status}</span></td>
                        <td className="mut">{rec.correctedBy ? `Edited by ${rec.correctedBy}` : 'Self-logged'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'leaves' && (
          <>
            <div className="ph">
              <div><h1>Leave Management</h1><p className="mut">Submit leave requests, track balances, and process HR approvals</p></div>
            </div>

            <section>
              <h2>Apply for Leave</h2>
              <div className="row">
                <select value={leaveForm.leaveType} onChange={e => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}>
                  {['Annual', 'Sick', 'Casual', 'Unpaid'].map(t => <option key={t} value={t}>{t} Leave</option>)}
                </select>
                <label className="fl">From<input type="date" value={leaveForm.startDate} onChange={e => setLeaveForm({ ...leaveForm, startDate: e.target.value })} /></label>
                <label className="fl">To<input type="date" value={leaveForm.endDate} onChange={e => setLeaveForm({ ...leaveForm, endDate: e.target.value })} /></label>
                <input style={{ minWidth: 260 }} placeholder="Reason for leave request..." value={leaveForm.reason} onChange={e => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
                <button className="p" onClick={() => run(async () => {
                  await api.post('/hrm/leaves', leaveForm);
                  setLeaveForm({ leaveType: 'Annual', startDate: '', endDate: '', reason: '' });
                }, 'Leave request submitted.')}>Submit Request</button>
              </div>
            </section>

            <section>
              <h2>Leave Requests ({leaves.length})</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th>{isHR && <th>HR Decision</th>}</tr>
                  </thead>
                  <tbody>
                    {leaves.map(l => (
                      <tr key={l._id}>
                        <td><b>{l.employee?.name || '-'}</b><div className="mut">{l.employee?.department}</div></td>
                        <td>{l.leaveType}</td>
                        <td>{l.startDate} to {l.endDate}</td>
                        <td>{l.days}</td>
                        <td className="mut">{l.reason}</td>
                        <td><span className={'badge-pill ' + cls(l.status)}>{l.status}</span></td>
                        {isHR && (
                          <td>
                            {l.status === 'Pending' ? (
                              <div className="row">
                                <button className="p" onClick={() => run(() => api.patch(`/hrm/leaves/${l._id}`, { status: 'Approved' }), 'Leave Approved')}>Approve</button>
                                <button className="d" onClick={() => run(() => api.patch(`/hrm/leaves/${l._id}`, { status: 'Rejected' }), 'Leave Rejected')}>Reject</button>
                              </div>
                            ) : <span className="mut">By {l.reviewedBy}</span>}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'documents' && (
          <>
            <div className="ph">
              <div><h1>Document Automation</h1><p className="mut">Generate branded PDF Offer Letters, Appointment Letters, Experience Certificates, and Verification Letters</p></div>
            </div>

            {isStaff && (
              <section>
                <h2>Generate HR Document (PDF)</h2>
                <div className="grid3">
                  <label className="fl">Document Template
                    <select value={docForm.templateType} onChange={e => setDocForm({ ...docForm, templateType: e.target.value })}>
                      {['Offer Letter', 'Appointment Letter', 'Rejection Letter', 'Experience Certificate', 'Employment Verification', 'Employee Document'].map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label className="fl">Recipient Full Name<input value={docForm.recipientName} onChange={e => setDocForm({ ...docForm, recipientName: e.target.value })} placeholder="Candidate or Employee name" /></label>
                  <label className="fl">Recipient Email<input type="email" value={docForm.recipientEmail} onChange={e => setDocForm({ ...docForm, recipientEmail: e.target.value })} placeholder="email@domain.com" /></label>
                  <label className="fl">Designation / Role<input value={docForm.designation} onChange={e => setDocForm({ ...docForm, designation: e.target.value })} placeholder="e.g. Product Designer" /></label>
                  <label className="fl">Department<input value={docForm.department} onChange={e => setDocForm({ ...docForm, department: e.target.value })} placeholder="Product" /></label>
                  <label className="fl">Salary (PKR)<input value={docForm.salary} onChange={e => setDocForm({ ...docForm, salary: e.target.value })} placeholder="PKR 180,000 / month" /></label>
                  <label className="fl">Joining / Effective Date<input type="date" value={docForm.joiningDate} onChange={e => setDocForm({ ...docForm, joiningDate: e.target.value })} /></label>
                  <label className="fl">Employee ID (optional)<input value={docForm.employeeCode} onChange={e => setDocForm({ ...docForm, employeeCode: e.target.value })} placeholder="EMP-1001" /></label>
                </div>
                <label className="fl">Custom Clause / Notes (optional)<textarea rows="2" value={docForm.customBody} onChange={e => setDocForm({ ...docForm, customBody: e.target.value })} placeholder="Additional terms or custom letter text..." /></label>
                <button className="p" onClick={() => run(async () => {
                  const created = await api.post('/hrm/documents', docForm);
                  await openGeneratedDoc(created._id, `${docForm.templateType.toLowerCase().replace(/\s+/g, '-')}.pdf`);
                }, 'Document generated & downloaded.')}>Generate & Download PDF</button>
              </section>
            )}

            <section>
              <h2>Issued Document Archive ({docs.length})</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Template</th><th>Recipient</th><th>Role & Dept</th><th>Issued On</th><th>PDF</th></tr>
                  </thead>
                  <tbody>
                    {docs.map(d => (
                      <tr key={d._id}>
                        <td><b>{d.templateType}</b></td>
                        <td>{d.recipientName}<div className="mut">{d.recipientEmail}</div></td>
                        <td>{d.payload?.designation || '-'} ({d.payload?.department || '-'})</td>
                        <td>{fd(d.createdAt)}</td>
                        <td><button className="p" onClick={() => openGeneratedDoc(d._id, `${d.templateType}.pdf`)}>Download PDF</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'notifications' && (
          <>
            <div className="ph">
              <div><h1>Notification Center</h1><p className="mut">Automated alerts for CV screening, interviews, leave approvals, and onboarding</p></div>
              <button onClick={() => run(() => api.patch('/hrm/notifications/read-all', {}), 'All notifications marked read.')}>Mark All Read</button>
            </div>
            <section>
              {notifs.length ? notifs.map(n => (
                <div className="mail" key={n._id}>
                  <div className="jh">
                    <b>{n.title} {!n.read && <span className="badge-pill warn">New</span>}</b>
                    <span className="pill">{n.category} - {fd(n.createdAt)}</span>
                  </div>
                  <p className="mut" style={{ whiteSpace: 'pre-wrap' }}>{n.message}</p>
                </div>
              )) : <Empty title="No notifications yet" text="System alerts will appear here automatically." />}
            </section>
          </>
        )}

        {tab === 'assistant' && (
          <>
            <div className="ph">
              <div><h1>AI HR Assistant</h1><p className="mut">Ask natural-language questions about candidates, CV scores, employees, or pending HR tasks</p></div>
            </div>
            <section>
              <div className="row" style={{ marginBottom: '.75rem' }}>
                {[
                  'Summarize top candidates and match scores',
                  'What are the pending HR tasks right now?',
                  'Give me an employee and attendance summary'
                ].map(q => (
                  <button key={q} type="button" onClick={() => setChatInput(q)}>{q}</button>
                ))}
              </div>
              <div className="chat-box">
                {chatHistory.map((m, idx) => (
                  <div key={idx} className={'chat-msg ' + m.sender}>{m.text}</div>
                ))}
              </div>
              <div className="row" style={{ marginTop: '.75rem' }}>
                <input
                  style={{ flex: 1 }}
                  placeholder="Ask HireFlow AI Assistant..."
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && chatInput.trim()) {
                      const prompt = chatInput;
                      setChatHistory(h => [...h, { sender: 'user', text: prompt }]);
                      setChatInput('');
                      api.post('/hrm/assistant', { prompt }).then(r => {
                        setChatHistory(h => [...h, { sender: 'bot', text: r.reply }]);
                      }).catch(err => toast(err.message));
                    }
                  }}
                />
                <button
                  className="p"
                  onClick={() => {
                    if (!chatInput.trim()) return;
                    const prompt = chatInput;
                    setChatHistory(h => [...h, { sender: 'user', text: prompt }]);
                    setChatInput('');
                    api.post('/hrm/assistant', { prompt }).then(r => {
                      setChatHistory(h => [...h, { sender: 'bot', text: r.reply }]);
                    }).catch(err => toast(err.message));
                  }}
                >Send</button>
              </div>
            </section>
          </>
        )}

        {tab === 'reports' && isStaff && reports && (
          <>
            <div className="ph">
              <div><h1>Reports & Workforce Analytics</h1><p className="mut">Exportable CSV datasets for recruitment, employees, attendance, and leave analytics</p></div>
              <div className="row">
                <button className="p" onClick={() => exportReportCsv('candidates')}>Export Candidates CSV</button>
                <button onClick={() => exportReportCsv('employees')}>Export Employees CSV</button>
                <button onClick={() => exportReportCsv('attendance')}>Export Attendance CSV</button>
                <button onClick={() => exportReportCsv('leaves')}>Export Leaves CSV</button>
              </div>
            </div>

            <Kpis items={[
              ['Workforce Headcount', reports.employeeCount],
              ['Present Logs', reports.attendanceSummary.present],
              ['Late Arrivals', reports.attendanceSummary.late],
              ['Approved Leaves', reports.leaveSummary.approved],
              ['Pending Leaves', reports.leaveSummary.pending]
            ]} />

            <section>
              <h2>Recruitment Performance by Position</h2>
              <div className="tw">
                <table>
                  <thead>
                    <tr><th>Position</th><th>Department</th><th>Status</th><th>Applicants</th><th>Shortlisted</th><th>Interviewed</th><th>Hired</th><th>Avg AI Score</th></tr>
                  </thead>
                  <tbody>
                    {reports.recruitmentPerformance.map((r, i) => (
                      <tr key={i}>
                        <td><b>{r.jobTitle}</b></td>
                        <td>{r.department}</td>
                        <td>{r.status}</td>
                        <td>{r.applicants}</td>
                        <td>{r.shortlisted}</td>
                        <td>{r.interviewed}</td>
                        <td><b>{r.hired}</b></td>
                        <td><b>{r.avgMatchScore}%</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'settings' && (
          <>
            <div className="ph">
              <div><h1>Settings, Roles & Security</h1><p className="mut">Manage profile, passwords, AI screening thresholds, RBAC users, and audit logs</p></div>
            </div>

            <div className="grid2">
              <section>
                <h2>My Profile</h2>
                <label className="fl">Full Name<input value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} /></label>
                <label className="fl">Phone<input value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} /></label>
                <label className="fl">Department<input value={profileForm.department} onChange={e => setProfileForm({ ...profileForm, department: e.target.value })} /></label>
                <label className="fl">Title / Position<input value={profileForm.position} onChange={e => setProfileForm({ ...profileForm, position: e.target.value })} /></label>
                <button className="p" onClick={() => run(async () => {
                  await api.patch('/auth/profile', profileForm);
                  await refreshUser();
                }, 'Profile saved.')}>Save Profile</button>
              </section>

              <section>
                <h2>Change Password</h2>
                <label className="fl">Current Password<input type="password" value={pwForm.currentPassword} onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })} /></label>
                <label className="fl">New Password (min 8 chars)<input type="password" value={pwForm.newPassword} onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })} /></label>
                <button className="p" onClick={() => run(async () => {
                  await api.patch('/auth/password', pwForm);
                  setPwForm({ currentPassword: '', newPassword: '' });
                }, 'Password updated.')}>Update Password</button>
              </section>
            </div>

            {isHR && (
              <>
                <section>
                  <h2>AI Screening & Organization Rules</h2>
                  <div className="row">
                    <label className="fl">Auto-Shortlist Score Threshold (%)
                      <input
                        type="number"
                        defaultValue={settingsData.settings?.autoShortlistThreshold ?? 80}
                        onBlur={e => run(() => api.patch('/hrm/settings', { autoShortlistThreshold: +e.target.value }), 'Threshold updated')}
                      />
                    </label>
                    <label className="fl">Auto-Reject Score Threshold (%)
                      <input
                        type="number"
                        defaultValue={settingsData.settings?.autoRejectThreshold ?? 50}
                        onBlur={e => run(() => api.patch('/hrm/settings', { autoRejectThreshold: +e.target.value }), 'Threshold updated')}
                      />
                    </label>
                  </div>
                </section>

                <section>
                  <h2>Role-Based User Management</h2>
                  <div className="row" style={{ marginBottom: '.75rem' }}>
                    <input placeholder="Name" value={newUserForm.name} onChange={e => setNewUserForm({ ...newUserForm, name: e.target.value })} />
                    <input placeholder="Email" value={newUserForm.email} onChange={e => setNewUserForm({ ...newUserForm, email: e.target.value })} />
                    <input type="password" placeholder="Password (8+ chars)" value={newUserForm.password} onChange={e => setNewUserForm({ ...newUserForm, password: e.target.value })} />
                    <select value={newUserForm.role} onChange={e => setNewUserForm({ ...newUserForm, role: e.target.value })}>
                      <option value="recruiter">Recruiter</option>
                      <option value="hr">HR Manager</option>
                      <option value="employee">Employee</option>
                      {user?.role === 'super_admin' && <option value="super_admin">Super Admin</option>}
                    </select>
                    <button className="p" onClick={() => run(async () => {
                      await api.post('/auth/users', newUserForm);
                      setNewUserForm({ name: '', email: '', password: '', role: 'recruiter', department: 'Human Resources' });
                    }, 'User account created.')}>Create User</button>
                  </div>
                  <div className="tw">
                    <table>
                      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th></tr></thead>
                      <tbody>
                        {usersList.map(u => (
                          <tr key={u._id}>
                            <td><b>{u.name}</b></td>
                            <td>{u.email}</td>
                            <td>
                              {user.role === 'super_admin' ? (
                                <select value={u.role} onChange={e => run(() => api.patch(`/auth/users/${u._id}`, { role: e.target.value }), 'Role updated')}>
                                  {['super_admin', 'hr', 'recruiter', 'employee', 'cand'].map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                              ) : u.role}
                            </td>
                            <td>{u.department}</td>
                            <td>
                              {user.role === 'super_admin' ? (
                                <button onClick={() => run(() => api.patch(`/auth/users/${u._id}`, { active: u.active === false }), 'Account status toggled')}>
                                  {u.active === false ? 'Activate' : 'Deactivate'}
                                </button>
                              ) : (u.active === false ? 'Inactive' : 'Active')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {user?.role === 'super_admin' && (<section><h2>Security & Activity Audit Log</h2>
              <div className="tw">
                <table>
                  <thead><tr><th>Time</th><th>Actor</th><th>Role</th><th>Module</th><th>Action</th><th>Details</th></tr></thead>
                  <tbody>
                    {(settingsData.logs || []).map(l => (
                      <tr key={l._id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{fd(l.createdAt)}</td>
                        <td>{l.actorName}</td>
                        <td>{l.actorRole}</td>
                        <td>{l.module}</td>
                        <td><b>{l.action}</b></td>
                        <td className="mut">{l.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>)}
          </>
        )}
      </div>

      {selectedCand && (
        <div className="modal-bg" onClick={() => setSelectedCand(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="jh">
              <h2>Candidate Profile: {selectedCand.name}</h2>
              <button onClick={() => setSelectedCand(null)}>Close</button>
            </div>
            <p className="mut">{selectedCand.email} - {selectedCand.phone || 'No phone'} - Score: {selectedCand.score}%</p>
            <p><b>Education:</b> {selectedCand.education || 'Not specified'}</p>
            <p><b>AI Summary:</b> {selectedCand.summary}</p>
            <div style={{ margin: '.5rem 0' }}>
              {(selectedCand.skills || []).map(s => <span className="chip g" key={s}>{s}</span>)}
            </div>

            <hr style={{ borderColor: 'var(--ln)', margin: '1rem 0' }} />
            <h3>Interview Feedback & Notes</h3>
            <label className="fl">Interview Feedback
              <textarea
                rows="2"
                defaultValue={selectedCand.interviewFeedback || ''}
                onBlur={e => run(() => api.patch(`/applications/${selectedCand._id}`, { interviewFeedback: e.target.value }), 'Feedback saved')}
              />
            </label>
            <div className="row">
              <input placeholder="Add internal HR note..." value={candNote} onChange={e => setCandNote(e.target.value)} />
              <button onClick={() => run(async () => {
                await api.patch(`/applications/${selectedCand._id}`, { note: candNote });
                setCandNote('');
              }, 'Note added')}>Add Note</button>
            </div>
            {(selectedCand.notes || []).map((n, i) => (
              <div className="mail" key={i}><b>{n.author}</b> <span className="mut">{fd(n.at)}</span><div>{n.text}</div></div>
            ))}

            {isHR && (
              <>
                <hr style={{ borderColor: 'var(--ln)', margin: '1rem 0' }} />
                <h3>Issue Offer / Hire into Employee Directory</h3>
                <div className="grid2">
                  <label className="fl">Salary (PKR)<input value={offerForm.salary} onChange={e => setOfferForm({ ...offerForm, salary: e.target.value })} placeholder="PKR 200,000 / month" /></label>
                  <label className="fl">Designation<input value={offerForm.designation} onChange={e => setOfferForm({ ...offerForm, designation: e.target.value })} placeholder={selectedCand.job?.title} /></label>
                  <label className="fl">Department<input value={offerForm.department} onChange={e => setOfferForm({ ...offerForm, department: e.target.value })} /></label>
                  <label className="fl">Joining Date<input type="date" value={offerForm.joiningDate} onChange={e => setOfferForm({ ...offerForm, joiningDate: e.target.value })} /></label>
                </div>
                <div className="row">
                  <button className="p" onClick={() => run(async () => {
                    await api.post(`/applications/${selectedCand._id}/hire`, { ...offerForm, markHired: false });
                    setSelectedCand(null);
                  }, 'Offer letter generated & sent!')}>Send Offer Letter</button>
                  <button className="p" onClick={() => run(async () => {
                    await api.post(`/applications/${selectedCand._id}/hire`, { ...offerForm, markHired: true });
                    setSelectedCand(null);
                  }, 'Candidate hired & added to Employee Directory!')}>Mark Hired & Onboard Employee</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {editJob && (
        <div className="modal-bg" onClick={() => setEditJob(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="jh">
              <h2>Edit Position & Interview Slots</h2>
              <button type="button" onClick={() => setEditJob(null)}>Close</button>
            </div>
            <div className="grid2">
              <label className="fl">Position Title<input value={editJob.title} onChange={e => setEditJob({ ...editJob, title: e.target.value })} /></label>
              <label className="fl">Department<input value={editJob.department} onChange={e => setEditJob({ ...editJob, department: e.target.value })} /></label>
              <label className="fl">Minimum Experience (Years)<input type="number" min="0" value={editJob.minYears} onChange={e => setEditJob({ ...editJob, minYears: e.target.value })} /></label>
              <label className="fl">Application Deadline<input type="date" value={editJob.deadline} onChange={e => setEditJob({ ...editJob, deadline: e.target.value })} /></label>
            </div>
            <label className="fl">Required Skills (comma-separated)<input value={editJob.skills} onChange={e => setEditJob({ ...editJob, skills: e.target.value })} /></label>
            <label className="fl">Job Description<textarea rows="3" value={editJob.description} onChange={e => setEditJob({ ...editJob, description: e.target.value })} /></label>

            <div className="mail" style={{ marginTop: '.75rem' }}>
              <b>Interview Slots ({editJob.slots?.length || 0} open)</b>
              <div className="row" style={{ marginTop: '.5rem' }}>
                <input style={{ maxWidth: 250 }} type="datetime-local" min={minDt} value={editJob.newSlot || ''} onChange={e => setEditJob({ ...editJob, newSlot: e.target.value })} />
                <button type="button" onClick={() => run(async () => {
                  if (!editJob.newSlot) throw new Error('Pick a date & time first.');
                  const updated = await api.post(`/jobs/${editJob._id}/slots`, { slot: editJob.newSlot });
                  setEditJob({ ...editJob, slots: updated.slots || [], newSlot: '' });
                }, 'Interview slot added.')}>+ Add Slot</button>
              </div>
              {editJob.slots?.length > 0 && (
                <div className="row" style={{ marginTop: '.6rem' }}>
                  {editJob.slots.map(s => (
                    <span className="chip" key={s} style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem' }}>
                      {fd(s)}
                      <button type="button" style={{ border: 0, background: 'transparent', padding: 0, color: 'var(--bad)', fontWeight: 700 }} onClick={() => run(async () => {
                        const updated = await api.del ? await api.del(`/jobs/${editJob._id}/slots`, { slot: s }) : await fetch(`/api/jobs/${editJob._id}/slots`, { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('token') }, body: JSON.stringify({ slot: s }) }).then(r => r.json());
                        setEditJob({ ...editJob, slots: updated.slots || [] });
                      }, 'Slot removed.')}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="row" style={{ marginTop: '1rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setEditJob(null)}>Cancel</button>
              <button type="button" className="p" onClick={() => run(async () => {
                await api.patch(`/jobs/${editJob._id}`, {
                  title: editJob.title,
                  department: editJob.department,
                  skills: editJob.skills,
                  minYears: editJob.minYears,
                  deadline: editJob.deadline,
                  description: editJob.description
                });
                setEditJob(null);
              }, 'Job requirement updated.')}>Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}






