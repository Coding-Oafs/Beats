import {defaultFX,type Track} from './model';
type Channel={input:GainNode;dry:GainNode;drive:GainNode;delay:GainNode;reverb:GainNode};
function impulse(ctx:BaseAudioContext){
 const n=Math.round(ctx.sampleRate*1.65),buf=ctx.createBuffer(2,n,ctx.sampleRate);
 let seed=47621;
 for(let c=0;c<2;c++){const x=buf.getChannelData(c);for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;x[i]=((seed/4294967296)*2-1)*(1-i/n)**2.8}}
 return buf;
}
export class EffectsRack{
 private channels=new Map<string,Channel>();private nodes:AudioNode[]=[];
 private echo:DelayNode;private room:ConvolverNode;private feedback:GainNode;
 constructor(private ctx:BaseAudioContext,private bus:AudioNode){
  this.echo=ctx.createDelay(2);this.feedback=ctx.createGain();this.feedback.gain.value=.28;const wet=ctx.createGain();wet.gain.value=.5;
  this.echo.connect(this.feedback).connect(this.echo);this.echo.connect(wet).connect(bus);
  this.room=ctx.createConvolver();this.room.buffer=impulse(ctx);const ambience=ctx.createGain();ambience.gain.value=.65;this.room.connect(ambience).connect(bus);
  this.nodes.push(this.echo,this.feedback,wet,this.room,ambience);
 }
 input(track:Track,bpm:number,time:number){
  const fx=track.fx||defaultFX;let channel=this.channels.get(track.id);
  if(!channel){
   const input=this.ctx.createGain(),dry=this.ctx.createGain(),drive=this.ctx.createGain(),delay=this.ctx.createGain(),reverb=this.ctx.createGain(),shaper=this.ctx.createWaveShaper(),out=this.ctx.createGain();
   const curve=new Float32Array(2048);for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(3.5*(i/(curve.length-1)*2-1))/Math.tanh(3.5);
   shaper.curve=curve;shaper.oversample='2x';
   input.connect(dry).connect(out);input.connect(shaper).connect(drive).connect(out);out.connect(this.bus);out.connect(delay).connect(this.echo);out.connect(reverb).connect(this.room);
   channel={input,dry,drive,delay,reverb};this.channels.set(track.id,channel);this.nodes.push(input,dry,drive,delay,reverb,shaper,out);
  }
  channel.dry.gain.setValueAtTime(1-fx.drive*.55,time);channel.drive.gain.setValueAtTime(fx.drive*.55,time);
  channel.delay.gain.setValueAtTime(fx.delay*.72,time);channel.reverb.gain.setValueAtTime(fx.reverb*.7,time);
  this.echo.delayTime.setValueAtTime(45/bpm,time);return channel.input;
 }
 disconnect(){for(const n of this.nodes)try{n.disconnect()}catch{}this.nodes=[];this.channels.clear()}
}
