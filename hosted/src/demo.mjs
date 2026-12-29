function startDemo() {
  const el = id => document.getElementById(id);
  const sample = 'Ye Ramesh bhai ke kal ke udhaar ka hai.';
  const storageKey = 'hisabsaathi.sample.confirmed.v1';
  let confirmed = false, live = false, pending = false;
  try { confirmed = localStorage.getItem(storageKey) === 'yes'; } catch {}
  const status = message => { el('status').textContent = message; };
  function render() {
    el('explain').hidden = confirmed;
    el('review').hidden = true;
    el('saved').hidden = !confirmed;
    el('record').hidden = !live;
  }
  async function send(path, body, type) {
    const response = await fetch('/api/demo/' + path, {
      method:'POST', headers:{'Content-Type':type}, body
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.message || 'Please try again.');
    return result;
  }
  async function run(task) {
    if (pending) return;
    pending = true;
    const controls = document.querySelectorAll('button, textarea');
    controls.forEach(control => control.disabled = true);
    status('');
    try { await task(); }
    catch (error) { status(error.message); }
    finally {
      pending = false;
      controls.forEach(control => control.disabled = false);
    }
  }
  el('sample').onclick = () => { el('note').value = sample; el('note').focus(); };
  const normalized = value => value.trim().toLowerCase().replace(/[.!।]+$/, '').replace(/\s+/g, ' ');
  el('match').onclick = () => run(async () => {
    const note = el('note').value.trim();
    if (!note) { status('Record or type an explanation first.'); el('note').focus(); return; }
    let matched, source;
    if (live) {
      status('Sarvam is checking the note…');
      try {
        matched = (await send('match',JSON.stringify({text:note}),'application/json')).matched;
        source = 'Suggested by Sarvam 105B';
      } catch {
        status('Live matching is unavailable. You can still use the sample note.');
      }
    }
    if (matched === undefined) {
      matched = [sample, 'Ramesh paid his old credit', 'यह रमेश के कल के उधार का है'].some(value => normalized(value) === normalized(note));
      source = 'Matched using the built-in sample';
    }
    if (!matched) { status('No clear match. Mention Ramesh and that this payment is for his earlier credit.'); return; }
    status('');
    el('source').textContent = source;
    el('explain').hidden = true;
    el('review').hidden = false;
    el('confirm').focus();
  });
  el('cancel').onclick = () => { status('Payment is still pending. Ramesh owes ₹500.'); render(); el('note').focus(); };
  el('confirm').onclick = () => {
    if (confirmed || el('review').hidden) return;
    confirmed = true;
    try {
      localStorage.setItem(storageKey,'yes');
      status('Repayment confirmed. This sample stays saved in this browser.');
    } catch { status('Repayment confirmed. Browser storage is blocked, so it will reset on refresh.'); }
    render();
    el('savedTitle').focus();
  };
  el('reset').onclick = () => {
    confirmed = false;
    try { localStorage.removeItem(storageKey); } catch {}
    el('note').value = '';
    status('');
    render();
    el('note').focus();
  };
  function record() {
    return run(async () => {
      const mime = ['audio/webm','audio/mp4'].find(type => window.MediaRecorder?.isTypeSupported(type));
      if (!mime || !navigator.mediaDevices) throw Error('Recording is unavailable on this browser. Type the note instead.');
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({audio:true}); }
      catch { throw Error('Microphone unavailable. Type your note or use the sample.'); }
      const button = el('record');
      let timer;
      try {
        const recorder = new MediaRecorder(stream,{mimeType:mime}), chunks = [];
        const recording = await new Promise((resolve,reject) => {
          recorder.ondataavailable = event => chunks.push(event.data);
          recorder.onstop = () => resolve(new Blob(chunks,{type:mime}));
          recorder.onerror = () => reject(Error('Recording failed. Try typing your note.'));
          const stop = () => { if (recorder.state === 'recording') recorder.stop(); };
          recorder.start();
          button.disabled = false;
          button.textContent = 'Stop recording';
          button.onclick = stop;
          timer = setTimeout(stop, 20000);
          status('Recording…');
        });
        stream.getTracks().forEach(track => track.stop());
        button.disabled = true;
        status('Saaras is transcribing…');
        const result = await send('transcribe',recording,mime);
        el('note').value = result.text;
        status('Transcript ready. Edit it if needed, then review the match.');
      } finally {
        clearTimeout(timer);
        stream.getTracks().forEach(track => track.stop());
        button.textContent = 'Record explanation';
        button.onclick = record;
      }
    });
  }
  el('record').onclick = record;
  render();
  fetch('/api/demo/mode').then(response => response.json()).then(data => {
    live = data.live === true;
    el('record').hidden = !live;
  }).catch(() => {});
}

export const demoPage = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Try HisabSaathi</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f1e8;color:#20372f;font:1rem/1.5 system-ui}
[hidden]{display:none!important}header{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem clamp(1rem,6vw,6rem);border-bottom:1px solid #c9cbbd}
header strong{font:700 1.4rem Georgia}a{color:#20543e}main{max-width:42rem;margin:2.5rem auto;padding:0 1rem}
article{background:#fffdf7;border:1px solid #d2d1c4;border-radius:1rem;padding:clamp(1rem,5vw,2.5rem)}
h1,h2{font-family:Georgia;margin:.3em 0}h1{font-size:clamp(2.5rem,10vw,4rem)}h2{font-size:1.8rem}
small,label{font-weight:650}textarea{width:100%;margin:.5rem 0;padding:.8rem;font:inherit;border:1px solid #88968a;border-radius:.4rem}
.actions{display:flex;gap:.55rem;flex-wrap:wrap}button{font:inherit;font-weight:650;padding:.7rem .9rem;border:0;border-radius:.45rem;background:#20543e;color:white;cursor:pointer}
button.secondary{background:#e6e9df;color:#20372f}button:disabled{opacity:.55}.balance{font:700 2.8rem Georgia;color:#20543e}li{padding:.3rem 0}
</style></head><body>
<header><strong>HisabSaathi</strong><a href="/shop">Private shop ledger</a></header>
<main><article><small>Sample UPI payment · DEMO-042</small><h1>₹200 received</h1>
<section id="explain"><h2>What was this payment for?</h2>
<p>Try a fictional repayment. Use sample names and amounts in your note.</p>
<div class="actions"><button class="secondary" id="record" hidden>Record explanation</button><button class="secondary" id="sample">Use sample note</button></div>
<p><label for="note">Payment explanation</label><textarea id="note" rows="3" maxlength="500" placeholder="Ye Ramesh bhai ke kal ke udhaar ka hai."></textarea></p>
<button id="match">Review match</button></section>
<section id="review" hidden><small id="source"></small><h2>Ramesh’s grocery credit</h2>
<p>Outstanding ₹500 · Payment ₹200</p><p class="balance">₹300 after repayment</p>
<div class="actions"><button id="confirm">Confirm repayment</button><button class="secondary" id="cancel">Cancel</button></div></section>
<section id="saved" hidden><h2 id="savedTitle" tabindex="-1">Ramesh’s remaining balance</h2>
<p class="balance">₹300</p><ul><li>Grocery credit · +₹500</li><li>UPI repayment · −₹200 · DEMO-042</li></ul>
<button class="secondary" id="reset">Reset sample</button></section>
<p id="status" role="status"></p></article></main>
<script>(${startDemo.toString()})();</script></body></html>`;
