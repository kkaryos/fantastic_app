import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {readFile} from 'node:fs/promises';
const port=5200+Math.floor(Math.random()*300),base=`http://127.0.0.1:${port}`,googleFile='google6102f71e7ad3d18c.html';
test('Google Search Console file keeps its exact name and contents, and the build copies it',async()=>{
  const root=new URL('..',import.meta.url),content=await readFile(new URL(googleFile,root),'utf8');
  assert.equal(content,`google-site-verification: ${googleFile}`);
  assert.match(await readFile(new URL('scripts/build.mjs',root),'utf8'),new RegExp(`'${googleFile}'`));
});
test('development server serves application and ES modules when socket binding is permitted',async t=>{
  const proc=spawn(process.execPath,['scripts/dev.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});let stderr='';proc.stderr.on('data',x=>stderr+=x);
  try{
    let html;for(let i=0;i<50;i++){try{html=await(await fetch(`${base}/`)).text();break}catch{if(proc.exitCode!==null)break;await new Promise(r=>setTimeout(r,50))}}
    if(!html&&stderr.includes('EPERM')){t.skip('This sandbox forbids localhost sockets');return}
    assert.ok(html?.includes('FANTASTIC'),stderr||'No HTML response');
    const js=await fetch(`${base}/src/app.js`);assert.equal(js.status,200);assert.match(await js.text(),/WebGLScene/);
    // Google requests this exact path: status 200, HTML, no redirect, same bytes.
    const google=await fetch(`${base}/${googleFile}`,{redirect:'manual'});assert.equal(google.status,200);assert.match(google.headers.get('content-type'),/^text\/html/);
    assert.deepEqual(Buffer.from(await google.arrayBuffer()),await readFile(new URL(`../${googleFile}`,import.meta.url)));
    // Every page the header points to opens in the browser instead of downloading.
    for(const [path,type] of [['help.html',/^text\/html/],['src/assets/favicon-48.png',/^image\/png/],['README.md',/^text\/plain/]]){const r=await fetch(`${base}/${path}`);assert.equal(r.status,200,path);assert.match(r.headers.get('content-type'),type,path);await r.arrayBuffer()}
    // A folder without an index page gives 404 and must not stop the server.
    assert.equal((await fetch(`${base}/data/`)).status,404);assert.equal((await fetch(`${base}/api/health`)).status,200);
  }finally{proc.kill('SIGTERM')}
});
