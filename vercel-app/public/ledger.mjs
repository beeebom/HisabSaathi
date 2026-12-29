export const storageKey = 'hisabsaathi.ledger.v1';
export const emptyLedger = () => ({customers:[], credits:[], payments:[]});
export const sampleNote = 'Ye Ramesh bhai ke kal ke udhaar ka hai.';
export const languages = {
  'bn-IN':'Bengali', 'gu-IN':'Gujarati', 'hi-IN':'Hindi', 'kn-IN':'Kannada', 'ml-IN':'Malayalam',
  'mr-IN':'Marathi', 'od-IN':'Odia', 'pa-IN':'Punjabi', 'ta-IN':'Tamil', 'te-IN':'Telugu',
};
export const money = new Intl.NumberFormat('en-IN', {
  style:'currency', currency:'INR', minimumFractionDigits:0, maximumFractionDigits:2,
});
const day = date => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(date);
export const today = () => day(new Date());
const clean = text => text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');

export function seed() {
  const yesterday = day(new Date(Date.now() - 86400000));
  return {
    customers:[
      {id:'ramesh', name:'Ramesh', aliases:['रमेश']},
      {id:'meena', name:'Meena', aliases:['मीना']},
      {id:'farah', name:'Farah', aliases:['फ़राह','फराह']},
    ],
    credits:[
      {id:'groceries', customer:'ramesh', description:'Grocery credit', amount:50000, date:yesterday},
      {id:'household', customer:'meena', description:'Household supplies', amount:85000, date:yesterday},
      {id:'essentials', customer:'farah', description:'Weekly essentials', amount:36000, date:yesterday},
    ],
    payments:[{id:'sample', reference:'DEMO-042', amount:20000, date:today(), sample:true}],
  };
}

export function parseAmount(value) {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.trim());
  const amount = match && Number(match[1]) * 100 + Number((match[2] || '').padEnd(2,'0'));
  if (!amount) throw Error('Enter a positive rupee amount with up to two decimal places.');
  return amount;
}

export function addCredit(state, {customer, description, amount}) {
  const name = customer.trim(), label = description.trim(), paise = parseAmount(amount);
  if (!name || name.length > 80 || !label || label.length > 120) throw Error('Enter a customer and credit description.');
  let person = state.customers.find(entry => clean(entry.name) === clean(name));
  if (!person) {
    person = {id:crypto.randomUUID(),name,aliases:[]};
    state.customers.push(person);
  }
  state.credits.push({id:crypto.randomUUID(),customer:person.id,description:label,amount:paise,date:today()});
  return person.id;
}

export function addPayment(state, {reference, amount}) {
  const label = reference.trim(), paise = parseAmount(amount);
  if (!label || label.length > 100) throw Error('Enter a payment reference.');
  if (state.payments.some(payment => clean(payment.reference) === clean(label))) throw Error('This payment reference is already in the inbox.');
  const record = {id:crypto.randomUUID(),reference:label,amount:paise,date:today(),sample:false};
  state.payments.push(record);
  return record.id;
}

export function creditBalance(state, credit) {
  return credit.amount - state.payments.reduce((sum, entry) => sum + (entry.credit === credit.id ? entry.amount : 0),0);
}

export function history(state, customer) {
  const credits = state.credits.filter(credit => credit.customer === customer);
  const ids = new Set(credits.map(credit => credit.id));
  return [
    ...credits.map(credit => ({...credit,label:credit.description})),
    ...state.payments.filter(payment => ids.has(payment.credit))
      .map(payment => ({...payment,label:'Repayment · '+payment.reference,amount:-payment.amount,date:payment.confirmedDate || payment.date})),
  ].sort((a,b) => a.date.localeCompare(b.date) || Number(b.amount > 0) - Number(a.amount > 0));
}

export function candidates(state, payment, customer, date=null) {
  if (!payment || payment.credit) return [];
  return state.credits.filter(credit => credit.customer === customer && (!date || credit.date === date))
    .map(credit => ({...credit,before:creditBalance(state,credit)}))
    .filter(credit => credit.before >= payment.amount);
}

