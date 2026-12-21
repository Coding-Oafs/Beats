from playwright.sync_api import sync_playwright
from pathlib import Path
import wave,os
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page()
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/'))
 page.get_by_label('Project title').wait_for()
 page.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=30000)
 page.screenshot(path='/tmp/beats-mobile.png')
 cell=page.get_by_label('Kick step 2',exact=True)
 assert cell.get_attribute('aria-pressed')=='false'
 cell.click(); assert cell.get_attribute('aria-pressed')=='true'
 page.get_by_label('Play',exact=True).click()
 page.get_by_label('Stop',exact=True).wait_for()
 page.wait_for_timeout(1400)
 page.get_by_role('button',name='◉ Sample',exact=True).click()
 page.get_by_text('Last 8s of mix').click()
 page.get_by_text('Chop & assign 4 pads').wait_for()
 page.get_by_text('Chop & assign 4 pads').click()
 page.get_by_text('4 of 16 assigned').wait_for()
 page.get_by_label('Pad 1 Mix chop 1').click()
 page.get_by_role('button',name='Reverse',exact=True).click()
 page.get_by_role('button',name='↻ Loop pad in pattern',exact=True).click()
 page.get_by_label('Stop',exact=True).click()
 page.get_by_role('button',name='Song',exact=False).first.click()
 with page.expect_download() as d:page.get_by_text('Export song · WAV').click()
 song=d.value.path()
 with wave.open(str(song)) as w:assert w.getnchannels()==2 and w.getframerate()==44100 and w.getnframes()==470400
 page.get_by_role('button',name='Project ⌄',exact=True).click()
 with page.expect_download() as d:page.get_by_text('Back up project (.beats)').click()
 path=d.value.path()
 page.locator('input[accept=".beats,.zip"]').set_input_files({'name':'test.beats','mimeType':'application/zip','buffer':Path(path).read_bytes()})
 page.get_by_text('Project restored').wait_for(timeout=10000)
 page.wait_for_timeout(700)
 ctx.set_offline(True)
 page.reload()
 page.get_by_label('Project title').wait_for()
 assert page.get_by_label('Kick step 2',exact=True).get_attribute('aria-pressed')=='true'
 page.get_by_label('Play',exact=True).click()
 page.get_by_label('Stop',exact=True).wait_for()
 page.get_by_label('Stop',exact=True).click()
 assert not errors,errors
 print('PASS: mobile layout, sequencer, mix recording, pads, reverse, song WAV, backup restore, offline reload and playback')
 browser.close()
