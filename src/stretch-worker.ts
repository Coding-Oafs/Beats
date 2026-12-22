import {stretchPCM} from './dsp';
type Request={id:number;data:Float32Array[];rate:number;frames:number;semitones:number};
const worker=self as unknown as {onmessage:(e:MessageEvent<Request>)=>void;postMessage:(message:unknown,transfer?:Transferable[])=>void};
worker.onmessage=({data})=>{
 try{const result=stretchPCM(data.data,data.rate,data.frames,data.semitones);worker.postMessage({id:data.id,result},result.map(x=>x.buffer))}
 catch(err){worker.postMessage({id:data.id,error:err instanceof Error?err.message:String(err)})}
};
