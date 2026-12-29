from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,zipfile,json,io,wave,math
from array import array
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 def btn(name):return p.get_by_role('button',name=name,exact=True)
 def close():p.get_by_label('Close',exact=True).click()
 def saved():expect(p.locator('.studio-head .eyebrow')).to_contain_text('Saved on device',timeout=15000)
 def project_backup():
  btn('Project ⌄').click()
  with p.expect_download(timeout=60000) as d:btn('↓ Back up project (.beats)').click()
  data=Path(d.value.path()).read_bytes();close()
  with zipfile.ZipFile(io.BytesIO(data)) as z:return json.loads(z.read('project.json'))['project'],z.namelist()
 p.goto(URL);p.get_by_label('Project title').wait_for();p.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=90000)
 ctx.set_offline(True)
 # Generate an acoustic song and modify independent note tracks.
 btn('♫ Song Lab').click();p.get_by_label('Lab palette').select_option('acoustic');p.get_by_label('Lab tempo').select_option('120')
 btn('✦ Generate song ideas').click();title=p.locator('.lab-idea.chosen strong').inner_text()
 btn('Create “'+title+'”').click();expect(p.get_by_label('Project title')).to_have_value(title);saved()
 btn('▦ Beat').click();btn('✦ Song assistant').click()
 p.get_by_label('Assistant progression').select_option('return');p.get_by_label('Add an independent chord-tone answer').check()
 btn('▶ Preview result').click();expect(btn('Apply harmony')).to_be_enabled(timeout=30000);btn('Apply harmony').click()
 expect(p.get_by_label('Pattern',exact=True).locator('option:checked')).to_contain_text('harmony')
 btn('✦ Song assistant').click();btn('Expression').click();p.get_by_label('Articulation').select_option('staccato')
 btn('▶ Preview result').click();expect(btn('Apply expression')).to_be_enabled(timeout=30000);btn('Apply expression').click()
 saved()
 # Create a shared phrase and favorite built-in sound.
 btn('♬ Mix & match parts').click();p.get_by_label('Part category').select_option('tone')
 p.get_by_label('Reusable part name').fill('Portable melody');btn('＋ Save part across projects').click();expect(p.get_by_label('Reusable part',exact=True).locator('option')).to_have_count(2)
 p.get_by_label('Sound instrument search').fill('clarinet');p.get_by_label('Part sound',exact=True).select_option('Clarinet');btn('☆ Favorite this instrument').click();close()
 # Arrange the actual existing seven-section song; original arrangement kept and total length fixed.
 btn('☷ Song').click();btn('✦ Song assistant').click();p.get_by_label('Transition style').select_option('build')
 btn('▶ Preview result').click();expect(btn('Apply transitions')).to_be_enabled(timeout=30000);btn('Apply transitions').click();saved()
 song,files=project_backup()
 assert len(song['arrangements'])>=1 and len(song['sections'])>7
 assert any(t.get('expression')=='staccato' for t in song['tracks'])
 assert any(t['name']=='Harmony answer' for t in song['tracks'])
 assert any(pt.get('harmony')=='return' and 'harmony' in pt['name'] for pt in song['patterns'])
 patterns={pt['id']:pt for pt in song['patterns']}
 assert sum(patterns[s['patternId']]['bars']*s['repeats'] for s in song['sections'])==32
 # Whole studio and standalone library contain the new portable collections, checksummed.
 btn('Project ⌄').click();p.get_by_text('Move or back up the whole studio',exact=True).click()
 with p.expect_download(timeout=60000) as d:btn('↓ Export reusable library').click()
 library=Path(d.value.path()).read_bytes()
 with zipfile.ZipFile(io.BytesIO(library)) as z:
  m=json.loads(z.read('library.json'));assert m['favorites']==['Clarinet'] and m['parts'][0]['name']=='Portable melody'
 with p.expect_download(timeout=60000) as d:btn('↓ Export studio backup').click()
 studio=Path(d.value.path()).read_bytes()
 with zipfile.ZipFile(io.BytesIO(studio)) as z:
  meta=json.loads(z.read('studio.json'));assert meta['version']==2 and meta['library']=='library.json' and json.loads(z.read('library.json'))==m
 close()
 # Original 220 Hz tone provided by the test, fitted from two to four seconds.
 raw=io.BytesIO()
 with wave.open(raw,'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(22050)
  w.writeframes(array('h',(int(9500*math.sin(2*math.pi*220*i/22050)) for i in range(44100))).tobytes())
 btn('◉ Sample').click();p.locator('input[accept^="audio/"]').set_input_files({'name':'original-tone.wav','mimeType':'audio/wav','buffer':raw.getvalue()})
 p.get_by_text('✦ Make a song from this sample',exact=True).wait_for();p.get_by_text('✦ Make a song from this sample',exact=True).click()
 btn('✦ Suggest tempo & key').click();p.get_by_label('Sample song tempo').fill('120');p.get_by_label('Sample song bars').select_option('2');p.get_by_label('Sample song root').select_option('9')
 p.get_by_label('Sample accompaniment').select_option('drums')
 btn('▶ Preview sample song').click();expect(btn('Create sample song')).to_be_enabled(timeout=45000);btn('Create sample song').click()
 expect(p.get_by_label('Project title')).to_have_value('original-tone · Song');saved();p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=45000);p.get_by_label('Stop',exact=True).click()
 sample,files=project_backup();assert sample['clips'][0]['name']=='original-tone.wav' and sample['pads'][0]['semitones']==0 and any(h.get('pitchLock') for pt in sample['patterns'] for h in pt['hits'])
 assert any(n.startswith('clips/') for n in files)
 p.reload();expect(p.get_by_label('Project title')).to_have_value('original-tone · Song')
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 # Import on a different browser storage context. Deduplicate a second identical import.
 ctx2=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True)
 q=ctx2.new_page();q.on('pageerror',lambda e:errors.append(str(e)));q.goto(URL);q.get_by_label('Project title').wait_for()
 q.get_by_role('button',name='Project ⌄',exact=True).click();q.get_by_text('Move or back up the whole studio',exact=True).click()
 for count in [1,0]:
  q.locator('input[accept=".beatslibrary"]').set_input_files({'name':'test.beatslibrary','mimeType':'application/zip','buffer':library})
  q.get_by_text(str(count)+' parts and '+str(count)+' favorites imported',exact=False).wait_for(timeout=30000)
 # Restore old v1 manifest without library metadata.
 old=io.BytesIO()
 with zipfile.ZipFile(old,'w') as z:z.writestr('studio.json',json.dumps({'version':1,'projects':[],'samples':[],'hashes':{}}))
 q.locator('input[accept=".beatsstudio"]').set_input_files({'name':'old.beatsstudio','mimeType':'application/zip','buffer':old.getvalue()})
 q.get_by_text('0 songs and 0 samples imported as copies',exact=False).wait_for(timeout=30000)
 q.get_by_label('Close',exact=True).click();q.get_by_role('button',name='♬ Mix & match parts',exact=True).click()
 q.get_by_label('Part category').select_option('tone');expect(q.get_by_label('Reusable part',exact=True).locator('option')).to_have_count(2)
 q.get_by_label('Sound instrument family').select_option('favorites');expect(q.get_by_label('Part sound',exact=True).locator('option')).to_have_count(2)
 assert not errors,errors
 print('PASS: acoustic expression, harmony answer, arrangement length and archive, offline local sample song, portable library, additive restore and legacy studio compatibility')
 browser.close()
