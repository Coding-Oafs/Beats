from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,zipfile,json,io,wave
from array import array
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 def btn(name):return p.get_by_role('button',name=name,exact=True)
 def close():p.get_by_label('Close',exact=True).click()
 def saved():expect(p.locator('.studio-head .eyebrow')).to_contain_text('Saved on device',timeout=10000)
 p.goto(URL);p.get_by_label('Project title').wait_for()
 p.get_by_label('Project title').fill('Preserve this original');saved()
 btn('♬ Mix & match parts').click();p.get_by_label('Part category').select_option('tone')
 p.get_by_label('Part preset').select_option('phrase-1');btn('Apply pattern').click()
 p.get_by_label('Reusable part name').fill('My traveling hook');btn('＋ Save part across projects').click();expect(p.get_by_label('Reusable part',exact=True).locator('option')).to_have_count(2)
 p.get_by_label('Sound instrument search').fill('clarinet');p.get_by_label('Part sound',exact=True).select_option('Clarinet')
 btn('☆ Favorite this instrument').click();p.get_by_label('Sound instrument search').fill('');p.get_by_label('Sound instrument family').select_option('favorites')
 expect(p.get_by_label('Part sound',exact=True).locator('option')).to_have_count(2);close()
 p.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=90000);saved()
 ctx.set_offline(True)
 btn('♫ Song Lab').click();p.get_by_label('Lab groove').select_option('groove-8')
 p.get_by_label('Lab palette').select_option('acoustic');p.get_by_label('Lab key').select_option('7');p.get_by_label('Lab tempo').select_option('90');btn('✦ Generate song ideas').click()
 expect(p.locator('.lab-idea')).to_have_count(3);assert p.locator('.lab-idea .lab-select strong').all_text_contents()[0]!=p.locator('.lab-idea .lab-select strong').all_text_contents()[1]
 btn('Preview idea 2').click();expect(btn('Preview idea 2')).to_have_text('■',timeout=60000);btn('Preview idea 2').click()
 btn('Select idea 2').click();title=p.locator('.lab-idea.chosen strong').inner_text();btn('Create “'+title+'”').click()
 expect(p.get_by_label('Project title')).to_have_value(title);saved()
 btn('▦ Beat').click();btn('Mixer').click()
 expect(p.get_by_label('Mute Counter melody',exact=True)).to_be_visible();p.get_by_label('Mute Counter melody',exact=True).click()
 expect(p.get_by_label('Mute Counter melody',exact=True)).to_have_attribute('aria-pressed','true');p.get_by_label('Mute Counter melody',exact=True).click()
 close();btn('♬ Mix & match parts').click();p.get_by_label('Part category').select_option('tone')
 p.get_by_label('Sound instrument family').select_option('favorites');expect(p.get_by_label('Part sound',exact=True).locator('option')).to_have_count(2)
 p.get_by_label('Reusable part',exact=True).select_option(index=1);btn('Load reusable part').click();btn('Apply pattern').click()
 close();saved()
 btn('Project ⌄').click()
 with p.expect_download(timeout=60000) as d:btn('↓ Back up project (.beats)').click()
 with zipfile.ZipFile(io.BytesIO(Path(d.value.path()).read_bytes())) as z:
  song=json.loads(z.read('project.json'))['project']
  assert song['title']==title and song['bpm']==90 and song['key']['root']==7 and len(song['sections'])==7
  assert len(song['patterns'])==5 and any(t['id']=='melody-1' for t in song['tracks'])
  assert any('pack/acoustic/' in name for name in z.namelist())
 close();p.reload();expect(p.get_by_label('Project title')).to_have_value(title)
 btn('Project ⌄').click()
 expect(p.get_by_text('Preserve this original',exact=True)).to_be_visible()
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 assert not errors,errors
 print('PASS: Song Lab ideas, offline audition, new project preservation, acoustic backup, mixer, global instrument favorites and reusable parts')
 browser.close()
