import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {Readable} from 'node:stream';
import api from './api/sarvam.mjs';

const files = {
  '/':['index.html','text/html'], '/ledger.html':['ledger.html','text/html'],
  '/style.css':['style.css','text/css'], '/app.mjs':['app.mjs','text/javascript'], '/ledger.mjs':['ledger.mjs','text/javascript'],
  '/kirana-shop.png':['kirana-shop.png','image/png'],
};
const port = Number(process.env.PORT || 3000);
createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://'+req.headers.host);
    if (url.pathname==='/api/sarvam') {
      const body = ['GET','HEAD'].includes(req.method) ? {} : {body:Readable.toWeb(req),duplex:'half'};
      const response = await api.fetch(new Request(url,{method:req.method,headers:req.headers,...body}));
      res.writeHead(response.status,Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(res);
      else res.end();
      return;
    }
    if (!Object.hasOwn(files,url.pathname)) return res.writeHead(404).end();
    const [name,type]=files[url.pathname];
    const data=await readFile(new URL('./public/'+name,import.meta.url));
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(data);
  } catch { res.writeHead(500).end(); }
}).listen(port,'127.0.0.1',function () {
  console.log('HisabSaathi at http://127.0.0.1:'+this.address().port);
});
