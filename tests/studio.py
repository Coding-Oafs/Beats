from playwright.sync_api import sync_playwright
from pathlib import Path
from io import BytesIO
from array import array
import os, wave, json, zipfile, math
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True)
 page=ctx.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(URL);title=page.get_by_label('Project title');title.wait_for();title.fill('Original groove')
 page.get_by_label('Kick step 2',exact=True).click()
 # Import a generated test tone; verify source position and sample assignment.
 wavefile=BytesIO()
 with wave.open(wavefile,'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(44100);w.writeframes(array('h',(int(5000*math.sin(2*math.pi*220*i/44100)) for i in range(88200))).tobytes())
 page.get_by_role('button',name='◉ Sample',exact=True).click()
 page.locator('input[accept^="audio/"]').set_input_files({'name':'test-tone.wav','mimeType':'audio/wav','buffer':wavefile.getvalue()})
 page.get_by_label('Source position').wait_for(timeout=15000)
 page.get_by_label('Source position').fill('1');assert float(page.get_by_label('Source position').input_value())==1
 page.get_by_text('Chop & assign 4 pads').click()
 page.get_by_text('4 of 16 assigned').wait_for()
 # Create immediately to test debounce and isolate current PCM.
 page.get_by_role('button',name='Project ⌄',exact=True).click()
 page.get_by_label('New project title').fill('Second song')
 page.get_by_role('button',name='＋ New song',exact=True).click()
 page.get_by_text('New project created').wait_for()
 assert title.input_value()=='Second song'
 assert page.get_by_label('Kick step 2',exact=True).get_attribute('aria-pressed')=='false'
 page.get_by_role('button',name='♪ Compose',exact=True).click()
 page.get_by_label('Musical key').select_option('0')
 page.get_by_label('Musical scale').select_option('major')
 page.get_by_label('Phrase rhythm').select_option('busy')
 page.get_by_role('button',name='✦ Generate phrase',exact=True).click()
 page.get_by_role('button',name='Close',exact=True).click()
 assert page.get_by_label('Keys step 1',exact=True).inner_text()=='C3'
 assert page.get_by_label('Bass step 1',exact=True).inner_text()=='C1'
 page.get_by_role('button',name='Keys',exact=True).click()
 page.get_by_label('Note step 1',exact=True).select_option('60')
 page.get_by_role('button',name='Close',exact=True).click()
 assert page.get_by_label('Keys step 1',exact=True).inner_text()=='C4'
 page.get_by_role('button',name='Closed hat',exact=True).click()
 page.get_by_label('Rhythm fill').select_option('offbeat')
 page.get_by_label('Rhythm scope').select_option('pattern')
 page.get_by_role('button',name='Apply',exact=True).click()
 page.get_by_label('Mix profile').select_option('warm')
 page.get_by_role('button',name='Apply mix',exact=True).click()
 assert page.get_by_label('Track filter').input_value()=='6500'
 with page.expect_download() as d:page.get_by_role('button',name='↓ Track WAV',exact=True).click()
 with wave.open(str(d.value.path())) as w:
  assert w.getnchannels()==2
  audio=array('h',w.readframes(w.getnframes()));assert max(abs(x) for x in audio)>100
 page.get_by_role('button',name='Close',exact=True).click()
 assert page.get_by_label('Closed hat step 3',exact=True).get_attribute('aria-pressed')=='true'
 assert page.get_by_label('Closed hat step 1',exact=True).get_attribute('aria-pressed')=='false'
 page.get_by_label('Tap BPM').click();page.wait_for_timeout(500);page.get_by_label('Tap BPM').click()
 assert 60<=int(page.get_by_label('Tempo').input_value())<=180
 # Distinct copy + saved projects survive reload and offline.
 page.get_by_role('button',name='Project ⌄',exact=True).click()
 page.get_by_label('New project title').fill('Third copy')
 page.get_by_text('Duplicate current project').click()
 page.get_by_text('Independent project copied').wait_for()
 assert title.input_value()=='Third copy'
 assert page.get_by_label('Keys step 1',exact=True).inner_text()=='C4'
 page.get_by_role('button',name='Project ⌄',exact=True).click()
 page.get_by_label('Open project Original groove',exact=True).click()
 page.get_by_text('Project opened').wait_for()
 assert title.input_value()=='Original groove'
 assert page.get_by_label('Kick step 2',exact=True).get_attribute('aria-pressed')=='true'
 page.get_by_role('button',name='▧ Pads',exact=True).click()
 page.get_by_text('4 of 16 assigned').wait_for()
 page.get_by_role('button',name='Project ⌄',exact=True).click()
 with page.expect_download() as d: page.get_by_text('Back up project (.beats)').click()
 with zipfile.ZipFile(d.value.path()) as z:
  project=json.loads(z.read('project.json'))['project'];assert len(project['clips'])==1;assert len([n for n in z.namelist() if n.startswith('clips/')])==1
 page.get_by_label('Open project Second song',exact=True).click()
 page.get_by_text('Project opened').wait_for()
 page.get_by_role('button',name='▧ Pads',exact=True).click();page.get_by_text('0 of 16 assigned').wait_for()
 page.get_by_role('button',name='▦ Beat',exact=True).click()
 page.wait_for_timeout(500);page.reload();title.wait_for()
 assert title.input_value()=='Second song';assert page.get_by_label('Keys step 1',exact=True).inner_text()=='C4'
 page.get_by_role('button',name='Project ⌄',exact=True).click();page.get_by_label('Open project Third copy',exact=True).wait_for()
 page.get_by_label('Delete project Third copy',exact=True).click();page.get_by_text('Project deleted').wait_for()
 assert page.get_by_label('Open project Third copy',exact=True).count()==0
 page.get_by_role('button',name='Close',exact=True).click()
 assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
 assert not errors,errors
 print('PASS: local project isolation and clips, creation/copy/delete/reload, key-aware generation, note editing, drum fills, mix profiles, track WAV, tap tempo, and imported source seeking')
 browser.close()
