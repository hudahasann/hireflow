const tk = () => localStorage.getItem('hf_token');
export const setToken = t => (t ? localStorage.setItem('hf_token', t) : localStorage.removeItem('hf_token'));

async function req(path, opt = {}) {
  const form = opt.body instanceof FormData;
  const res = await fetch('/api' + path, {
    method: opt.method || 'GET',
    headers: {
      ...(opt.body && !form ? { 'Content-Type': 'application/json' } : {}),
      ...(tk() ? { Authorization: 'Bearer ' + tk() } : {})
    },
    body: opt.body ? (form ? opt.body : JSON.stringify(opt.body)) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

export const api = {
  get: p => req(p),
  post: (p, body) => req(p, { method: 'POST', body }),
  patch: (p, body) => req(p, { method: 'PATCH', body }),
  del: p => req(p, { method: 'DELETE' })
};

export async function downloadFile(url, filename) {
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + tk() } });
  if (!res.ok) throw new Error('Could not generate file.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await res.blob());
  a.download = filename;
  a.click();
}

export const openOffer = id => downloadFile(`/api/applications/${id}/offer.pdf`, 'offer-letter.pdf');
export const openGeneratedDoc = (id, name = 'hr-document.pdf') => downloadFile(`/api/hrm/documents/${id}/pdf`, name);
export const exportReportCsv = type => downloadFile(`/api/hrm/reports/export/${type}`, `hireflow-${type}-report.csv`);
