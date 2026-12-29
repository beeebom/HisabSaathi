function startLedger() {
  const el = id => document.getElementById(id);
  const money = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', minimumFractionDigits:0, maximumFractionDigits:2});
  const amount = n => money.format(n / 100);
  const text = (tag, value) => Object.assign(document.createElement(tag), {textContent:value});
  let shop, payment, preview, busy = false, recording = null;

  async function api(path, body) {
    const options = body === undefined ? {} : body instanceof Blob
      ? {method:'POST',body} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};
    const response = await fetch('/api/' + path, {...options,cache:'no-store'});
    if (response.status === 401) {
      if (el('editor').open) el('editor').close();
      el('app').hidden = true;
      el('signedOut').hidden = false;
      el('logout').hidden = true;
      throw Error('Sign in to open your ledger.');
    }
    const data = await response.json();
    if (!response.ok) throw Error(data.message || 'Request failed. Please retry.');
    return data;
  }
  function notify(value) {
    el('notice').textContent = '';
    el('feedback').textContent = '';
    (el('editor').open ? el('feedback') : el('notice')).textContent = value;
  }
  async function run(task) {
    if (busy) return;
    busy = true;
    notify('');
    document.body.classList.add('working');
    try { await task(); } catch (e) { notify(e.message); }
    finally { busy = false; document.body.classList.remove('working'); }
  }
  function row(parent, title, subtitle, trailing, action) {
    const element = document.createElement(action ? 'button' : 'div');
    element.className = 'row';
    const label = document.createElement('span');
    label.append(text('strong',title),text('small',subtitle));
    element.append(label,text('b',trailing));
    if (action) element.onclick = () => run(action);
    parent.append(element);
  }
  function customers() {
    const people = new Map();
    for (const c of shop.credits) {
      const person = people.get(c.customer_id) || {id:c.customer_id,name:c.customer,count:0,total:0};
      person.count++;
      person.total += c.balance_paise;
      people.set(c.customer_id, person);
    }
    return [...people.values()].sort((a,b)=>a.name.localeCompare(b.name));
  }
  async function refresh() {
    shop = await api('shop');
    el('signedOut').hidden = true;
    el('app').hidden = false;
    el('logout').hidden = false;
    const people = customers();
    const pending = shop.payments.filter(p=>p.status === 'pending');
    el('total').textContent = amount(people.reduce((sum,p)=>sum+p.total,0));
    el('openCount').textContent = people.filter(p=>p.total>0).length + ' customers with open credit';
    el('pendingTotal').textContent = amount(pending.reduce((sum,p)=>sum+p.amount_paise,0));
    el('pendingCount').textContent = pending.length + (pending.length === 1 ? ' payment to link' : ' payments to link');
    el('people').replaceChildren();
    people.forEach(p=>row(el('people'),p.name,p.count + (p.count===1?' credit entry':' credit entries'),amount(p.total),()=>history(p.id)));
    if (!people.length) el('people').append(text('p','Add your first credit entry to open a customer account.'));
    el('payments').replaceChildren();
    shop.payments.forEach(p=>row(el('payments'),p.reference,(p.status==='pending'?'To link':'Linked') + ' · ' + p.date,amount(p.amount_paise),()=>p.status==='pending'?match(p):history(p.customer_id)));
    if (!shop.payments.length) el('payments').append(text('p','Payments you record will appear here.'));
    for (const b of document.querySelectorAll('[data-voice]')) b.hidden = !shop.live;
    el('askOpen').hidden = !shop.live || !people.length;
  }
  function panel(id, title) {
    el('dialogTitle').textContent = title;
    for (const child of document.querySelectorAll('[data-panel]')) child.hidden = child.id !== id;
    el('feedback').textContent = '';
    if (!el('editor').open) el('editor').showModal();
  }
  function newEntry(id) {
    const f = el(id);
    f.reset();
    f.dataset.request = crypto.randomUUID();
    if (id === 'credit') {
      el('names').replaceChildren(...customers().map(p=>new Option(p.name)));
      const now = new Date();
      el('creditDate').value = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    }
    panel(id,id === 'credit'?'Add credit':'Record payment');
  }
  function paise(raw) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw Error('Enter a positive rupee amount with up to two decimal places.');
    const [whole, fraction=''] = raw.split('.');
    const value = Number(whole)*100 + Number(fraction.padEnd(2,'0'));
    if (!Number.isSafeInteger(value) || value<=0) throw Error('Check the amount.');
    return value;
  }
  for (const id of ['credit','payment']) {
    const form = el(id);
    form.oninput = () => { form.dataset.request = crypto.randomUUID(); };
    form.onsubmit = e => {
      e.preventDefault();
      run(async () => {
        const fields = Object.fromEntries(new FormData(form));
        const {rupees, ...rest} = fields;
        await api(id === 'credit'?'credits':'payments', {...rest, amount_paise:paise(rupees),request_id:form.dataset.request});
        el('editor').close();
        await refresh();
        notify(id === 'credit'?'Credit saved.':'Payment recorded. Select it to link a credit.');
      });
    };
  }
  async function history(id) {
    const h = await api('customers/'+encodeURIComponent(id)+'/balance');
    panel('history',h.customer);
    el('owed').textContent = amount(h.balance_paise);
    el('entries').replaceChildren();
    h.entries.forEach(r=>row(el('entries'),r.label,r.ref,amount(r.delta_paise)));
  }
  function match(p) {
    payment = p;
    panel('match','Link repayment');
    el('paymentInfo').textContent = p.reference + ' · ' + amount(p.amount_paise);
    el('customerPick').replaceChildren(new Option(shop.live?'Use my note to find the customer':'Select customer',''),
      ...customers().map(c=>new Option(c.name,c.name)));
    el('customerPick').required = !shop.live;
    el('note').value = '';
  }
  const paymentPath = () => 'payments/'+encodeURIComponent(payment.id)+'/';
  el('match').onsubmit = e => {
    e.preventDefault();
    run(async () => {
      const payload = {text:el('note').value.trim()};
      if (el('customerPick').value) payload.customer = el('customerPick').value;
      if (!payload.text && !payload.customer) throw Error('Select a customer or enter a repayment note.');
      preview = await api(paymentPath()+'preview',payload);
      if (!preview.candidates?.length) throw Error(preview.message || 'No eligible credit for this payment.');
      panel('review','Review repayment');
      el('reviewPayment').textContent = payment.reference + ' · ' + amount(payment.amount_paise);
      el('choices').replaceChildren(...preview.candidates.map(c=>new Option(c.customer+' · '+c.description+' · '+c.date,c.credit_id)));
      if (preview.candidates.length>1) { el('choices').add(new Option('Choose a credit',''),0); el('choices').value = ''; }
      projection();
    });
  };
  function projection() {
    const c = preview.candidates.find(c=>c.credit_id===el('choices').value);
    el('before').textContent = c ? amount(c.before_paise) : '—';
    el('after').textContent = c ? amount(c.after_paise) : '—';
    el('confirm').disabled = !c;
  }
  el('choices').onchange = projection;
  el('confirm').onclick = () => run(async () => {
    const receipt = await api(paymentPath()+'confirm',{preview_id:preview.preview_id,credit_id:el('choices').value});
    await refresh();
    await history(receipt.customer_id);
    notify('Repayment linked.');
  });
  el('ask').onsubmit = e => {
    e.preventDefault();
    run(async()=>{
      const answer = await api('questions',{text:el('question').value});
      if(answer.state !== 'found') throw Error(answer.message || 'Please specify one customer.');
      await history(answer.customer_id);
    });
  };
  async function record(button) {
    const mime = ['audio/webm','audio/mp4'].find(t=>window.MediaRecorder?.isTypeSupported(t));
    if (!mime || !navigator.mediaDevices) throw Error('Recording unavailable. You can type instead.');
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    const old = button.textContent;
    let timer;
    try {
      const recorder = new MediaRecorder(stream,{mimeType:mime});
      const chunks = [];
      const audio = await new Promise((resolve,reject)=>{
        recording = () => { if(recorder.state === 'recording') recorder.stop(); };
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.onerror = () => reject(Error('Recording failed. Type your note or try again.'));
        recorder.onstop = () => resolve(new Blob(chunks,{type:mime}));
        recorder.start();
        button.textContent = 'Stop recording';
        timer = setTimeout(recording,30000);
      });
      stream.getTracks().forEach(t=>t.stop());
      recording = null;
      button.textContent = 'Transcribing…';
      const transcript = await api('transcripts',audio);
      el(button.dataset.voice).value = transcript.text;
      notify('Review your transcript before continuing.');
    } finally {
      clearTimeout(timer);
      stream.getTracks().forEach(t=>t.stop());
      recording = null;
      button.textContent = old;
    }
  }
  for (const b of document.querySelectorAll('[data-voice]')) b.onclick = () => recording ? recording() : run(()=>record(b));
  el('creditOpen').onclick = () => run(()=>newEntry('credit'));
  el('paymentOpen').onclick = () => run(()=>newEntry('payment'));
  el('askOpen').onclick = () => run(()=>panel('ask','Ask about a balance'));
  el('close').onclick = () => { if(!busy) el('editor').close(); };
  el('editor').oncancel = e => { if(busy) e.preventDefault(); };
  el('retry').onclick = () => run(refresh);
  run(refresh);
}

