import {isPitchedTrack,isMelodyLayer} from './part-patterns.ts';
import type {Project,Pattern,Hit} from './model.ts';
import {arrangement} from './model.ts';
import {compileTimeline} from './studio.ts';
const ppq=96;
function vlq(n:number){const a=[n&127];while((n>>=7)>0)a.unshift((n&127)|128);return a}
function header(name:string,n:number){return [...Array.from(name,c=>c.charCodeAt(0)),(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]}
export function exportMIDI(p:Project,pat:Pattern,mode:'pattern'|'song'|'timeline'='pattern'){
 const a=mode==='song'?arrangement(p):mode==='timeline'?compileTimeline(p):{steps:pat.bars*16,events:pat.hits.map(h=>({hit:h,step:h.step,until:pat.bars*16}))};
 const tempo=Math.round(60000000/p.bpm),events:{tick:number;bytes:number[];order:number}[]=[{tick:0,bytes:[255,81,3,tempo>>16,(tempo>>8)&255,tempo&255],order:0}];
 for(const ev of a.events){const h=ev.hit;if(h.midi===undefined||!isPitchedTrack(h.trackId))continue;const layer=isMelodyLayer(h.trackId)?Number(h.trackId.slice(7)):0,ch=h.trackId==='bass'?1:h.trackId==='chords'?2:layer?layer+2+(layer>=7?1:0):0,tick=Math.max(0,Math.round((ev.step+(h.timing||0))*ppq/4)),end=Math.min(ev.until,ev.step+(h.lengthSteps||2))*ppq/4;events.push({tick,bytes:[144|ch,h.midi,Math.round(h.velocity*126)+1],order:2},{tick:Math.max(tick+1,end),bytes:[128|ch,h.midi,0],order:1})}
 events.sort((a,b)=>a.tick-b.tick||a.order-b.order);let prev=0;const out:number[]=[];for(const e of events){out.push(...vlq(e.tick-prev),...e.bytes);prev=e.tick}
 out.push(...vlq(Math.max(0,a.steps*ppq/4-prev)),255,47,0);
 return new Uint8Array([...header('MThd',6),0,0,0,1,0,ppq,...header('MTrk',out.length),...out]);
}
export function importMIDI(bytes:Uint8Array):{hits:Hit[];bars:1|2|4;bpm?:number;truncated:boolean}{
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),str=(i:number)=>String.fromCharCode(...bytes.subarray(i,i+4));if(bytes.length<14||str(0)!=='MThd')throw Error('Not a Standard MIDI file');const size=v.getUint32(4),tracks=v.getUint16(10),division=v.getUint16(12);if(!division||division&0x8000||tracks>32||tracks<1||v.getUint16(8)>1||size<6)throw Error('Only SMF type 0/1 with musical ticks is supported');
 let pos=8+size,bpm:number|undefined,max=0;const hits:Hit[]=[];let truncated=false;
 for(let tr=0;tr<tracks;tr++){if(pos+8>bytes.length||str(pos)!=='MTrk')throw Error('Invalid MIDI track');const end=pos+8+v.getUint32(pos+4);pos+=8;if(end>bytes.length)throw Error('Truncated MIDI');let tick=0,running=0;const notes=new Map<string,{tick:number;velocity:number}[]>();const read=()=>{if(pos>=end)throw Error('Truncated MIDI event');return bytes[pos++]};const varlen=()=>{let n=0;for(let i=0;i<4;i++){const a=read();n=n*128+(a&127);if(a<128)return n}throw Error('Invalid MIDI delta')};
  while(pos<end){tick+=varlen();let status=read();if(status<128){pos--;status=running;if(!status)throw Error('Invalid running status')}else if(status<240)running=status;
   if(status===255){const kind=read(),len=varlen();if(pos+len>end)throw Error('Invalid MIDI meta event');if(kind===81&&len===3&&bpm===undefined){const t=(bytes[pos]<<16)|(bytes[pos+1]<<8)|bytes[pos+2];if(t)bpm=Math.max(60,Math.min(180,Math.round(60000000/t)))}pos+=len;continue}
   if(status===240||status===247){const n=varlen();pos+=n;if(pos>end)throw Error('Invalid MIDI sysex');continue}
   if(status>=240)throw Error('Unsupported MIDI event');const kind=status&240,ch=status&15,a=read(),b=kind===192||kind===208?0:read();if(a>127||b>127)throw Error('Invalid MIDI data');if(ch===9)continue;const k=ch+':'+a;
   if(kind===144&&b>0){const list=notes.get(k)||[];list.push({tick,velocity:b/127});notes.set(k,list)}else if(kind===128||kind===144){const n=notes.get(k)?.shift();if(!n)continue;const step=Math.round(n.tick*4/division),len=Math.max(1,Math.round((tick-n.tick)*4/division));if(step>=64){truncated=true;continue}if(step+len>64)truncated=true;hits.push({trackId:ch===1?'bass':ch===2?'chords':ch>=3&&ch<=8?'melody-'+(ch-2):ch>=10&&ch<=11?'melody-'+(ch-3):'tone',step,midi:a,velocity:n.velocity,lengthSteps:Math.min(64-step,len)});max=Math.max(max,step+Math.min(64-step,len));if(hits.length>2048)throw Error('Too many MIDI notes')}
  }pos=end;
 }
 if(!hits.length)throw Error('No pitched notes found in this MIDI');return {hits,bars:max<=16?1:max<=32?2:4,bpm,truncated};
}
