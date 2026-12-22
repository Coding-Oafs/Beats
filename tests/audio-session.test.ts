import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appleMobile,selectAudioSession,audioSessionInfo,deadline} from '../src/audio-session.ts';
test('requests playback session for music and restores it after recording',()=>{
 const n={audioSession:{type:'auto',state:'inactive'}};
 assert.equal(selectAudioSession('playback',n),'playback');
 assert.equal(selectAudioSession('play-and-record',n),'play-and-record');
 assert.equal(selectAudioSession('playback',n),'playback');
 assert.deepEqual(audioSessionInfo(n),{type:'playback',state:'inactive'});
});
test('feature detection is safe when Audio Session API is missing or setter throws',()=>{
 assert.equal(selectAudioSession('playback',{}),'browser default');
 const n={audioSession:{get type(){return 'auto'},set type(_v){throw Error('Unsupported')}}};
 assert.equal(selectAudioSession('playback',n),'browser default');
 assert.equal(audioSessionInfo({}).type,'browser default');
});
test('detects iPad desktop-mode user agents without affecting Mac desktops',()=>{
 assert.equal(appleMobile({userAgent:'iPhone'}),true);
 assert.equal(appleMobile({platform:'MacIntel',maxTouchPoints:5}),true);
 assert.equal(appleMobile({platform:'MacIntel',maxTouchPoints:0}),false);
});
test('audio deadlines reject stalled tasks while allowing success and ordinary errors',async()=>{
 assert.equal(await deadline(Promise.resolve('ready'),20,'stalled'),'ready');
 await assert.rejects(deadline(new Promise(()=>{}),10,'stalled'),/stalled/);
 await assert.rejects(deadline(Promise.reject(new Error('denied')),20,'stalled'),/denied/);
});
