// Safari/iOS exposes audio-session routing as an experimental, optional API.
// Keep capability checks separate from the transport; this also handles iPad desktop UA.
type SessionType='playback'|'play-and-record';
type SessionNavigator={audioSession?:{type:string;state?:string};userAgent?:string;platform?:string;maxTouchPoints?:number};
export function appleMobile(n:SessionNavigator=navigator as SessionNavigator){
 return /iPhone|iPad|iPod/i.test(n.userAgent||'')||(n.platform==='MacIntel'&&(n.maxTouchPoints||0)>1);
}
export function selectAudioSession(type:SessionType,n:SessionNavigator=navigator as SessionNavigator){
 try{if(n.audioSession&&n.audioSession.type!==type)n.audioSession.type=type;return n.audioSession?.type||'browser default'}catch{return 'browser default'}
}
export function audioSessionInfo(n:SessionNavigator=navigator as SessionNavigator){
 try{return n.audioSession?{type:n.audioSession.type,state:n.audioSession.state||'unknown'}:{type:'browser default',state:'unknown'}}catch{return {type:'browser default',state:'unknown'}}
}
export function deadline<T>(task:Promise<T>,ms:number,message:string):Promise<T>{
 return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error(message)),ms);task.then(v=>{clearTimeout(timeout);resolve(v)},err=>{clearTimeout(timeout);reject(err)})})
}
