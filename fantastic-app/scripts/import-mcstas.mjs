import {readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
if(!process.argv[2])throw Error('Usage: node scripts/import-mcstas.mjs /path/to/instrument.instr');
const source=resolve(process.argv[2]);
const text=await readFile(source,'utf8');
const start=text.indexOf('DEFINE INSTRUMENT'),end=text.indexOf('\nDECLARE',start);if(start<0||end<0)throw Error('Expected a McStas DEFINE INSTRUMENT parameter block');
const block=text.slice(start,end),names=['pulse_length','moderator_tau','moderator_n','source_frequency','lambda_min','lambda_max','source_t_max','linx','liny','loutx','louty','guide_length','guide_xwidth','guide_yheight','d_source_guide','d_guide_sample','lambda_f','d_sample_analyser','analyser_d','analyser_width','analyser_height','analyser_mosaic_h','analyser_mosaic_v','analyser_NH','analyser_NV','analyser_gap','analyser_detector_distance','detector_x','detector_y','sample_radius','sample_height','offset'];const p={};
for(const name of names){const re=new RegExp(`\\b${name}\\s*=\\s*([+-]?(?:\\d*\\.)?\\d+(?:[Ee][+-]?\\d+)?)`),match=block.match(re);if(!match)throw Error(`Missing numeric ${name}`);p[name]=Number(match[1])}
const armAngles=[...text.matchAll(/COMPONENT ana_arm(\d+) = Arm\(\)[\s\S]*?ROTATED \(0, offset \+ ([\d.]+), 90\)/g)].map(x=>[Number(x[1]),Number(x[2])]);
if(!armAngles.length)throw Error('No analyser arm angles found');
armAngles.sort((a,b)=>a[0]-b[0]);
if(armAngles.some(([index],i)=>index!==i))throw Error('Analyser arm indices must be consecutive');
p.analyser_count=armAngles.length;p.analyser_start_deg=armAngles[0][1];p.analyser_step_deg=armAngles.length>1?armAngles[1][1]-armAngles[0][1]:0;
p.analyser_angles_deg=armAngles.map(([,angle])=>angle);
const guideBlock=text.match(/COMPONENT guide = Elliptic_guide_gravity\(([\s\S]*?)\)\s*AT/),guideM=guideBlock?.[1].match(/\bm\s*=\s*([\d.]+)/);p.guide_supermirror_m=guideM?Number(guideM[1]):null;
const sourceBlock=text.match(/COMPONENT source = Source_pulsed\(([\s\S]*?)\)\s*AT/);
for(const [field,out] of [['xwidth','source_xwidth'],['yheight','source_yheight']]){const match=sourceBlock?.[1].match(new RegExp(`\\b${field}\\s*=\\s*([\\d.]+)`));if(!match)throw Error(`Missing source ${field}`);p[out]=Number(match[1])}
const output=`// Generated from ${source}. Re-run npm run import:mcstas after changing the instrument.\nexport const mcstasParameters=${JSON.stringify(p,null,2)};\n`;
await writeFile(resolve(root,'src/config/mcstasSnapshot.js'),output);console.log(`Imported ${Object.keys(p).length} geometry/source values from ${source}`);
