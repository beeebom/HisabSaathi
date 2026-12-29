import {languages} from '../public/ledger.mjs';

class RequestError extends Error {
  constructor(status,message) { super(message); this.status=status; }
}

const availability = env => !!(env.SARVAM_API_KEY && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
const respond = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

async function read(request,max) {
  if (Number(request.headers.get('Content-Length')) > max) throw new RequestError(413,'The submission is too large.');
  const reader = request.body?.getReader();
  const parts = [];
  let length = 0;
  if (reader) {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) {
        await reader.cancel();
        throw new RequestError(413,'The submission is too large.');
      }
      parts.push(value);
    }
  }
  if (!length) throw new RequestError(400,'Send a note or recording.');
  return new Blob(parts);
}

async function reserve(env,send,cost) {
  const date = new Date().toISOString().slice(0,10);
  const script = "local n=tonumber(redis.call('GET',KEYS[1]) or '0'); local cost=tonumber(ARGV[1]); if n+cost>100 then return 0 end; redis.call('SET',KEYS[1],n+cost,'EX',172800); return 1";
  const result = await send(env.UPSTASH_REDIS_REST_URL,{
    method:'POST',headers:{Authorization:'Bearer '+env.UPSTASH_REDIS_REST_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify(['EVAL',script,1,'hisabsaathi:vercel:'+date,cost]),signal:AbortSignal.timeout(4000),
  });
  if (!result.ok) throw Error();
  const {result:allowed,error} = await result.json();
  if (error || ![0,1].includes(allowed)) throw Error();
  if (!allowed) throw new RequestError(429,'The daily AI allowance is used. Choose a customer directly and continue.');
}

async function provider(env,send,path,body) {
  const headers = {'api-subscription-key':env.SARVAM_API_KEY};
  if (!(body instanceof FormData)) headers['Content-Type']='application/json';
  const response = await send('https://api.sarvam.ai/'+path,{
    method:'POST',headers,body:body instanceof FormData ? body : JSON.stringify(body),signal:AbortSignal.timeout(18000),
  });
  if (!response.ok) throw Error();
  return response.json();
}

export async function handle(request, env=process.env, send=fetch) {
  const url = new URL(request.url), action = url.searchParams.get('action');
  if (request.method==='GET') return respond({live:availability(env)});
  if (request.method!=='POST') return respond({message:'Unsupported request.'},405);
  if (request.headers.get('Origin')!==url.origin) return respond({message:'Open HisabSaathi on its own site.'},403);
  try {
    if (!availability(env)) throw new RequestError(503,'Live voice is unavailable here. Type the note or select a customer.');
    const type = request.headers.get('Content-Type')?.split(';')[0];
    if (action==='transcribe') {
      if (!['audio/webm','audio/mp4','audio/wav'].includes(type)) throw new RequestError(415,'Use WebM, MP4 or WAV audio.');
      const clip = await read(request,3*1024*1024), form = new FormData();
      form.set('file',clip.slice(0,clip.size,type),'note.'+type.split('/')[1]);
      form.set('model','saaras:v4'); form.set('mode','codemix');
      await reserve(env,send,1);
      const result = await provider(env,send,'speech-to-text',form);
      if (!result.transcript?.trim()) throw new RequestError(400,'No speech detected. Try again or type the note.');
      return respond({text:result.transcript.trim().slice(0,500)});
    }
    if (!['match','receipt'].includes(action)) throw new RequestError(404,'Unknown action.');
    if (type!=='application/json') throw new RequestError(415,'Send JSON.');
    let body;
    try { body=JSON.parse(await (await read(request,4096)).text()); }
    catch(error) { if (error instanceof RequestError) throw error; throw new RequestError(400,'Invalid request body.'); }
    if (!body || typeof body!=='object') throw new RequestError(400,'Invalid request body.');
    if (action==='match') {
      if (typeof body.text!=='string' || !body.text.trim() || body.text.length>500) throw new RequestError(400,'Enter a short payment explanation.');
      await reserve(env,send,1);
      const result = await provider(env,send,'v2/chat/completions',{
        model:'sarvam-105b-conversations',temperature:0,max_tokens:512,response_format:{type:'json_object'},
        messages:[
          {role:'system',content:'An incoming payment has already arrived. The shopkeeper is explaining what that payment was for. Return JSON with customer (name without honorifics, original or Latin script, null if unclear), date (only YYYY-MM-DD if explicitly given, otherwise null), and repayment (boolean). Set repayment true when the explanation says the incoming payment is for earlier credit, even without a verb like paid. Set it false for new purchases, unclear purposes, or negation. Do not invent a person or date.'},
          {role:'user',content:'Ye Kavita ji ke kal ke udhaar ka hai.'},
          {role:'assistant',content:'{"customer":"Kavita","date":null,"repayment":true}'},
          {role:'user',content:body.text},
        ],
      });
      try {
        const hint = JSON.parse(result.choices[0].message.content);
        if (hint.repayment===true && typeof hint.customer==='string' && hint.customer.trim() && hint.customer.length<=80 &&
          (hint.date===null || (typeof hint.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(hint.date)))) {
          return respond({customer:hint.customer.trim(),date:hint.date});
        }
      } catch {}
      return respond({customer:null,date:null});
    }
    const {language,amount} = body;
    if (!Object.hasOwn(languages,language) || !Number.isSafeInteger(amount) || amount<0) throw new RequestError(400,'Choose a receipt language.');
    await reserve(env,send,2);
    const translation = await provider(env,send,'translate',{
      input:'Remaining balance',source_language_code:'en-IN',target_language_code:language,model:'sarvam-translate:v1',
    });
    if (!translation.translated_text?.trim()) throw Error();
    const voice = await provider(env,send,'text-to-speech',{
      text:translation.translated_text.trim()+': ₹'+(amount/100).toFixed(amount%100 ? 2 : 0)+'.',
      target_language_code:language,model:'bulbul:v3',speaker:'shubh',output_audio_codec:'wav',
    });
    const audio = Buffer.from(voice.audios[0],'base64');
    if (audio.length<=44 || audio.toString('ascii',0,4)!=='RIFF' || audio.toString('ascii',8,12)!=='WAVE') throw Error();
    return new Response(audio,{headers:{'Content-Type':'audio/wav','Cache-Control':'no-store'}});
  } catch(error) {
    if (error instanceof RequestError) return respond({message:error.message},error.status);
    return respond({message:'Sarvam is temporarily unavailable. Retry or continue manually.'},503);
  }
}

export default {fetch: request => handle(request)};
