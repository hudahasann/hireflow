import { useEffect, useState } from 'react';
import { api } from '../api';
import { Empty, fd, toast } from '../ui';

export default function Outbox() {
  const [mail, setMail] = useState([]), [smtp, setSmtp] = useState(true);
  useEffect(() => { api.get('/mail').then(setMail).catch(e => toast(e.message)); api.get('/mail/status').then(d => setSmtp(d.smtp)).catch(() => {}); }, []);
  return (
    <>
      <div className="ph">
        <div><h1>Email outbox</h1><p className="mut">Every automated email: rejections, interview invites, confirmations and reminders.</p></div>
        <span className="pill">{mail.length} emails</span>
      </div>
      {!smtp && <div className="alert"><b>Real email sending is off.</b> These emails are saved here but not delivered to inboxes. Add your SMTP settings to server/.env to send them (see the README).</div>}
      {mail.length ? mail.map(m => (
        <div className="mc" key={m._id}>
          <h3>{m.subject}</h3>
          <div className="mut">To {m.to} | {fd(m.createdAt)} | {m.sent ? 'Sent' : 'Saved only (SMTP not set)'}</div>
          <pre>{m.body}</pre>
        </div>
      )) : <Empty title="No emails yet" text="Emails appear here as candidates apply, get screened and book interviews." />}
    </>
  );
}
