// Local sample processing: deterministic, channel-coherent WSOLA-style overlap/add.
export type SlicePlan={boundaries:number[];detected:number};
export function equalChops(start:number,end:number,count:number):SlicePlan{
 const n=Math.max(1,Math.min(count,Math.floor((end-start)/32)));
 return {boundaries:Array.from({length:n+1},(_,i)=>start+Math.floor((end-start)*i/n)),detected:0};
}
export function transientChops(channels:Float32Array[],rate:number,start:number,end:number,maxChops:number,sensitivity=.55):SlicePlan{
 const hop=Math.max(32,Math.round(rate*.005)),spacing=Math.max(32,Math.round(rate*.045)),scores:number[]=[],energies:number[]=[];
 let previous=0,previousHigh=0;
 for(let a=start;a<end;a+=hop){
  let energy=0,high=0,n=0;
  for(const x of channels)for(let j=a;j<Math.min(end,a+hop);j++){
   energy+=x[j]*x[j];const d=x[j]-(x[j-1]||0);high+=d*d;n++;
  }
  const e=Math.sqrt(energy/Math.max(1,n)),h=Math.sqrt(high/Math.max(1,n));
  scores.push(Math.max(0,e-previous)+.6*Math.max(0,h-previousHigh));energies.push(e);
  previous=e;previousHigh=h;
 }
 const max=Math.max(0,...scores),level=Math.max(0,...energies),threshold=Math.max(.0006,max*(.48-.39*sensitivity),level*.035);
 const candidates=scores.map((score,i)=>({score,i,pos:start+i*hop})).filter(({score,i,pos})=>i>0&&pos-start>=spacing&&end-pos>=spacing&&score>=threshold&&score>=scores[i-1]&&score>=(scores[i+1]||0)).sort((a,b)=>b.score-a.score);
 const cuts:number[]=[start,end];
 for(const a of candidates){
  if(cuts.length>=maxChops+1)break;
  if(cuts.every(c=>Math.abs(c-a.pos)>=spacing))cuts.push(a.pos);
 }
 cuts.sort((a,b)=>a-b);
 return {boundaries:cuts,detected:cuts.length-2};
}
export const stretchLimits={min:.25,max:4,minSeconds:.04,maxSeconds:16};
export function stretchSupported(sourceSeconds:number,targetSeconds:number,semitones=0){
 const pitched=sourceSeconds/2**(semitones/12),ratio=targetSeconds/pitched;
 return Number.isFinite(ratio)&&pitched>=stretchLimits.minSeconds&&targetSeconds>=stretchLimits.minSeconds&&targetSeconds<=stretchLimits.maxSeconds&&ratio>=stretchLimits.min&&ratio<=stretchLimits.max;
}
function resample(x:Float32Array,n:number){
 if(n===x.length)return x;
 const out=new Float32Array(n),ratio=x.length/n;
 for(let i=0;i<n;i++){const pos=i*ratio,j=Math.floor(pos),f=pos-j;out[i]=x[j]*(1-f)+(x[Math.min(x.length-1,j+1)]||0)*f}
 return out;
}
export function stretchPCM(input:Float32Array[],rate:number,targetFrames:number,semitones=0):Float32Array[]{
 if(!input.length||!input[0].length||!Number.isInteger(targetFrames)||!stretchSupported(input[0].length/rate,targetFrames/rate,semitones))throw Error('Pitch lock supports 0.25–4× time ratios, 40 ms minimum and 16 s maximum output. Trim the sample or use Vinyl fit.');
 const pitchedLength=Math.max(1,Math.round(input[0].length/2**(semitones/12)));
 const source=input.map(x=>resample(x,pitchedLength));
 if(targetFrames===pitchedLength)return source.map(x=>x.slice());
 const window=Math.min(Math.round(rate*.04),pitchedLength,targetFrames);
 const hop=Math.max(1,Math.floor(window/2)),search=Math.round(rate*.012),stride=Math.max(1,Math.round(rate/11025));
 const out=source.map(x=>new Float32Array(targetFrames));
 for(let c=0;c<out.length;c++)out[c].set(source[c].subarray(0,window));
 const lastSource=pitchedLength-window,lastTarget=Math.max(1,targetFrames-window);
 let write=hop;
 while(write<targetFrames){
  const overlap=Math.min(window-hop,targetFrames-write),expected=Math.min(lastSource,Math.round(write*lastSource/lastTarget));
  const lo=Math.max(0,expected-search),hi=Math.min(lastSource,expected+search);
  let best=expected,bestScore=-Infinity;
  const score=(pos:number)=>{
   let xy=0,xx=0,yy=0;
   for(let i=0;i<overlap;i+=stride){const x=out[0][write+i],y=source[0][pos+i];xy+=x*y;xx+=x*x;yy+=y*y}
   return xy/Math.sqrt(xx*yy+1e-12)-.012*Math.abs(pos-expected)/Math.max(1,search);
  };
  for(let pos=lo;pos<=hi;pos+=stride){const v=score(pos);if(v>bestScore){bestScore=v;best=pos}}
  const coarse=best;for(let pos=Math.max(lo,coarse-stride);pos<=Math.min(hi,coarse+stride);pos++){const v=score(pos);if(v>bestScore){bestScore=v;best=pos}}
  const count=Math.min(window,targetFrames-write);
  for(let c=0;c<out.length;c++)for(let i=0;i<count;i++){
   const fade=i<overlap?i/Math.max(1,overlap-1):1;
   out[c][write+i]=out[c][write+i]*(1-fade)+source[c][best+i]*fade;
  }
  write+=hop;
 }
 return out;
}
