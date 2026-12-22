"""Tests browser routing requests, not physical iPhone hardware or the Silent switch."""
from playwright.sync_api import sync_playwright
import os
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,permissions=['microphone'],user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1')
 ctx.add_init_script("""
 window.sessionEvents=[];let type='ambient';
 Object.defineProperty(navigator,'audioSession',{configurable:true,value:{
 get type(){return type},set type(next){type=next;sessionEvents.push(next)},state:'active'}});
 const Context=AudioContext;
 window.AudioContext=new Proxy(Context,{construct(target,args){sessionEvents.push('context:'+navigator.audioSession.type);return Reflect.construct(target,args)}});
 """)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(URL);p.get_by_label('Project title').wait_for()
 p.get_by_label('Project title').fill('Saved silent-mode test')
 p.get_by_label('Kick step 2',exact=True).click()
 assert p.evaluate("navigator.audioSession.type")=='ambient'
 p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=30000)
 assert p.evaluate("sessionEvents.slice(0,2)")==['playback','context:playback']
 p.wait_for_timeout(750);p.get_by_label('Stop',exact=True).click()
 # Recording uses its own session; restoration occurs even on cancel.
 p.get_by_role('button',name='◉ Sample',exact=True).click();p.get_by_role('button',name='● Record mic',exact=True).click();p.get_by_role('button',name='■ Finish recording',exact=True).wait_for(timeout=15000)
 assert p.evaluate("navigator.audioSession.type")=='play-and-record'
 p.get_by_role('button',name='Cancel take',exact=True).click();p.get_by_role('button',name='● Record mic',exact=True).wait_for()
 assert p.evaluate("navigator.audioSession.type")=='playback'
 p.get_by_role('button',name='Close',exact=True).click()
 p.get_by_role('button',name='Project ⌄',exact=True).click()
 p.get_by_role('button',name='▶ Test sound',exact=True).click();p.get_by_text('Audio test tone playing',exact=True).wait_for()
 p.get_by_role('button',name='Restart audio',exact=True).click();p.get_by_text('Audio test tone playing',exact=True).wait_for()
 p.wait_for_timeout(400)
 assert p.evaluate("sessionEvents.filter(x=>x==='context:playback').length")>=2
 p.get_by_role('button',name='Close',exact=True).click()
 assert p.get_by_label('Project title').input_value()=='Saved silent-mode test'
 assert p.get_by_label('Kick step 2',exact=True).get_attribute('aria-pressed')=='true'
 p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=30000);p.get_by_label('Stop',exact=True).click()
 assert not errors,errors
 ctx.close()
 # Desktop browser without the experimental API; a hanging recording module must not block playback.
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 ctx.add_init_script("""
 Object.defineProperty(navigator,'audioSession',{configurable:true,value:undefined});
 AudioWorklet.prototype.addModule=function(){return new Promise(()=>{})};
 """)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL);p.get_by_label('Project title').wait_for()
 p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=20000);p.wait_for_timeout(600);p.get_by_label('Stop',exact=True).click()
 assert not errors,errors
 browser.close()
 print('PASS: mocked iOS playback routing before context creation, microphone session restoration, safe audio restart, missing API and stalled worklet playback (not physical iPhone Silent Mode)')
