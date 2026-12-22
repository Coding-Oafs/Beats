import {transientChops} from './dsp.ts';
export function analyzeSample(data:Float32Array[],rate:number,start=0,end=data[0].length){
 const x=data[0],n=end-start;let peak=0,sum=0;
 for(let i=start;i<end;i++){peak=Math.max(peak,Math.abs(x[i]));sum+=x[i]*x[i]}
 // Onset intervals vote for tempi in a practical dance-music range. Sparse or irregular audio yields no confident reading.
 const cuts=transientChops(data,rate,start,end,Math.min(256,Math.floor(n/rate/.045)),.7).boundaries.slice(1,-1);
 const votes=new Map<number,number>();for(let i=1;i<cuts.length;i++){let bpm=60*rate/(cuts[i]-cuts[i-1]);while(bpm>180)bpm/=2;while(bpm<60)bpm*=2;const k=Math.round(bpm);for(let d=-2;d<=2;d++)votes.set(k+d,(votes.get(k+d)||0)+3-Math.abs(d))}
 const ranked=[...votes].sort((a,b)=>b[1]-a[1]);const bpm=cuts.length>=3&&ranked[0]?.[1]>=6?ranked[0][0]:null;
 // Pitch-class energy from short windows. This is a musical-key estimate, not transcription.
 const chroma=Array(12).fill(0);const hop=Math.max(1,Math.round(rate/6000));const sr=rate/hop,win=Math.min(4096,Math.floor(n/hop));
 for(let w=0;w<Math.min(8,Math.floor(n/(win*hop)));w++){const from=start+Math.floor(w*(n-win*hop)/Math.max(1,Math.min(8,Math.floor(n/(win*hop)))-1));for(let m=36;m<84;m++){const f=440*2**((m-69)/12);if(f>sr/2)continue;let re=0,im=0;for(let i=0;i<win;i++){const v=x[from+i*hop]*(.5-.5*Math.cos(2*Math.PI*i/Math.max(1,win-1))),phase=2*Math.PI*f*i/sr;re+=v*Math.cos(phase);im+=v*Math.sin(phase)}chroma[m%12]+=Math.sqrt(re*re+im*im)}}
 const max=Math.max(...chroma),rank=chroma.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v);const root=max>0&&rank[0].v>rank[1].v*1.12?rank[0].i:null;
 const profileMajor=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],profileMinor=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
 const score=(profile:number[],r:number)=>{const mean=chroma.reduce((a,b)=>a+b,0)/12,pm=profile.reduce((a,b)=>a+b,0)/12;let xy=0,xx=0,yy=0;for(let i=0;i<12;i++){const x=chroma[(i+r)%12]-mean,y=profile[i]-pm;xy+=x*y;xx+=x*x;yy+=y*y}return xy/Math.sqrt(xx*yy+1e-12)};
 const candidates=Array.from({length:12},(_,r)=>[{root:r,mode:'major' as const,score:score(profileMajor,r)},{root:r,mode:'minor' as const,score:score(profileMinor,r)}]).flat().sort((a,b)=>b.score-a.score);
 const key=rank.filter(a=>a.v>max*.25).length>=3&&candidates[0].score>.5&&candidates[0].score-candidates[1].score>.035?{root:candidates[0].root,mode:candidates[0].mode}:null;
 return {bpm,root,key,peak,rms:Math.sqrt(sum/Math.max(1,n)),onsets:cuts.length};
}
export type SampleEdit='normalize'|'fade'|'reverse'|'trim'|'center'|'side';
export function editSample(data:Float32Array[],rate:number,mode:SampleEdit):Float32Array[]{
 const n=data[0].length;if(mode==='center'||mode==='side'){if(data.length!==2)throw Error('Center/side extraction needs a stereo sample');const out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=(data[0][i]+(mode==='side'?-data[1][i]:data[1][i]))*.5;return [out]}
 let peak=0;for(const x of data)for(const v of x)peak=Math.max(peak,Math.abs(v));
 if(mode==='trim'){let a=0,b=n,threshold=Math.max(.001,peak*.015);while(a<b-1&&data.every(x=>Math.abs(x[a])<threshold))a++;while(b>a+32&&data.every(x=>Math.abs(x[b-1])<threshold))b--;a=Math.max(0,a-Math.round(rate*.01));b=Math.min(n,b+Math.round(rate*.01));if(b-a<32)throw Error('No useful sound found');return data.map(x=>x.slice(a,b))}
 return data.map(x=>{const y=x.slice();if(mode==='reverse')return y.reverse();const fade=Math.min(Math.floor(n/2),Math.round(rate*.035));for(let i=0;i<n;i++)y[i]*=mode==='normalize'?(peak>0?.9/peak:1):Math.min(1,i/Math.max(1,fade),(n-1-i)/Math.max(1,fade));return y});
}

// Overlap the tail into the beginning, removing only the overlapped frames.
// The new first/last frames correspond to adjacent positions in the crossfade.
export function crossfadeLoop(data:Float32Array[],rate:number,ms=25):Float32Array[]{
 const n=data[0].length,k=Math.min(Math.floor(n/4),Math.max(1,Math.round(rate*ms/1000)));
 if(n<32||k<2)throw Error('Select a longer sample for a loop crossfade');
 return data.map(x=>{const y=x.slice(k);for(let i=0;i<k;i++){const a=i/(k-1);y[y.length-k+i]=x[n-k+i]*(1-a)+x[i]*a}return y})
}
export function granularTexture(data:Float32Array[],rate:number,seed=12):Float32Array[]{
 const n=data[0].length,grain=Math.min(n,Math.round(rate*.12)),hop=Math.max(1,Math.round(grain/4));
 if(grain<32)throw Error('Select a longer sound for granular texture');
 let state=seed;const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const out=data.map(()=>new Float32Array(n)),weights=new Float32Array(n);
 for(let pos=-grain+hop;pos<n;pos+=hop){const src=Math.min(n-grain,Math.max(0,Math.floor(pos+(rnd()-.5)*rate*.7))),reverse=rnd()<.28;
  for(let i=0;i<grain;i++){const at=pos+i;if(at<0||at>=n)continue;const w=.5-.5*Math.cos(2*Math.PI*i/(grain-1));weights[at]+=w;for(let c=0;c<data.length;c++)out[c][at]+=w*data[c][src+(reverse?grain-1-i:i)]}}
 for(let i=0;i<n;i++)for(const ch of out)ch[i]/=Math.max(1,weights[i]);return out
}