export const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#163d32"><title>HisabSaathi · Shop ledger</title>
<style>
:root{color-scheme:light;--ink:#19372e;--green:#174c39;--paper:#f6f6ef;--line:#d5dbcf;--muted:#53655a}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 system-ui,sans-serif}header{background:#123d30;color:#fff;padding:1rem max(5vw,calc((100vw - 1080px)/2));display:flex;align-items:center;justify-content:space-between;gap:1rem}header a{color:#fff}header strong{font:600 1.55rem Georgia,serif;letter-spacing:-.045em}.mark{display:inline-block;margin-right:.6rem;background:#bed6a6;color:#153b2b;border-radius:.35rem;padding:.12rem .52rem;font:700 1.05rem Georgia;vertical-align:3px}main{max-width:1120px;margin:auto;padding:2.2rem 1.25rem 4rem}h1,h2,h3,p{margin:0}h1{font:normal clamp(2.6rem,6vw,4.1rem)/1.15 Georgia,serif;letter-spacing:-.055em}h2,h3{font:normal 1.75rem/1.2 Georgia,serif;letter-spacing:-.035em}p,small{color:var(--muted)}button,.cta{font:650 1rem/1.25 system-ui;cursor:pointer;border:1px solid var(--green);color:white;background:var(--green);border-radius:.4rem;padding:.75rem 1rem}.secondary{background:transparent;color:var(--green);border-color:#a4b7a6}button:disabled{opacity:.45;cursor:default}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #ac6324;outline-offset:3px}
.top,.actions,.sectionhead{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap}.actions{justify-content:flex-start}.summary,.columns{display:grid;grid-template-columns:1fr 1fr;gap:1.25rem}.summary{margin:1.6rem 0 2rem}.metric{padding:1.4rem 1.5rem;border-radius:.6rem;border:1px solid var(--line);background:#e6efdd}.metric:nth-child(2){background:#f2e9d7}.metric strong{display:block;font:normal 2.65rem/1.35 Georgia;letter-spacing:-.04em}.metric span,.metric small{display:block}.card{background:#fffefa;border:1px solid var(--line);border-radius:.6rem;overflow:hidden}.sectionhead{padding:1.2rem 1.25rem;border-bottom:1px solid var(--line)}.rows>p{padding:1.3rem}.row{display:flex;align-items:center;justify-content:space-between;gap:1rem;width:100%;text-align:left;padding:1rem 1.25rem;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;color:var(--ink);min-height:4rem}.row:last-child{border-bottom:0}button.row:hover{background:#eef4e7}.row small,.row strong{display:block;overflow-wrap:anywhere}.row b{white-space:nowrap}.row small{font:400 .875rem/1.45 system-ui}.row b,.row strong{font-size:1rem}.sectionhead button{font-size:.9rem;padding:.5rem .7rem}
#notice:not(:empty),#feedback:not(:empty){margin:1rem 0;padding:.7rem 1rem;background:#f5ebd8;border-radius:.3rem;color:#493e28}#signedOut{max-width:40rem;padding:3rem 0}#signedOut p{margin:1rem 0 1.75rem}.cta{text-decoration:none}
dialog{border:1px solid var(--line);border-radius:.75rem;padding:1.5rem;width:min(32rem,94vw);max-height:90vh;background:#fffefa;color:var(--ink)}dialog::backdrop{background:#15261ec4}dialog .top{margin-bottom:1.1rem}dialog .top h2{flex:1}form label{display:block;margin:1rem 0 .25rem;font-weight:600}input,select,textarea{width:100%;font:inherit;color:inherit;background:white;padding:.6rem .7rem;border:1px solid #9cae9f;border-radius:.3rem}textarea{resize:vertical}form button,section[data-panel]>button{margin-top:1.1rem}.mini{padding:.45rem .65rem}.detail{font-size:1.1rem;margin-bottom:.5rem}.amount{font:2.5rem Georgia}.recap{display:grid;grid-template-columns:1fr auto;gap:.3rem;margin:1rem 0}.recap dd{margin:0;font-weight:bold}.working{cursor:progress}[hidden]{display:none!important}@media(max-width:700px){.columns{grid-template-columns:1fr}.summary{gap:.55rem;margin:1.1rem 0}.metric{padding:.85rem}.metric strong{font-size:2rem}.metric small{font-size:.82rem}.top .actions{margin-top:.4rem}main{padding:1.6rem .9rem}.sectionhead{padding:1rem}.row{padding:.8rem 1rem}}
</style></head>
<body><header><strong><span class="mark" aria-hidden="true">₹</span>HisabSaathi</strong><a id="logout" target="_top" href="/signout-with-chatgpt?return_to=%2Fshop" hidden>Sign out</a></header>
<main><div id="notice" role="status" aria-live="polite"></div>
<section id="signedOut" hidden><h1>Your shop ledger</h1><p>Record customer credit, link incoming payments, and check what each customer owes.</p><a class="cta" target="_top" href="/signin-with-chatgpt?return_to=%2Fshop">Sign in with ChatGPT</a></section>
<div id="app" hidden><div class="top"><h1>Shop ledger</h1><div class="actions"><button class="secondary" id="creditOpen">Add credit</button><button id="paymentOpen">Record payment</button></div></div>
<div class="summary"><div class="metric"><span>Outstanding credit</span><strong id="total">—</strong><small id="openCount"></small></div><div class="metric"><span>Unlinked payments</span><strong id="pendingTotal">—</strong><small id="pendingCount"></small></div></div>
<div class="columns"><section class="card"><div class="sectionhead"><h2>Customer accounts</h2><button id="askOpen" class="secondary" hidden>Ask a question</button></div><div id="people" class="rows"></div></section>
<section class="card"><div class="sectionhead"><h2>Payments</h2></div><div id="payments" class="rows"></div></section></div></div><button id="retry" class="secondary mini" style="margin-top:1.2rem">Refresh ledger</button></div></main>
<dialog id="editor" aria-labelledby="dialogTitle"><div class="top"><h2 id="dialogTitle"></h2><button class="secondary mini" id="close" aria-label="Close dialog">Close</button></div>
<form id="credit" data-panel hidden><label for="customer">Customer name or account label</label><input name="customer" id="customer" list="names" maxlength="80" required autocomplete="off"><datalist id="names"></datalist>
<label for="description">What was bought on credit?</label><input name="description" id="description" maxlength="160" required>
<label for="creditAmount">Credit amount (₹)</label><input name="rupees" id="creditAmount" type="number" step=".01" min=".01" required inputmode="decimal"><label for="creditDate">Credit date</label><input type="date" name="date" id="creditDate" required><button>Save credit</button></form>
<form id="payment" data-panel hidden><label for="reference">Payment reference</label><input id="reference" name="reference" maxlength="100" required><label for="paymentAmount">Amount received (₹)</label><input name="rupees" id="paymentAmount" type="number" step=".01" min=".01" required inputmode="decimal"><button>Save payment</button></form>
<form id="match" data-panel hidden><p class="detail" id="paymentInfo"></p><label for="customerPick">Customer</label><select id="customerPick"></select><label for="note">Payment note</label><textarea id="note" maxlength="1000" rows="2"></textarea><div class="actions"><button class="secondary" type="button" data-voice="note" hidden>Record note</button><button>Review match</button></div></form>
<section id="review" data-panel hidden><p id="reviewPayment" class="detail"></p><label for="choices">Credit entry</label><select id="choices"></select><dl class="recap"><dt>Outstanding on entry</dt><dd id="before"></dd><dt>After repayment</dt><dd id="after"></dd></dl><button id="confirm">Confirm repayment</button></section>
<section id="history" data-panel hidden><p>Outstanding balance</p><strong class="amount" id="owed"></strong><div class="rows" id="entries"></div></section>
<form id="ask" data-panel hidden><label for="question">Which customer's balance do you need?</label><textarea id="question" rows="2" maxlength="1000" required></textarea><div class="actions"><button class="secondary" type="button" data-voice="question" hidden>Record question</button><button>Ask</button></div></form>
<p id="feedback" role="status" aria-live="polite"></p></dialog>
<script>(${startLedger.toString()})();</script></body></html>`;
