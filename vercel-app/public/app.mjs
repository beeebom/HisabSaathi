import {
  storageKey, sampleNote, languages, money, seed, addCredit, addPayment,
  history, candidates, byName, fromNote, confirmPayment,
} from './ledger.mjs';

const el = id => document.getElementById(id);
const text = (tag,value) => Object.assign(document.createElement(tag),{textContent:value});
const amount = paise => money.format(paise/100);
const notice = value => { el('notice').textContent=value; };
const params = new URLSearchParams(location.search);
let state, paymentId, customerId, choices, live=false, busy=false, receiptUrl;

function read() {
  const saved = localStorage.getItem(storageKey);
  return saved ? JSON.parse(saved) : seed();
}

async function update(change) {
  const write = () => {
    const current = read();
    const result = change(current);
    localStorage.setItem(storageKey,JSON.stringify(current));
    state = current;
    return result;
  };
  return navigator.locks ? navigator.locks.request(storageKey,write) : write();
}

function row(label,description,right,active,handler) {
  const button = text('button','');
  const detail = text('span',label);
  detail.append(text('small',description));
  button.append(detail,text('strong',right));
  button.setAttribute('aria-pressed',String(active));
  button.onclick = handler;
  return button;
}

function selectPayment(id, clear=true) {
  paymentId = id;
  customerId = null;
  choices = null;
  if (clear) { el('note').value=''; el('manual').value=''; notice(''); }
  const url = new URL(location.href);
  url.searchParams.set('payment',id);
  window.history.replaceState(null,'',url);
}

function list() {
  const pending = state.payments.filter(payment => !payment.credit);
  const balances = state.customers.map(customer => history(state,customer.id).reduce((sum,entry)=>sum+entry.amount,0));
  el('outstanding').textContent = amount(balances.reduce((sum,balance)=>sum+balance,0));
  el('customers').replaceChildren(...state.customers.map((customer,index) =>
    row(customer.name,'Customer ledger',amount(balances[index]),customer.id===customerId,()=>{
      if (busy) return;
      customerId=customer.id; choices=null; notice(''); render();
      el('customer-title').focus();
    })));
  el('pending-count').textContent = pending.length+' pending';
  el('payments').replaceChildren(...state.payments.map(payment =>
    row(payment.reference,payment.credit?'Linked':payment.sample?'Sample · Pending':'Manual · Pending',
      amount(payment.amount),!customerId && paymentId===payment.id,()=>{
        if (busy) return;
        selectPayment(payment.id); render(); el('work-title').focus();
      })));
  el('names').replaceChildren(...state.customers.map(customer => new Option(customer.name)));
  const previous = el('manual').value;
  el('manual').replaceChildren(new Option('Choose a customer',''),...state.customers.map(customer=>new Option(customer.name,customer.id)));
  el('manual').value = state.customers.some(customer=>customer.id===previous) ? previous : '';
}

function clearAudio() {
  if (receiptUrl) URL.revokeObjectURL(receiptUrl);
  receiptUrl = null;
  el('audio').removeAttribute('src');
  el('audio').hidden = true;
}

function showHistory(id,saved) {
  const customer=state.customers.find(entry=>entry.id===id);
  const entries=history(state,id);
  clearAudio();
  el('customer-title').textContent=customer.name+"'s ledger";
  el('balance').textContent=amount(entries.reduce((sum,entry)=>sum+entry.amount,0));
  el('history-status').textContent=saved?'Repayment saved':'Customer history';
  el('entries').replaceChildren(...entries.map(entry=>{
    const line=text('li',''), detail=text('span',entry.label);
    detail.append(text('small',entry.date));
    line.append(detail,text('strong',entry.amount>0?'+'+amount(entry.amount):amount(entry.amount)));
    return line;
  }));
  el('history').hidden=false;
  el('receipt').hidden=!live;
}

