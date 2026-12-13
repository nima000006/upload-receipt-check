import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { FormEvent } from 'react';
import './style.css';

type Fault = 'after' | 'before' | 'none';
type Receipt = { id: string; file: string; created: string };
type Result = { receipt: Receipt | null; count: number };
type Status = 'idle' | 'sending' | 'unknown' | 'checking' | 'missing' | 'confirmed';
const fixture = 'sample-admission.pdf';
const offline = document.documentElement.dataset.preview === 'offline';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const modes: { key: Fault; index: string; name: string; caption: string }[] = [
  { key: 'after', index:'۰۱', name: 'قطع پس از ثبت', caption: 'سرور فایل را ثبت می‌کند؛ پاسخ به مرورگر نمی‌رسد.' },
  { key: 'before', index:'۰۲', name: 'قطع پیش از ثبت', caption: 'پاسخ نمی‌رسد و هیچ رکوردی ثبت نمی‌شود.' },
  { key: 'none', index:'۰۳', name: 'ارسال عادی', caption: 'مرورگر همان لحظه رسید ثبت را دریافت می‌کند.' }
];
const statusText: Record<Status,{title:string; detail:string}> = {
  idle:{ title:'آمادهٔ آزمایش', detail:'یک سناریو را انتخاب و فایل نمونه را ارسال کنید.'},
  sending:{ title:'در حال ارسال', detail:'درخواست فایل نمونه به سرور محلی فرستاده شد.'},
  unknown:{ title:'وضعیت ثبت نامشخص است', detail:'پاسخ معتبر نرسید. به‌جای ارسال دوباره، از سرور استعلام بگیرید.'},
  checking:{ title:'در حال استعلام رسید', detail:'شناسهٔ همین ارسال در سرور جست‌وجو می‌شود.'},
  missing:{ title:'رسیدی برای این ارسال پیدا نشد', detail:'می‌توانید با همان شناسه، این بار بدون قطع شبیه‌سازی‌شده، دوباره بفرستید.'},
  confirmed:{ title:'ثبت تأیید شد', detail:'سرور برای همین شناسه یک رسید معتبر برگرداند.'}
};
const fa = new Intl.NumberFormat('fa-IR');
function getSaved(name: string) {
  try {
    const value = sessionStorage.getItem(name);
    return value && uuid.test(value) ? value : null;
  } catch { return null; }
}
function persist(name: string, value: string) {
  try { sessionStorage.setItem(name, value); return true; } catch { return false; }
}
async function request(path: string, options?: RequestInit): Promise<Result> {
  const response = await fetch(path,{cache:'no-store',...options});
  if (!response.ok) throw new Error('receipt unavailable');
  return response.json();
}
function Icon({type}:{type:'file'|'check'|'refresh'|'arrow'}) {
  const paths = {file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8',check:'m5 12 4 4L19 6',refresh:'M20 11a8 8 0 1 0-2 6 M20 4v7h-7',arrow:'M19 12H5m7 7-7-7 7-7'};
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[type]}/></svg>;
}

