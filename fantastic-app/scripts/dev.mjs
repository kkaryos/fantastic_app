import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {scanLibrary,scanDatasets,runDetail,runGeometry,runMonitors,runDetectors,monitorData,replay,powderMap,resolutionProfile,compareRuns} from '../backend/library.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const paperFigures=resolve(root,'assets','paper');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.md':'text/plain; charset=utf-8'};
const port=Number(process.env.PORT||5173);
const host=process.env.HOST||'127.0.0.1';
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))};
createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://localhost'),pathname=decodeURIComponent(url.pathname);
  if(pathname==='/api/health')return json(res,200,{status:'ok',service:'FANTASTIC read-only archive API'});
  if(pathname==='/api/runs'&&req.method==='GET')return json(res,200,{runs:await scanLibrary(url.searchParams.get('refresh')==='1')});
  if(pathname==='/api/datasets'&&req.method==='GET')return json(res,200,{datasets:await scanDatasets(url.searchParams.get('refresh')==='1')});
  let m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})$/);if(m&&req.method==='GET')return json(res,200,await runDetail(m[1]));
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/geometry$/);if(m&&req.method==='GET')return json(res,200,await runGeometry(m[1]));
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/monitors$/);if(m&&req.method==='GET')return json(res,200,await runMonitors(m[1]));
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/detectors$/);if(m&&req.method==='GET')return json(res,200,await runDetectors(m[1]));
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/monitors\/(tube[12]_det\d+)$/);if(m&&req.method==='GET')return json(res,200,await monitorData(m[1],m[2]));
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/replay$/);if(m&&req.method==='GET'){
    const a=Number(url.searchParams.get('time_start')),b=Number(url.searchParams.get('time_end'));
    if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||b-a>.2)throw Object.assign(new Error('Invalid replay interval'),{status:400});
    return json(res,200,await replay(m[1],a,b));
  }
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/qe$/);if(m&&req.method==='GET'){
    const vals=['q_min','q_max','e_min','e_max'].map(k=>url.searchParams.has(k)?Number(url.searchParams.get(k)):null),roi=vals.every(Number.isFinite)?{qMin:vals[0],qMax:vals[1],eMin:vals[2],eMax:vals[3]}:null;
    if(roi&&!(roi.qMax>roi.qMin&&roi.eMax>roi.eMin))throw Object.assign(new Error('Invalid Q–energy ROI'),{status:400});return json(res,200,await powderMap(m[1],{roi}));
  }
  m=pathname.match(/^\/api\/runs\/([a-f0-9]{16})\/resolution$/);if(m&&req.method==='GET')return json(res,200,await resolutionProfile(m[1]));
  if(pathname==='/api/compare'&&req.method==='GET')return json(res,200,await compareRuns((url.searchParams.get('ids')||'').split(',').filter(Boolean)));
  let path,base;
  if(pathname.startsWith('/assets/paper/')){base=paperFigures;path=resolve(base,'.'+pathname.slice('/assets/paper'.length))}else{base=root;path=resolve(base,'.'+pathname)}
  if(path!==base&&!path.startsWith(base+sep))throw Object.assign(new Error('Outside project'),{status:403});
  const file=(await stat(path)).isDirectory()?resolve(path,'index.html'):path;
  // Read first: a missing file must give 404, not fail after the 200 header.
  const content=await readFile(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(content);
}catch(error){if(String(req.url).startsWith('/api/'))json(res,error.status||500,{error:error.message});else{res.writeHead(error.status||404);res.end('Not found')}}}).listen(port,host,()=>console.log(`FANTASTIC: http://${host}:${port}`));
