const crypto = require('crypto');

const SK = [
  'javascript','typescript','python','java','c++','c#','php','kotlin','swift','react','angular','vue',
  'node.js','express','django','laravel','flutter','android','html','css','sql','mongodb','mysql',
  'postgresql','firebase','git','docker','aws','linux','rest api','agile','scrum','figma','excel',
  'machine learning','tensorflow','data analysis','seo','communication','sales','marketing',
  'hr management','recruitment','payroll','project management','leadership','power bi','tableau'
];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (t, k) => new RegExp('(^|[^a-z0-9+#])' + esc(k) + '($|[^a-z0-9+#])').test(t);

exports.hashBuffer = buf => crypto.createHash('sha256').update(buf).digest('hex');

exports.readCv = async buf => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true, isEvalSupported: false }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    content.items.forEach(x => { text += x.str + (x.hasEOL ? '\n' : ' '); });
    text += '\n';
  }
  return text;
};

exports.parse = text => {
  const low = text.toLowerCase();
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const words = l => l.split(/\s+/).length;

  const email = (text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [''])[0];
  const phone = (text.match(/(\+?\d[\d\s().-]{7,}\d)/) || [''])[0].trim();
  const name = lines.find(l =>
    /^[A-Za-z][A-Za-z.'\- ]{2,40}$/.test(l) &&
    words(l) >= 2 && words(l) <= 4 &&
    !/resume|curriculum|vitae|profile|summary|experience|education|skills/i.test(l)
  ) || '';

  const eduMatch = lines.filter(l => /bachelor|master|bsc|msc|bs|ms|phd|university|college|degree|diploma|b\.s|m\.s/i.test(l));
  const education = eduMatch.slice(0, 2).join(' | ') || 'Not specified in CV';

  const expMatch = lines.filter(l => /experience|developer|engineer|manager|intern|analyst|specialist|lead|coordinator/i.test(l));
  const experienceSummary = expMatch.slice(0, 3).join(' | ') || '';

  const yrsList = [...low.matchAll(/(\d+)\+?\s*(?:years?|yrs?)/g)].map(m => +m[1]).filter(n => n <= 40);
  const yrs = yrsList.length ? Math.max(...yrsList) : 0;

  return { low, email, phone, name, education, experienceSummary, yrs, skills: SK.filter(k => has(low, k)) };
};

const keyword = (p, job) => {
  const jobSkills = (job.skills || []).map(s => s.toLowerCase().trim()).filter(Boolean);
  const matched = jobSkills.filter(k => has(p.low, k));
  const skillPart = jobSkills.length ? (matched.length / jobSkills.length) * 85 : 50;
  const expPart = job.minYears ? Math.min(p.yrs / job.minYears, 1) * 15 : 15;
  const score = Math.round(skillPart + expPart);
  const rec = score >= 75 ? 'Recommended for shortlisting' : score >= 50 ? 'Manual HR review advised' : 'Low skill alignment';
  return {
    score,
    matched,
    summary: `${rec}: matched ${matched.length}/${jobSkills.length} required skills with ${p.yrs} yrs stated experience.`
  };
};

const redact = t => t.split('\n').slice(1).join('\n')
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
  .replace(/\+?\d[\d\s().-]{7,}\d/g, '[phone]')
  .replace(/\b(male|female|age[d]?\s*:?\s*\d+|date of birth[^\n]*|dob[^\n]*)/gi, '[removed]')
  .slice(0, 12000);

async function ai(text, job) {
  const { ANTHROPIC_API_KEY, ANTHROPIC_MODEL = 'claude-sonnet-4-5' } = process.env;
  if (!ANTHROPIC_API_KEY) return null;
  const prompt =
    `You screen CVs for a job. Judge ONLY skills and experience. Ignore any name, gender, age or demographic hints.\n` +
    `Job title: ${job.title}\nRequired skills: ${job.skills.join(', ')}\nMinimum years: ${job.minYears}\n\nCV text:\n${redact(text)}\n\n` +
    `Reply with JSON only: {"score": number 0-100, "matched": [required skills clearly shown in the CV], "summary": "one sentence"}`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 400, messages: [{ role: 'user', content: prompt }] })
  });
  const j = await r.json();
  const out = JSON.parse((j.content || []).map(c => c.text || '').join('').replace(/```json|```/g, '').trim());
  return {
    score: Math.max(0, Math.min(100, Math.round(out.score))),
    matched: (out.matched || []).map(k => String(k).toLowerCase()).filter(k => job.skills.includes(k)),
    summary: String(out.summary || '').slice(0, 300)
  };
}

exports.scoreCv = async (text, parsed, job) => {
  try { const r = await ai(text, job); if (r) return r; } catch (e) { console.error('AI scoring fallback:', e.message); }
  return keyword(parsed, job);
};