function render() {
  list();
  const payment = state.payments.find(entry=>entry.id===paymentId);
  el('history').hidden=true;
  el('journey').hidden=!!customerId || !payment;
  el('payment-source').hidden=el('journey').hidden;
  el('work-title').textContent=customerId?'Customer balance':'Link a payment';
  if (customerId) { showHistory(customerId,false); return; }
  if (!payment) return;
  el('payment-source').textContent=payment.sample?'Sample payment':'Manual payment';
  el('reference').textContent=payment.reference;
  el('payment-amount').textContent=amount(payment.amount);
  el('payment-status').textContent=payment.credit?'Confirmed':'Pending';
  el('use-note').hidden=!payment.sample;
  el('record').hidden=!live;
  el('explain').hidden=!!payment.credit || !!choices;
  el('review').hidden=!choices || !!payment.credit;
  [...el('steps').children].forEach((item,index)=>{
    if (index===(payment.credit?3:choices?2:1)) item.setAttribute('aria-current','step');
    else item.removeAttribute('aria-current');
  });
  if (payment.credit) showHistory(state.credits.find(credit=>credit.id===payment.credit).customer,true);
}

function project() {
  const credit=choices?.find(entry=>entry.id===el('choices').value);
  const payment=state.payments.find(entry=>entry.id===paymentId);
  el('confirm').disabled=!credit;
  el('before').textContent=credit?amount(credit.before):'—';
  el('deduction').textContent=amount(payment.amount);
  el('after').textContent=credit?amount(credit.before-payment.amount):'—';
}

async function api(action,body) {
  const response=await fetch('/api/sarvam?action='+action,{
    method:'POST',headers:{'Content-Type':body instanceof Blob?body.type:'application/json'},
    body:body instanceof Blob?body:JSON.stringify(body),
  });
  if (!response.ok) throw Error((await response.json()).message);
  return action==='receipt'?response.blob():response.json();
}

async function run(task) {
  if (busy) return;
  busy=true; notice('');
  const controls=document.querySelectorAll('button,select,textarea');
  controls.forEach(control=>control.disabled=true);
  try { await task(); }
  catch(error) { notice(error.message); }
  finally {
    busy=false;
    controls.forEach(control=>control.disabled=false);
    if (choices && !el('review').hidden) project();
  }
}

el('explain').onsubmit=event=>{
  event.preventDefault();
  run(async()=>{
    const note=el('note').value.trim(), manual=el('manual').value;
    let id=manual,date=null,source='Customer selected by you',fallback='';
    if (!id && !note) throw Error('Record or type a note, or choose a customer directly.');
    if (!id && live) {
      try {
        notice('Checking the payment explanation…');
        const hint=await api('match',{text:note});
        id=hint.customer && byName(state,hint.customer);
        date=hint.date;
        source='Suggested by Sarvam 105B';
      } catch(error) { fallback=error.message+' '; }
    }
    if (!id && !manual) {
      id=fromNote(state,note);
      date=null;
      source='Matched from the note';
    }
    if (!id) throw Error(fallback+'Choose the customer directly to review their credit.');
    const payment=state.payments.find(entry=>entry.id===paymentId);
    const options=candidates(state,payment,id,date);
    if (!options.length) throw Error('No eligible credit covers this payment for that customer and date. Check the note or choose another customer.');
    choices=options;
    el('match-source').textContent=source;
    const optionsList=options.map(credit=>new Option(state.customers.find(person=>person.id===credit.customer).name+' · '+credit.description+' · '+credit.date,credit.id));
    if (options.length>1) optionsList.unshift(new Option('Choose the credit entry',''));
    el('choices').replaceChildren(...optionsList);
    notice(fallback.trim());
    render();
    project();
  });
};

el('choices').onchange=project;
el('back').onclick=()=>{choices=null;notice('');render();el('note').focus();};
el('use-note').onclick=()=>{el('note').value=sampleNote;el('note').focus();};
el('confirm').onclick=()=>run(async()=>{
  const credit=choices?.find(entry=>entry.id===el('choices').value);
  if (!credit) return;
  const payment=state.payments.find(entry=>entry.id===paymentId);
  try {
    await update(current=>confirmPayment(current,{
      payment:paymentId,credit:credit.id,amount:payment.amount,before:credit.before,note:el('note').value.trim(),
    }));
  } catch(error) {
    state=read(); choices=null; render(); throw error;
  }
  choices=null;render();
  notice('Repayment saved in this browser.');
  el('customer-title').focus();
});

