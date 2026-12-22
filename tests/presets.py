from playwright.sync_api import sync_playwright
from pathlib import Path
import os,wave,zipfile,io,json,re
from array import array
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 page.goto(URL);page.get_by_label('Project title').wait_for()
 assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
 page.screenshot(path='/tmp/beats-v2-mobile.png')
 page.get_by_role('button',name='✦ Presets',exact=True).click()
 page.get_by_label('Preset style').select_option('House')
 assert page.locator('article.recipe').count()==5
 page.get_by_label('Preset style').select_option('all')
 assert page.locator('article.recipe').count()==92
 page.get_by_role('checkbox',name='Match preset tempo (changes project BPM)').check()
 tide=page.locator('article.recipe').filter(has=page.get_by_role('heading',name='Tide',exact=True))
 tide.get_by_label('Preview preset Tide').click()
 tide.get_by_role('button',name='＋ Pattern',exact=True).click()
 assert page.get_by_label('Drum kit').input_value()=='Glass'
 assert page.get_by_label('Pattern bars').input_value()=='2'
 assert page.get_by_label('Tempo').input_value()=='120'
 page.get_by_label('Select pattern Pattern A',exact=True).click()
 assert page.get_by_label('Drum kit').input_value()=='Ember'
 page.get_by_label('Play',exact=True).click()
 page.get_by_label('Stop',exact=True).wait_for()
 page.get_by_label('Select pattern Tide',exact=True).click()
 page.locator('.pattern-card.sounding').filter(has_text='Tide').wait_for(timeout=10000)
 page.get_by_label('Stop',exact=True).click()
 # A loop is usable in a single tap and extends the pattern if necessary.
 page.get_by_role('button',name='＋ Sounds',exact=True).click()
 page.get_by_label('Sound filter').select_option('loops')
 page.get_by_label('Add loop Porch',exact=True).click()
 assert page.get_by_label('Melody step 1',exact=True).get_attribute('aria-pressed')=='true'
 # Copy and length extension preserve the original.
 page.get_by_label('Duplicate pattern',exact=True).click()
 page.get_by_label('Pattern bars').select_option('4')
 page.get_by_role('button',name='Bar 3',exact=True).click()
 assert page.get_by_label('Melody step 33',exact=True).get_attribute('aria-pressed')=='true'
 page.get_by_role('button',name='✦ Presets',exact=True).click()
 tide=page.locator('article.recipe').filter(has=page.get_by_role('heading',name='Tide',exact=True))
 tide.get_by_role('button',name='Build song',exact=True).click()
 page.get_by_role('heading',name='Song arrangement').wait_for()
 assert page.locator('.song-section').count()==6
 assert page.get_by_label('Section 2 pattern').input_value()==page.get_by_label('Section 5 pattern').input_value()
 assert '28 bars' in page.locator('.arrangement-panel .section-head').inner_text()
 page.locator('.arrangement-vault summary').click()
 assert page.get_by_label('Saved arrangement').locator('option').count()==2
 page.locator('.arrangement-vault summary').click()
 page.get_by_label('More repeats section 2').click()
 assert page.get_by_label('Section 2 repeats').input_value()=='5'
 page.get_by_label('Make independent copy of section 2').click()
 assert page.get_by_label('Section 2 pattern').input_value()!=page.get_by_label('Section 3 pattern').input_value()
 page.get_by_label('Remove section 3').click()
 page.get_by_label('Move section 2 down').click()
 page.get_by_label('Move section 3 up').click()
 page.get_by_role('button',name='↻ Loop off',exact=True).click()
 page.get_by_label('Play section 6',exact=True).click()
 page.locator('.timeline-active').filter(has_text='Outro').wait_for(timeout=10000)
 page.locator('.timeline-active').filter(has_text='Intro').wait_for(timeout=10000)
 page.get_by_label('Stop',exact=True).click()
 page.get_by_text('Normalize exported WAV for a consistent peak level').click()
 with page.expect_download(timeout=30000) as d:page.get_by_text('Export song · WAV').click()
 with wave.open(str(d.value.path())) as w:
  assert w.getnframes()==30*2*44100
  assert w.getnchannels()==2
  samples=array('h',w.readframes(w.getnframes()))
  peak=max(abs(v) for v in samples);assert 1000<peak<=30000,peak
 page.screenshot(path='/tmp/beats-v2-song.png')
 page.get_by_role('button',name='Project ⌄',exact=True).click()
 with page.expect_download() as d:page.get_by_text('Back up project (.beats)').click()
 path=d.value.path()
 b=Path(path).read_bytes()
 with zipfile.ZipFile(io.BytesIO(b)) as z:
  assert 'pack/loops/Porch.wav' in z.namelist()
  assert 'pack/drums/Glass-kick.wav' in z.namelist()
  project=json.loads(z.read('project.json'))['project']
  assert len(project['patterns'])==8 and project['songLoop'] and len(project['arrangements'])==1
 page.locator('input[accept=".beats,.zip"]').set_input_files({'name':'test.beats','mimeType':'application/zip','buffer':b})
 page.get_by_text('Project restored').wait_for()
 page.wait_for_timeout(500)
 page.reload()
 page.get_by_label('Select pattern Tide',exact=True).wait_for()
 assert page.get_by_label('Select pattern Tide',exact=True).count()==1
 assert not errors,errors
 print('PASS: presets, per-pattern instruments, queued switching, looping, duplication, song builder, repeat controls, unique sections, timeline playback, normalized WAV and backup')
 browser.close()