function App() {
  const [sessionId] = useState(() => getSaved('receipt.session') ?? crypto.randomUUID());
  const [requestId,setRequestId] = useState(() => getSaved('receipt.request'));
  const [status,setStatus] = useState<Status>(requestId ? 'checking' : 'idle');
  const [fault,setFault] = useState<Fault>('after');
  const [result,setResult] = useState<Result|null>(null);
  const [storageFailed,setStorageFailed] = useState(false);
  const started = useRef(false);
  const busy = status === 'sending' || status === 'checking';
  function record(data:Result) {
    setResult(data);
    setStatus(data.receipt ? 'confirmed' : 'missing');
  }
  async function check(id: string) {
    setStatus('checking');
    try { record(await request(`/api/uploads/${sessionId}/${id}`)); } catch { setStatus('unknown'); }
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!persist('receipt.session',sessionId)) setStorageFailed(true);
    if (requestId) void check(requestId);
  }, []);
  async function send(id: string, scenario: Fault) {
    setRequestId(id);
    if (!persist('receipt.request',id)) setStorageFailed(true);
    setStatus('sending');
    setResult(null);
    try {
      record(await request('/api/uploads',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({sessionId,requestId:id,file:fixture,fault:scenario})
      }));
    } catch { setStatus('unknown'); }
  }
  function start(e:FormEvent) { e.preventDefault(); if(!busy && status !== 'unknown') void send(crypto.randomUUID(),fault); }
  return <main className="shell">
    <header className="head">
      <div className="wordmark"><span className="brand"><Icon type="check"/></span><span>آزمایشگاه <b>آپلود</b></span></div>
      <span className="minor"><i/> {offline ? 'پیش‌نمایش آفلاین · بدون سرور' : 'اجرای محلی · فایل ساختگی'}</span>
    </header>
    <section className="hero" aria-labelledby="main-title">
      <p className="eyebrow"><span/> آزمایش اول / رسید ثبت فایل</p>
      <h1 id="main-title">فایل به سرور <em>رسید؟</em></h1>
      <p>تمام شدن ارسال با ثبت‌شدن فایل فرق دارد. ببینید اگر جواب سرور در راه گم شود، چطور رسید را بدون ثبت دوباره پیدا کنیم.</p>
    </section>
    <div className="grid">
      <form className="card setup" onSubmit={start}>
        <div className="heading"><span className="number">۰۱</span><div><h2>تنظیم آزمایش</h2><p>سند واقعی لازم نیست.</p></div></div>
        <div className="file"><span className="fileicon"><Icon type="file"/></span><div><b>مدرک نمونهٔ پذیرش</b><small dir="ltr">{fixture}</small></div><span className="filetag">ساختگی</span></div>
        <fieldset disabled={busy || status === 'unknown'}><legend>اتصال چه زمانی قطع شود؟</legend>
          {modes.map(m => <label className="option" key={m.key}><input type="radio" name="fault" value={m.key} checked={fault===m.key} onChange={()=>setFault(m.key)}/><span><b>{m.name}</b><small>{m.caption}</small></span><i>{m.index}</i></label>)}
        </fieldset>
        <button className="primary" type="submit" disabled={busy || status==='unknown'}>ارسال فایل نمونه <Icon type="arrow"/></button>
      </form>
      <section className="card result" aria-labelledby="result-title">
        <div className="heading"><span className="number">۰۲</span><div><h2 id="result-title">نتیجهٔ ثبت</h2><p>{offline ? 'این نسخه فقط رفتار سرور را شبیه‌سازی می‌کند.' : 'منبع وضعیت، سرور محلی است.'}</p></div></div>
        <div className={'readout '+status} role="status" aria-live="polite">
          <div className="signal"><Icon type={status==='confirmed'?'check':'refresh'}/><strong>{statusText[status].title}</strong></div>
          <p>{statusText[status].detail}</p>
          {result?.receipt && <p className="receipt"><span>رسید:</span> <code dir="ltr" data-testid="receipt">{result.receipt.id}</code></p>}
        </div>
        <div className="metrics"><div><span>تعداد رکوردهای این جلسه</span><b data-testid="count">{result ? fa.format(result.count) : '—'}</b></div><div><span>شناسهٔ همین ارسال</span><code dir="ltr" data-testid="rid">{requestId ?? '—'}</code></div></div>
        <div className="actions">
          <button type="button" className="secondary" disabled={!requestId||busy} onClick={()=>requestId&&void check(requestId)}><Icon type="refresh"/> استعلام رسید</button>
          <button type="button" className="secondary retry" disabled={!requestId||status!=='missing'} onClick={()=>requestId&&void send(requestId,'none')}>تلاش دوباره با همین شناسه</button>
        </div>
        {storageFailed && <p className="storage" role="status">ذخیرهٔ شناسهٔ این تب در دسترس نیست؛ پس از رفرش بازیابی ممکن نیست.</p>}
        <p className="tip"><b>امتحان کنید:</b> در وضعیت نامشخص، همین تب را رفرش کنید. شناسه باقی می‌ماند و رسید خودکار استعلام می‌شود.</p>
      </section>
    </div>
    <footer><span>{offline ? 'شبیه‌سازی رابط · بدون قطع واقعی شبکه' : 'فقط سناریوی ساختگی · بدون ذخیرهٔ سند'}</span><span dir="ltr">UPLOAD RECEIPT CHECK / 01</span></footer>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