export function byName(state, suggestedName) {
  const query = clean(suggestedName);
  const matches = state.customers.filter(customer => [customer.name,...customer.aliases].some(name => clean(name) === query));
  return matches.length === 1 ? matches[0].id : null;
}

export function fromNote(state, note) {
  const words = value => clean(value).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).join(' ');
  const phrase = words(note);
  if (!/(?:\budhaar\b|\bcredit\b|\bkhata\b|उधार|उधारी)/u.test(phrase) ||
      /(?:\bnot\b|\bnever\b|\bnahi\b|नहीं)/u.test(phrase)) return null;
  const matches = state.customers.filter(customer => [customer.name,...customer.aliases]
    .some(name => (' '+phrase+' ').includes(' '+words(name)+' ') && words(name)));
  return matches.length === 1 ? matches[0].id : null;
}

export function confirmPayment(state, review) {
  const payment = state.payments.find(entry => entry.id === review.payment);
  const credit = state.credits.find(entry => entry.id === review.credit);
  if (payment?.credit === credit?.id && credit) return credit.customer;
  if (!payment || payment.credit || !credit || payment.amount !== review.amount ||
      creditBalance(state,credit) !== review.before || review.before < payment.amount) {
    throw Error('The balance or payment changed. Review the match again.');
  }
  payment.credit = credit.id;
  payment.confirmedDate = today();
  payment.note = review.note;
  return credit.customer;
}

export function restoreBackup(current, backup) {
  if (current.customers.length || current.credits.length || current.payments.length)
    throw Error('Restore into an empty ledger to keep existing entries safe.');
  const invalid = () => { throw Error('This file is not a valid HisabSaathi backup.'); };
  const data = backup?.ledger;
  if (backup?.format !== 'hisabsaathi-v1' || !data) invalid();
  const validText = (value,max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value+'T');
  const validAmount = value => Number.isInteger(value) && value > 0 && value <= 999999999;
  for (const key of ['customers','credits','payments']) {
    const rows=data[key];
    if (!Array.isArray(rows) || rows.some(row=>!validText(row?.id,100)) ||
        new Set(rows.map(row=>row.id)).size !== rows.length) invalid();
  }
  const customers=new Set(), names=new Set(), references=new Set(), balances=new Map();
  for (const person of data.customers) {
    if (!validText(person.name,80) || names.has(clean(person.name)) || !Array.isArray(person.aliases) ||
        person.aliases.some(alias=>!validText(alias,80))) invalid();
    customers.add(person.id); names.add(clean(person.name));
  }
  for (const credit of data.credits) {
    if (!customers.has(credit.customer) || !validText(credit.description,120) ||
        !validAmount(credit.amount) || !validDate(credit.date)) invalid();
    balances.set(credit.id,credit.amount);
  }
  for (const payment of data.payments) {
    if (!validText(payment.reference,100) || references.has(clean(payment.reference)) ||
        !validAmount(payment.amount) || !validDate(payment.date)) invalid();
    references.add(clean(payment.reference));
    if (payment.credit !== undefined) {
      if (!balances.has(payment.credit) || balances.get(payment.credit)<payment.amount || !validDate(payment.confirmedDate)) invalid();
      balances.set(payment.credit,balances.get(payment.credit)-payment.amount);
    }
  }
  Object.assign(current,{customers:data.customers,credits:data.credits,payments:data.payments});
}

export function statementCSV(state,id) {
  const cell = value => '"'+String(value).replace(/^[\s]*[=+@-]/,match=>"'"+match).replaceAll('"','""')+'"';
  let balance=0;
  const rows=history(state,id).map(entry=>{
    balance+=entry.amount;
    return [entry.date,cell(entry.label),entry.amount>0?(entry.amount/100).toFixed(2):'',
      entry.amount<0?(-entry.amount/100).toFixed(2):'',(balance/100).toFixed(2)].join(',');
  });
  return ['Date,Entry,Credit INR,Repayment INR,Balance INR',...rows].join('\r\n');
}
