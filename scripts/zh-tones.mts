// Measures the tone of every single-syllable recording: node --experimental-strip-types scripts/zh-tones.mts (needs ffmpeg).
// Tones 1 and 4 must agree. A few 2/3 mix-ups are normal: spoken alone, both dip before they rise.
import { execFileSync } from 'node:child_process'; import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
import { pitchTrack, curve, shapeOf } from '../zh/src/pitch.ts';
const M: Record<string, number> = {}; 'āēīōūǖ|áéíóúǘ|ǎěǐǒǔǚ|àèìòùǜ'.split('|').forEach((r,i)=>[...r].forEach(c=>M[c]=i+1));
const want=new Map<string,number>(); for(const cs of Object.values(JSON.parse(readFileSync('zh/content/tones.json','utf8')))) [...(cs as string)].forEach((c,i)=>want.set(c,i+1));
const walk=(o:any)=>{ if(Array.isArray(o)) o.forEach(walk); else if(o&&typeof o==='object'){ if(o.zh&&o.py&&[...o.zh].length===1) want.set(o.zh,Math.max(0,...[...o.py].map((c:string)=>M[c]??0))); Object.values(o).forEach(walk);} };
for(const d of ['lessons','sounds']) for(const f of readdirSync('zh/content/'+d)) walk(JSON.parse(readFileSync(`zh/content/${d}/${f}`,'utf8')));
let n=0,ok=0; for(const [c,t] of want){ if(!t) continue; const f='zh/public/audio/'+createHash('sha1').update(c).digest('hex').slice(0,12)+'.mp3'; if(!existsSync(f)) {console.log('missing',c);continue;}
 const raw=execFileSync('ffmpeg',['-loglevel','error','-i',f,'-f','f32le','-ac','1','-ar','24000','-'],{maxBuffer:1e8}); const x=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 const cv=curve(pitchTrack(x,24000)); const s=shapeOf(cv); n++; if(s===t) ok++; else { const v=cv.filter(q=>q.s!==null).map(q=>q.s!); console.log(c,t,'→',s,(x.length/24000).toFixed(2)+'s n='+v.length,[.02,.15,.3,.45,.6,.75,.9,.98].map(k=>v[Math.round(k*(v.length-1))]?.toFixed(1)).join(' ')); } }
console.log(ok+'/'+n);
