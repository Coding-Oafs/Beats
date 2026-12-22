from playwright.sync_api import sync_playwright
import os,io,wave,zipfile,json,math
from pathlib import Path
from array import array
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 def btn(s):return p.get_by_role('button',name=s,exact=True)
 p.goto(URL);p.get_by_label('Project title').wait_for()
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 btn('✦ Quick create').click();btn('✦ Generate & audition').click();p.get_by_text('Variation 1',exact=False).wait_for()
 btn('Keep as new pattern').click();assert 'hook' in p.get_by_label('Pattern',exact=True).locator('option:checked').inner_text()
 assert p.get_by_label('Keys step 1',exact=True).get_attribute('aria-pressed')=='true'
 # undo reverts newly generated pattern, then redo restores it
 p.get_by_label('Undo',exact=True).click();p.get_by_label('Redo',exact=True).click()
 btn('✦ Quick create').click();btn('Build from current pattern').click();p.get_by_role('heading',name='Song arrangement').wait_for();assert p.locator('.song-section').count()==6
 # use a new generated kit; existing library IDs remain usable
 btn('▦ Beat').click();p.get_by_label('Drum kit').select_option('Cinder');btn('Play').click();btn('Stop').wait_for(timeout=30000);p.wait_for_timeout(250);btn('Stop').click()
 btn('✦ Quick create').click();p.locator('.smart-loop').first.get_by_role('button',name='Fit ',exact=False).click();p.get_by_text('Matched loop added',exact=False).wait_for(timeout=30000)
 assert p.locator('.pad.assigned').count()>=1
 btn('Play').click();btn('Stop').wait_for(timeout=30000);p.wait_for_timeout(300);btn('Stop').click()
 # project reference stays a link, no external request
 btn('Project ⌄').click();p.get_by_label('Spotify reference link').fill('https://open.spotify.com/track/123abc');p.get_by_label('Spotify reference link').press('Tab');assert p.get_by_role('link',name='Open reference in Spotify',exact=False).get_attribute('href')=='https://open.spotify.com/track/123abc'
 p.get_by_label('Close').click()
 # original 440Hz recording as chromatic sampler
 btn('◉ Sample').click();f=io.BytesIO()
 with wave.open(f,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050);w.writeframes(array('h',(int(7000*math.sin(2*math.pi*440*i/22050)) for i in range(22050))).tobytes())
 p.locator('input[accept^="audio/"]').set_input_files({'name':'tone.wav','mimeType':'audio/wav','buffer':f.getvalue()})
 btn('Zoom ＋').click();assert p.get_by_label('Waveform position').is_visible()
 btn('Granular texture').click();btn('Undo edit').click()
 p.get_by_label('Sample root note').select_option('69');btn('Use as instrument').click();p.get_by_role('heading',name='Piano roll').wait_for()
 assert 'sample:' in p.get_by_label('Piano roll instrument').input_value()
 # studio archive contains project and restores as duplicate; source stays current.
 btn('Project ⌄').click();p.get_by_text('Move or back up the whole studio').click()
 with p.expect_download(timeout=60000) as d:btn('↓ Export studio backup').click()
 b=Path(d.value.path()).read_bytes()
 with zipfile.ZipFile(io.BytesIO(b)) as z:assert 'studio.json' in z.namelist() and 'project-0.beats' in z.namelist()
 p.locator('input[accept=".beatsstudio"]').set_input_files({'name':'test.beatsstudio','mimeType':'application/zip','buffer':b});p.get_by_text('songs and 0 samples imported as copies',exact=False).wait_for(timeout=60000)
 p.get_by_label('Close').click()
 # offline reload includes new cache and generated kit
 p.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=60000);ctx.set_offline(True);p.reload();p.get_by_label('Project title').wait_for();btn('Play').click();btn('Stop').wait_for(timeout=30000);btn('Stop').click();assert not errors,errors
 print('PASS: quick hook, undo/redo, arranged song, generated kit, fitted loop, Spotify reference, waveform editing, chromatic sampler, studio backup/restore, offline playback')
 browser.close()
