import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stretchPCM,stretchSupported,transientChops,equalChops} from '../src/dsp.ts';
const rate=16000;
const sine=(hz:number,seconds:number)=>Float32Array.from({length:Math.round(rate*seconds)},(_,i)=>.5*Math.sin(2*Math.PI*hz*i/rate));
function frequency(x:Float32Array,start:number,end:number){let n=0;for(let i=start+1;i<end;i++)if(x[i-1]<=0&&x[i]>0)n++;return n*rate/(end-start)}
test('WSOLA renders exact duration and preserves 220 Hz across stretch and compression',()=>{
 for(const seconds of [.6,1.5,2.5]){const input=sine(220,1),target=Math.round(rate*seconds),[x,y]=stretchPCM([input,input.map(v=>v*.5)],rate,target);
  assert.equal(x.length,target);assert.equal(y.length,target);
  assert.ok(Math.abs(frequency(x,Math.round(rate*.1),target-Math.round(rate*.1))-220)<5);
  for(let i=0;i<x.length;i+=37)assert.ok(Math.abs(y[i]-x[i]*.5)<1e-5);
  assert.ok(x.every(Number.isFinite));
 }
});
test('pitch shift remains independent of fitted duration',()=>{
 const [x]=stretchPCM([sine(220,1)],rate,rate,12);
 assert.equal(x.length,rate);assert.ok(Math.abs(frequency(x,1600,14400)-440)<6);
 assert.ok(!stretchSupported(.01,1));assert.ok(!stretchSupported(1,5));
 assert.throws(()=>stretchPCM([sine(220,1)],rate,rate*5));
});
test('transient chopping detects unevenly spaced attacks and avoids invented cuts',()=>{
 const x=new Float32Array(rate*2),positions=[.33,.91,1.57];
 for(const t of positions)for(let i=0;i<rate*.08;i++)x[Math.round(t*rate)+i]=Math.sin(i*.75)*Math.exp(-i/300)*.9;
 const p=transientChops([x],rate,0,x.length,8,.6);
 assert.deepEqual(p.boundaries.slice(1,-1).map(n=>Math.round(n/rate*100)),positions.map(t=>Math.round(t*100)));
 assert.equal(p.detected,3);assert.equal(transientChops([new Float32Array(rate)],rate,0,rate,8).boundaries.length,2);
 const e=equalChops(17,1001,4);assert.deepEqual(e.boundaries,[17,263,509,755,1001]);
});
