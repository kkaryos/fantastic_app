import { rm,mkdir,cp,copyFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=resolve(root,'dist');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
// The Google file proves site ownership; Google rechecks it, so never remove it.
for(const page of ['index.html','help.html','google6102f71e7ad3d18c.html'])await copyFile(resolve(root,page),resolve(out,page));
await cp(resolve(root,'src'),resolve(out,'src'),{recursive:true});
await mkdir(resolve(out,'assets'),{recursive:true});
await cp(resolve(root,'assets','paper'),resolve(out,'assets','paper'),{recursive:true});
await cp(resolve(root,'docs'),resolve(out,'docs'),{recursive:true});
console.log(`Built ${out}`);