async function record() {
  const mime=['audio/webm','audio/mp4'].find(type=>window.MediaRecorder?.isTypeSupported(type));
  if (!mime || !navigator.mediaDevices) throw Error('Recording is unavailable here. Type your explanation instead.');
  let stream;
  try { stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
  catch { throw Error('Microphone access is unavailable. Type the note or choose a customer.'); }
  const button=el('record');
  let timer;
  try {
    const recorder=new MediaRecorder(stream,{mimeType:mime}), chunks=[];
    const clip=await new Promise((resolve,reject)=>{
      recorder.ondataavailable=event=>chunks.push(event.data);
      recorder.onstop=()=>resolve(new Blob(chunks,{type:mime}));
      recorder.onerror=()=>reject(Error('Recording failed. Type your explanation instead.'));
      const stop=()=>{if(recorder.state==='recording') recorder.stop();};
      recorder.start();
      button.disabled=false;button.textContent='Stop recording';button.onclick=stop;
      timer=setTimeout(stop,20000);
      notice('Recording. The clip is sent to Saaras when you stop.');
    });
    stream.getTracks().forEach(track=>track.stop());
    button.disabled=true;
    notice('Transcribing your note…');
    el('note').value=(await api('transcribe',clip)).text;
    notice('Transcript ready. Edit it if needed before matching.');
  } finally {
    clearTimeout(timer);stream.getTracks().forEach(track=>track.stop());
    button.textContent='Record voice note';button.onclick=()=>run(record);
  }
}

el('record').onclick=()=>run(record);
el('language').replaceChildren(...Object.entries(languages).map(([code,name])=>new Option(name,code)));
el('language').value='hi-IN';
el('receipt').onsubmit=event=>{
  event.preventDefault();
  run(async()=>{
    const payment=state.payments.find(entry=>entry.id===paymentId);
    const id=customerId || state.credits.find(credit=>credit.id===payment.credit).customer;
    const balance=history(state,id).reduce((sum,entry)=>sum+entry.amount,0);
    notice('Generating spoken receipt…');
    const clip=await api('receipt',{language:el('language').value,amount:balance});
    clearAudio();
    receiptUrl=URL.createObjectURL(clip);
    el('audio').src=receiptUrl;el('audio').hidden=false;
    notice('Receipt ready to play.');
  });
};

function editor(kind) {
  el('dialog-title').textContent=kind==='credit'?'Add customer credit':'Record a received payment';
  for (const type of ['credit','payment']) el(type+'-form').hidden=type!==kind;
  el('form-error').textContent='';
  el('editor').showModal();
}

el('add-credit').onclick=()=>editor('credit');
el('add-payment').onclick=()=>editor('payment');
el('close').onclick=()=>el('editor').close();
for (const [kind,add] of [['credit',addCredit],['payment',addPayment]]) {
  el(kind+'-form').onsubmit=async event=>{
    event.preventDefault();
    if (busy) return;
    busy=true;
    const form=event.currentTarget, button=form.querySelector('button');
    button.disabled=true;
    try {
      const id=await update(current=>add(current,Object.fromEntries(new FormData(form))));
      form.reset(); el('editor').close();
      if (kind==='payment') selectPayment(id);
      else { customerId=id;choices=null; }
      render();
      notice(kind==='payment'?'Payment recorded. Explain it or choose a customer to continue.':'Credit saved.');
    } catch(error) { el('form-error').textContent=error.message; }
    finally { busy=false;button.disabled=false; }
  };
}

el('work-title').tabIndex=-1;
el('customer-title').tabIndex=-1;
try {
  await update(()=>{});
  const initial=params.get('payment') || (params.has('story')?'sample':null);
  selectPayment(state.payments.some(payment=>payment.id===initial)?initial:state.payments[0].id);
  render();
  fetch('/api/sarvam').then(response=>response.json()).then(data=>{
    live=!!data.live;
    el('record').hidden=!live;
    el('receipt').hidden=!live;
  }).catch(()=>{});
} catch {
  notice('Browser storage is unavailable. Allow site storage and reload to use the ledger.');
  el('add-credit').disabled=true;el('add-payment').disabled=true;
}
