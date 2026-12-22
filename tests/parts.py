from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,io,zipfile,json
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def btn(name):return page.get_by_role('button',name=name,exact=True)
 def open_parts():btn('♬ Mix & match parts').click()
 def select_part(part):page.get_by_label('Part category').select_option(part)
 def snapshot():
  btn('Project ⌄').click()
  with page.expect_download(timeout=60000) as d:btn('↓ Back up project (.beats)').click()
  with zipfile.ZipFile(io.BytesIO(Path(d.value.path()).read_bytes())) as z:p=json.loads(z.read('project.json'))['project']
  page.get_by_label('Close',exact=True).click()
  return p
 def hits(p,part):return [h for h in p['patterns'][0]['hits'] if h['trackId']==part]
 page.goto(URL);page.get_by_label('Project title').wait_for()
 original=snapshot();open_parts();select_part('kick')
 page.get_by_label('Part preset').select_option('rhythm-0')
 btn('▶ Preview part').click();expect(btn('▶ Preview part')).to_be_enabled(timeout=30000)
 btn('Apply pattern').click()
 page.get_by_label('Part sound').select_option('Cinder-kick')
 btn('Apply sound').click()
 page.get_by_label('Saved part name').fill('Punchy kick');btn('Save current part').click()
 page.get_by_label('Saved part',exact=True).select_option(label='Punchy kick · 1 bar')
 page.get_by_label('Part preset').select_option('rhythm-2');btn('Apply pattern').click()
 btn('Load to preview').click();btn('Apply pattern').click()
 page.get_by_label('Close',exact=True).click()
 changed=snapshot()
 assert [h['step'] for h in hits(changed,'kick')]==[0,4,8,12]
 assert changed['patterns'][0]['sounds']['kick']=='Cinder-kick'
 assert [h for h in changed['patterns'][0]['hits'] if h['trackId']!='kick']==[h for h in original['patterns'][0]['hits'] if h['trackId']!='kick']
 assert changed['partLibrary'][0]['name']=='Punchy kick'
 open_parts()
 for part,preset in [('bass','phrase-5'),('tone','phrase-16'),('chords','phrase-4')]:
  select_part(part);page.get_by_label('Part preset').select_option(preset);btn('Apply pattern').click()
 select_part('tone');btn('↝ Subtle variation').click();btn('Apply pattern').click()
 btn('⤨ Radical remix').click();btn('Apply pattern').click()
 select_part('tempo');page.get_by_label('Tempo preset').select_option(label='High-speed break · 174 BPM')
 btn('Apply tempo & swing').click();page.get_by_label('Close',exact=True).click()
 result=snapshot();assert result['bpm']==174
 assert hits(result,'kick')==hits(changed,'kick')
 assert all(hits(result,part) for part in ['bass','tone','chords'])
 assert any(h.get('midi') is not None for h in hits(result,'chords'))
 open_parts();select_part('chords');page.get_by_label('Part preset').select_option('phrase-2')
 btn('＋ Save as new pattern').click();page.get_by_label('Close',exact=True).click()
 assert page.get_by_label('Pattern',exact=True).locator('option:checked').inner_text().endswith('remix')
 page.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=60000)
 expect(page.locator('.studio-head .eyebrow')).to_contain_text('Saved on device',timeout=10000)
 ctx.set_offline(True);page.reload();page.get_by_label('Project title').wait_for()
 assert page.get_by_label('Tempo').input_value()=='174',page.get_by_label('Tempo').input_value()
 open_parts();select_part('kick');assert 'Punchy kick' in page.get_by_label('Saved part',exact=True).inner_text()
 page.get_by_label('Close',exact=True).click()
 btn('Play').click();btn('Stop').wait_for(timeout=30000);btn('Stop').click()
 assert not errors,errors
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 print('PASS: mobile part selection, preview, independent rhythm/sound, saved-part reuse, pitched components, subtle/bold variation, tempo, new pattern and offline playback')
 browser.close()
