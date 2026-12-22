import {defaultFX,type Track} from './model';
export const hasEffects=(track:Track)=>!!(track.fx?.reverb||track.fx?.delay||track.fx?.drive||track.fx?.chorus||track.fx?.tremolo||track.fx?.crush||track.fx?.phaser);
type Mod={chorus:GainNode;crush:GainNode;phaser:GainNode;tremolo:GainNode;tremoloDepth:GainNode};
type Channel={input:GainNode;dry:GainNode;drive:GainNode;delay:GainNode;reverb:GainNode;out:GainNode;mod?:Mod};
function impulse(ctx:BaseAudioContext){
 const n=Math.round(ctx.sampleRate*1.65),buf=ctx.createBuffer(2,n,ctx.sampleRate);
 let seed=47621;
 for(let c=0;c<2;c++){const x=buf.getChannelData(c);for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;x[i]=((seed/4294967296)*2-1)*(1-i/n)**2.8}}
 return buf;
}
export class EffectsRack{
 private channels=new Map<string,Channel>();private nodes:AudioNode[]=[];private oscillators:OscillatorNode[]=[];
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
   channel={input,dry,drive,delay,reverb,out};this.channels.set(track.id,channel);this.nodes.push(input,dry,drive,delay,reverb,shaper,out);
  }
  channel.dry.gain.setValueAtTime(1-fx.drive*.55,time);channel.drive.gain.setValueAtTime(fx.drive*.55,time);
  channel.delay.gain.setValueAtTime(fx.delay*.72,time);channel.reverb.gain.setValueAtTime(fx.reverb*.7,time);
  this.echo.delayTime.setValueAtTime(45/bpm,time);
  if((fx.chorus||fx.tremolo||fx.crush||fx.phaser)&&!channel.mod){
   const out=channel.out,chorus=this.ctx.createGain(),crush=this.ctx.createGain(),phaser=this.ctx.createGain(),tremolo=this.ctx.createGain(),tremoloDepth=this.ctx.createGain();
   const delay=this.ctx.createDelay(.1),lfo=this.ctx.createOscillator(),depth=this.ctx.createGain();delay.delayTime.value=.014;lfo.frequency.value=.8;depth.gain.value=.004;lfo.connect(depth).connect(delay.delayTime);out.connect(delay).connect(chorus).connect(this.bus);lfo.start();
   const quant=this.ctx.createWaveShaper(),curve=new Float32Array(2048);for(let i=0;i<curve.length;i++)curve[i]=Math.round((i/(curve.length-1)*2-1)*12)/12;quant.curve=curve;out.connect(quant).connect(crush).connect(this.bus);
   const ap=this.ctx.createBiquadFilter(),ap2=this.ctx.createBiquadFilter(),phaseLfo=this.ctx.createOscillator(),phaseDepth=this.ctx.createGain();ap.type=ap2.type='allpass';ap.frequency.value=850;ap2.frequency.value=1250;phaseLfo.frequency.value=.45;phaseDepth.gain.value=600;phaseLfo.connect(phaseDepth);phaseDepth.connect(ap.frequency);phaseDepth.connect(ap2.frequency);out.connect(ap).connect(ap2).connect(phaser).connect(this.bus);phaseLfo.start();
   const trem=this.ctx.createOscillator();trem.frequency.value=5;out.disconnect(this.bus);out.connect(tremolo).connect(this.bus);trem.connect(tremoloDepth).connect(tremolo.gain);trem.start();
   channel.mod={chorus,crush,phaser,tremolo,tremoloDepth};this.nodes.push(chorus,crush,phaser,tremolo,tremoloDepth,delay,lfo,depth,quant,ap,ap2,phaseLfo,phaseDepth,trem);this.oscillators.push(lfo,phaseLfo,trem);
  }
  const mod=channel.mod;if(mod){mod.chorus.gain.setValueAtTime((fx.chorus||0)*.36,time);mod.crush.gain.setValueAtTime((fx.crush||0)*.38,time);mod.phaser.gain.setValueAtTime((fx.phaser||0)*.42,time);const amount=(fx.tremolo||0)*.46;mod.tremolo.gain.setValueAtTime(1-amount,time);mod.tremoloDepth.gain.setValueAtTime(amount,time)}
  return channel.input;
 }
 disconnect(){for(const osc of this.oscillators)try{osc.stop()}catch{}this.oscillators=[];for(const n of this.nodes)try{n.disconnect()}catch{}this.nodes=[];this.channels.clear()}
}
