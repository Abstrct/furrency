// Verify an unpacked release through the same server used in the container.
// node qa/release.mjs [dist] [--play]. Loopback only. No relay or account.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args=process.argv.slice(2);
const directory=resolve(args.find(x=>!x.startsWith('--'))||'dist');
const repo=fileURLToPath(new URL('..',import.meta.url));
const types={
  '.js':'text/javascript','.css':'text/css','.html':'text/html','.txt':'text/plain',
  '.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2',
  '.webmanifest':'application/manifest+json','.xml':'application/xml',
};

async function files(folder='') {
  const list=[];
  for(const item of await readdir(join(directory,folder),{withFileTypes:true})) {
    const name=folder+item.name;
    assert(!item.name.startsWith('.')&&!item.isSymbolicLink(),'Unexpected hidden file or link '+name);
    if(item.isDirectory())list.push(...await files(name+'/'));
    else {
      assert(item.isFile()&&types[extname(name)],'Unrecognized artifact '+name);
      list.push(name);
    }
  }
  return list.sort();
}

async function validate(url) {
  const paths=await files();
  const worker=await readFile(join(directory,'sw.js'),'utf8');
  const manifest=JSON.parse(worker.match(/const files = (.*);/)[1]);
  const hashes=new Map(manifest);
  assert.equal(hashes.size,manifest.length,'Duplicate offline entry');
  assert(!hashes.has('sw.js'));
  for(const path of hashes.keys())assert(paths.includes(path),'Missing '+path);
  const excluded=paths.filter(x=>!hashes.has(x));
  assert(excluded.every(x=>/^(?:404\.html|robots\.txt|sitemap\.xml|sw\.js|og\.png|fonts\/[^/]+\.txt)$/.test(x)),
    'Uncached game files '+excluded.join(', '));

  const load=(path,options)=>fetch(new URL(path,url),{redirect:'error',...options});
  let total=0,encoded=0;
  for(const path of paths) {
    const size=await readFile(join(directory,path));
    const response=await load(path,{headers:{'accept-encoding':'br, gzip'}});
    assert.equal(response.status,200,path);
    assert.equal(response.headers.get('content-type').split(';')[0],types[extname(path)],path);
    const body=Buffer.from(await response.arrayBuffer());
    assert(body.equals(size),'Server returned different content for '+path);
    if(hashes.has(path)) {
      const digest='sha256-'+createHash('sha256').update(body).digest('base64');
      assert.equal(hashes.get(path),digest,'Offline integrity '+path);
    }
    const cache=response.headers.get('cache-control');
    if(path.startsWith('assets/'))assert.match(cache,/immutable/,path);
    if(['index.html','sw.js','manifest.webmanifest'].includes(path))assert.equal(cache,'no-cache',path);
    if(path.endsWith('.js')&&body.length>1024)assert.equal(response.headers.get('content-encoding'),'br');
    total+=body.length;
    encoded+=Number(response.headers.get('content-length'));
  }
  const page=await load('');
  assert.equal(page.status,200);
  const html=await page.text();
  assert.equal(html,await readFile(join(directory,'index.html'),'utf8'));
  assert(!html.includes('%SITE_URL%'));
  const app=await (await load('manifest.webmanifest')).json();
  assert.equal(app.short_name,'Furrency');
  assert.equal(app.start_url,'./');
  assert.equal(app.scope,'./');
  for(const icon of app.icons)assert(paths.includes(icon.src));
  const etag=page.headers.get('etag');
  assert(etag);
  assert.equal((await load('',{headers:{'if-none-match':etag}})).status,304);
  assert.equal(await (await load('',{headers:{'accept-encoding':'gzip'}})).text(),html);
  assert.equal((await load('assets/absent.js')).status,404);
  console.log('Verified',paths.length,'files,',hashes.size,'offline digests,',total,'bytes,',encoded,'over HTTP with compression.');
  console.log('Root, install icons, MIME, cache policy, ETag, gzip, Brotli and missing file passed.');
}

const proc=spawn(process.execPath,['serve.mjs'],{
  cwd:repo,env:{...process.env,HOST:'127.0.0.1',PORT:'0',STATIC_DIR:directory,RELAY:'0'},
  stdio:['ignore','pipe','inherit'],
});
const exit=once(proc,'exit');
try {
  const address=await Promise.race([
    once(proc.stdout,'data',{signal:AbortSignal.timeout(5000)}).then(([line])=>line.toString()),
    exit.then(()=>{throw Error('Static host exited before binding');}),
  ]);
  const port=address.match(/http:\/\/127\.0\.0\.1:(\d+)/)?.[1];
  assert(Number(port)>0,'Missing loopback port');
  const url='http://127.0.0.1:'+port+'/';
  await validate(url);
  if(args.includes('--play')) {
    for(const run of [['qa/passport.mjs'],['qa/curling.mjs','390']]) {
      const [script,...options]=run;
      const browser=spawn(process.execPath,[script,url,...options],{cwd:repo,stdio:'inherit'});
      const [code]=await once(browser,'exit');
      assert.equal(code,0,script+' failed');
    }
  }
} finally {
  proc.kill('SIGTERM');
  await exit;
}
