from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,io,zipfile,json,wave
from array import array
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 def btn(name):return p.get_by_role('button',name=name,exact=True)
 def parts():btn('♬ Mix & match parts').click()
 def add(sound,name,mode='phrase'):
  btn('＋ Add melodic layer').click();p.get_by_label('New layer instrument').select_option(sound)
  p.get_by_label('New layer name').fill(name);p.get_by_label('Layer start').select_option(mode)
  if mode=='phrase':p.get_by_label('Layer phrase').select_option('phrase-3')
  btn('Create melodic layer').click()
 p.goto(URL);p.get_by_label('Project title').wait_for()
 parts();add('Solo Violin','My violin');add('Clarinet','My clarinet','copy')
 expect(p.get_by_label('Part category')).to_have_value('melody-2')
 p.get_by_label('Part preset').select_option('phrase-15');btn('Apply pattern').click()
 p.get_by_label('Part sound').select_option('Tenor Saxophone');btn('▶ Preview sound').click();expect(btn('▶ Preview sound')).to_be_enabled(timeout=30000);btn('Apply sound').click()
 p.get_by_label('Close',exact=True).click()
 expect(p.locator('.studio-head .eyebrow')).to_contain_text('Saved on device',timeout=10000)
 btn('♪ Roll').click()
 p.get_by_label('Piano roll track').select_option('melody-1');expect(p.get_by_label('Piano roll instrument')).to_have_value('Solo Violin')
 p.get_by_label('Piano roll track').select_option('melody-2');expect(p.get_by_label('Piano roll instrument')).to_have_value('Tenor Saxophone')
 btn('Project ⌄').click()
 with p.expect_download(timeout=60000) as d:btn('↓ Back up project (.beats)').click()
 b=Path(d.value.path()).read_bytes()
 with zipfile.ZipFile(io.BytesIO(b)) as z:
  project=json.loads(z.read('project.json'))['project'];names=z.namelist()
  assert len([n for n in names if 'pack/acoustic/solo-violin-' in n])==4
  assert len([n for n in names if 'pack/acoustic/tenor-saxophone-' in n])==3
  assert any(h['trackId']=='melody-1' for h in project['patterns'][0]['hits'])
  assert any(h['trackId']=='melody-2' for h in project['patterns'][0]['hits'])
  assert project['patterns'][0]['sounds']['melody-2']=='Tenor Saxophone'
 p.get_by_label('Close',exact=True).click()
 btn('▦ Beat').click();p.get_by_role('button',name='My violin',exact=True).click()
 with p.expect_download(timeout=60000) as d:btn('↓ Track WAV').click()
 with wave.open(str(d.value.path()),'rb') as w:
  assert w.getnchannels()==2;data=array('h',w.readframes(w.getnframes()));assert max(abs(x) for x in data)>200
 p.get_by_label('Close',exact=True).click()
 p.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=60000)
 expect(p.locator('.studio-head .eyebrow')).to_contain_text('Saved on device',timeout=10000)
 ctx.set_offline(True);p.reload();p.get_by_label('Project title').wait_for()
 parts();p.get_by_label('Part category').select_option('melody-2');btn('▶ Preview part').click();expect(btn('▶ Preview part')).to_be_enabled(timeout=30000)
 btn('Remove this layer').click();assert p.get_by_label('Part category').locator('option[value="melody-2"]').count()==0
 p.get_by_label('Close',exact=True).click();p.get_by_label('Undo',exact=True).click()
 parts();p.get_by_label('Part category').select_option('melody-2');p.get_by_label('Close',exact=True).click()
 btn('Play').click();btn('Stop').wait_for(timeout=30000);btn('Stop').click();assert not errors,errors
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 print('PASS: recorded instrument menu, two independent layers, piano roll, sound replacement, complete multisample backup, non-silent acoustic WAV, offline audition and undo')
 browser.close()
