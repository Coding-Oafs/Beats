from playwright.sync_api import sync_playwright
from array import array
from io import BytesIO
import math,os,wave,json,zipfile
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 p.goto(URL);p.get_by_label('Project title').wait_for();p.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=45000)
 def btn(name):return p.get_by_role('button',name=name,exact=True)
 def close():btn('Close').click()
 # Convert existing sections without changing the old song. Drag a clip four grid steps.
 btn('▰ Timeline').click();btn('From song sections').click();assert p.locator('.lane-clip').count()>1
 block=p.locator('.lane-clip').first;block.scroll_into_view_if_needed();box=block.bounding_box();p.mouse.move(box['x']+12,box['y']+17);p.mouse.down();p.mouse.move(box['x']+28,box['y']+17,steps=5);p.mouse.up()
 assert p.get_by_label('Clip start step').input_value()=='5'
 p.screenshot(path='/tmp/beats-v5-arrangement.png')
 # Build a blank project at 120 BPM and record an original synthetic sample.
 btn('Project ⌄').click();p.get_by_label('New project title').fill('Expansion');btn('＋ New song').click()
 p.get_by_text('New project created').wait_for()
 p.get_by_label('Tempo',exact=True).fill('120');p.get_by_label('Tempo',exact=True).press('Enter')
 btn('◉ Sample').click();f=BytesIO()
 with wave.open(f,'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(44100);w.writeframes(array('h',(int(8000*math.sin(2*math.pi*220*i/44100)) for i in range(44100))).tobytes())
 p.locator('input[accept^="audio/"]').set_input_files({'name':'original-tone.wav','mimeType':'audio/wav','buffer':f.getvalue()})
 btn('Analyze BPM / key').click();p.get_by_text('Sample analysis complete').wait_for();btn('Normalize').click();btn('Fade edges').click();btn('Undo edit').click()
 btn('★ Save to library').click();p.get_by_text('Saved to your reusable library').wait_for()
 btn('＋ Add audio to timeline').click();p.get_by_role('heading',name='Multitrack timeline').wait_for()
 p.locator('.lane-clip').first.click();assert p.get_by_label('Clip length steps').input_value()=='8'
 btn('Split').click();assert p.locator('.lane-clip').count()==2
 p.get_by_label('Clip start step').fill('1');p.get_by_label('Clip length steps').fill('4')
 p.locator('.lane-clip').last.click();btn('Duplicate').click();assert p.locator('.lane-clip').count()==3
 p.get_by_label('Clip start step').fill('9');btn('Loop source').click()
 with p.expect_download(timeout=45000) as d:btn('↓ Export timeline WAV').click()
 with wave.open(str(d.value.path()),'rb') as w:
  assert w.getnframes()==int(12*15/120*44100),w.getnframes()
  x=array('h',w.readframes(w.getnframes()));assert max(map(abs,x))>1000
 p.screenshot(path='/tmp/beats-v5-timeline.png')
 # Automation is actually audible in exported audio: zero the only playing lane.
 btn('Mixer').click();p.get_by_label('Mixer track').select_option('audio');p.get_by_label('Automation parameter').select_option('gain');p.get_by_label('Automation value').fill('0');btn('Set point').click();close()
 with p.expect_download(timeout=45000) as d:btn('↓ Export timeline WAV').click()
 with wave.open(str(d.value.path()),'rb') as w:assert max(map(abs,array('h',w.readframes(w.getnframes()))))<2
 btn('Mixer').click();p.get_by_label('Mixer track').select_option('audio');btn('Step 1: 0 ×').click();close()
 
 # Custom synth, chord generation, and MIDI roundtrip.
 btn('▦ Beat').click();btn('♪ Compose').click()
 btn('Chord progression').click();p.get_by_label('Synth name').fill('Test glow');p.get_by_label('Oscillator waveform',exact=True).select_option('sawtooth')
 btn('Save & use').click();p.get_by_text('Instrument saved and assigned').wait_for()
 with p.expect_download() as d:btn('↓ Export MIDI').click()
 midi=d.value.path();assert open(midi,'rb').read(4)==b'MThd'
 p.locator('input[accept^=".mid"]').set_input_files({'name':'roundtrip.mid','mimeType':'audio/midi','buffer':open(midi,'rb').read()})
 p.get_by_text('MIDI imported as a new pattern').wait_for();p.get_by_label('Piano roll instrument').wait_for();assert p.get_by_label('Piano roll instrument').input_value().startswith('synth:')
 # Directly export non-silent original synth audio.
 with p.expect_download(timeout=45000) as d:btn('↓ Export').click()
 with wave.open(str(d.value.path()),'rb') as w:assert max(map(abs,array('h',w.readframes(w.getnframes()))))>100
 # Automation and advanced mix saved in project; live launcher uses same clock.
 btn('Mixer').click();p.get_by_label('Mixer track').select_option('tone');p.get_by_label('Mastering preset').select_option('loud')
 p.get_by_label('Bass EQ').fill('4');p.get_by_label('Compression').fill('0.5')
 p.get_by_label('Automation parameter').select_option('gain');p.get_by_label('Automation value').fill('0.5');btn('Set point').click()
 close();btn('◉ Live').click();p.get_by_role('heading',name='Live performance').wait_for();p.get_by_label('Performance quantization').select_option('2')
 p.get_by_role('button',name='Launch roundtrip',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=45000);p.get_by_label('Stop',exact=True).click()
 # User library saved across independent projects; checkpoint/backup roundtrip metadata.
 btn('Project ⌄').click();btn('Save checkpoint now').click();p.get_by_text('Checkpoint saved').wait_for();p.get_by_role('button',name='Compare',exact=True).first.click();assert p.locator('.version-compare').count()==1
 with p.expect_download(timeout=45000) as d:p.get_by_text('Back up project (.beats)').click()
 with zipfile.ZipFile(d.value.path()) as z:
  proj=json.loads(z.read('project.json'))['project'];assert len(proj['timeline'])==3 and proj['synths'][0]['name']=='Test glow' and proj['masterMode']=='loud' and proj['automation'][0]['value']==.5
  assert any(k.startswith('clips/') for k in z.namelist())
 p.get_by_label('New project title').fill('Other studio');btn('＋ New song').click();p.get_by_text('New project created').wait_for()
 btn('＋ Sounds').click();p.get_by_text('original-tone.wav',exact=True).wait_for();btn('Add to project').click();p.get_by_text('Sample copied to project',exact=False).wait_for()
 p.locator('.personal-row').get_by_text('original-tone.wav',exact=True).click();p.get_by_label('Custom kit lane').select_option('kick');btn('Use as drum sound').click();p.get_by_text('Custom drum sound assigned').wait_for()
 p.get_by_label('Custom kit name').fill('Original tone kit');btn('Save kit').click();p.get_by_text('Custom kit saved').wait_for();btn('Apply kit').click();p.get_by_text('Custom kit applied').wait_for();btn('Close').click()
 btn('▰ Timeline').click();p.get_by_label('Timeline source').select_option('audio');p.get_by_label('Timeline asset').select_option(index=1);btn('＋ Clip').click();assert p.locator('.lane-clip').count()==1
 p.wait_for_timeout(500);ctx.set_offline(True);p.reload();p.get_by_label('Project title').wait_for();btn('▰ Timeline').click();p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=45000);p.get_by_label('Stop',exact=True).click()
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors
 print('PASS: sample edit, persistent library, independent audio timeline trim/split/loop, exact WAV duration, generated chords, synth, MIDI, master/automation, live launch, checkpoint/backup, offline reload')
 b.close()
