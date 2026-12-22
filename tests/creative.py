from playwright.sync_api import sync_playwright
from io import BytesIO
from array import array
import os,wave,math,json,zipfile
URL=os.environ.get('BEATS_TEST_URL','http://localhost:4173/Beats/')
def wav_data(fn,seconds=2):
    f=BytesIO()
    with wave.open(f,'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(44100)
        w.writeframes(array('h',(int(fn(i/44100)) for i in range(int(44100*seconds)))).tobytes())
    return f.getvalue()
def read_wave(path):
    with wave.open(str(path)) as w:
        assert w.getnchannels()==2 and w.getframerate()==44100
        x=array('h',w.readframes(w.getnframes()))[::2]
    return x
def hz(x,start,end):
    a=int(start*44100);b=int(end*44100)
    return sum(x[i-1]<=0<x[i] for i in range(a+1,b))/(end-start)
def rms(x,start,end):
    a=int(start*44100);b=int(end*44100)
    return math.sqrt(sum(v*v for v in x[a:b])/max(1,b-a))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
    p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
    p.goto(URL);p.get_by_label('Project title').wait_for();p.get_by_text('Offline ready',exact=True).wait_for(state='attached',timeout=45000)
    # Start a new blank two-bar project.
    p.get_by_role('button',name='Project ⌄',exact=True).click()
    p.get_by_label('New project title').fill('Creative test');p.get_by_role('button',name='＋ New song',exact=True).click();p.get_by_text('New project created').wait_for()
    p.get_by_label('Tempo',exact=True).fill('120');p.get_by_label('Tempo',exact=True).press('Enter')
    # Transient detection on three quiet-separated hits.
    raw=wav_data(lambda t:sum(13000*math.sin((t-a)*2*math.pi*550)*math.exp(-(t-a)*60) for a in [.33,.91,1.57] if 0<=t-a<.09))
    p.get_by_role('button',name='◉ Sample',exact=True).click()
    p.locator('input[accept^="audio/"]').set_input_files({'name':'attacks.wav','mimeType':'audio/wav','buffer':raw})
    p.get_by_text('Chop & assign 4 pads').wait_for()
    p.get_by_role('button',name='Detect transients',exact=True).click()
    p.get_by_text('3 onsets detected · 4 slices.',exact=False).wait_for()
    assert p.locator('.wave-marker').count()==5
    p.screenshot(path='/tmp/beats-v4-chops.png')
    p.get_by_text('Chop & assign 4 pads').click();p.get_by_text('4 of 16 assigned').wait_for()
    # Import a 2 second original 220 Hz test tone, fit to four seconds.
    p.get_by_role('button',name='◉ Sample',exact=True).click()
    p.locator('input[accept^="audio/"]').set_input_files({'name':'tone.wav','mimeType':'audio/wav','buffer':wav_data(lambda t:8000*math.sin(2*math.pi*220*t))})
    p.get_by_role('button',name='Equal slices',exact=True).wait_for();p.get_by_role('button',name='Equal slices',exact=True).click()
    p.get_by_role('button',name='1',exact=True).click();p.get_by_text('Chop & assign 1 pads').click()
    p.get_by_label('Pad 1 tone.wav 1',exact=True).wait_for()
    p.get_by_label('Pad loop bars').select_option('2')
    p.get_by_text('Fit to repeat interval',exact=True).click()
    p.get_by_label('Sample fit mode').select_option('lock')
    p.get_by_role('button',name='↻ Loop pad in pattern',exact=True).click()
    p.get_by_text('pitch-locked loop in this pattern',exact=False).wait_for()
    p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=45000)
    p.wait_for_timeout(350);p.get_by_label('Stop',exact=True).click()
    with p.expect_download(timeout=45000) as d:p.get_by_role('button',name='↓ Export',exact=True).click()
    x=read_wave(d.value.path());assert len(x)==4*44100,len(x)
    assert abs(hz(x,.4,3.6)-220)<5, hz(x,.4,3.6)
    print('Pitch-lock exported frequency',hz(x,.4,3.6),'Hz; duration',len(x)/44100,flush=True)
    # Vinyl mode provides the contrasting 110 Hz result.
    p.get_by_label('Sample fit mode').select_option('vinyl');p.get_by_role('button',name='↻ Loop pad in pattern',exact=True).click()
    with p.expect_download(timeout=45000) as d:p.get_by_role('button',name='↓ Export',exact=True).click()
    y=read_wave(d.value.path());assert abs(hz(y,.4,3.6)-110)<4,hz(y,.4,3.6)
    p.get_by_label('Sample fit mode').select_option('lock');p.get_by_role('button',name='↻ Loop pad in pattern',exact=True).click()
    # Polyphony, note length and move through touch-sized roll.
    p.get_by_role('button',name='♪ Roll',exact=True).click()
    p.get_by_label('Piano roll instrument').select_option('FM Keys')
    p.get_by_label('Add C3 at step 1',exact=True).click()
    p.get_by_label('Note length in steps').fill('6');p.get_by_label('Note length in steps').press('Tab')
    p.get_by_label('Add E3 at step 1',exact=True).click()
    p.get_by_label('C3 note at step 1',exact=True).wait_for()
    p.get_by_label('E3 note at step 1',exact=True).wait_for()
    p.get_by_label('Move note later',exact=True).click();p.get_by_label('E3 note at step 2',exact=True).wait_for()
    p.get_by_label('Raise note',exact=True).click();p.get_by_label('F3 note at step 2',exact=True).wait_for()
    p.get_by_role('button',name='Copy',exact=True).click();p.get_by_label('F3 note at step 4',exact=True).wait_for()
    p.get_by_role('button',name='Delete',exact=True).click();assert p.get_by_label('F3 note at step 4',exact=True).count()==0
    # Move and resize through actual pointer drag.
    n=p.get_by_label('F3 note at step 2',exact=True);n.scroll_into_view_if_needed();box=n.bounding_box()
    p.mouse.move(box['x']+8,box['y']+12);p.mouse.down();p.mouse.move(box['x']+43,box['y']+12,steps=5);p.mouse.up()
    p.get_by_label('F3 note at step 3',exact=True).wait_for()
    n=p.get_by_label('F3 note at step 3',exact=True);n.scroll_into_view_if_needed();box=n.bounding_box()
    p.mouse.move(box['x']+box['width']-4,box['y']+12);p.mouse.down();p.mouse.move(box['x']+box['width']+31,box['y']+12,steps=5);p.mouse.up()
    assert p.get_by_label('Note length in steps').input_value()=='3'
    p.screenshot(path='/tmp/beats-v4-roll.png')
    # Dry track vs wet, same notes, wet tail present past their end.
    p.get_by_role('button',name='Mixer',exact=True).click()
    p.get_by_label('Mixer track').select_option('tone')
    with p.expect_download(timeout=45000) as d:p.get_by_role('button',name='↓ Track WAV',exact=True).click()
    dry=read_wave(d.value.path())
    p.get_by_role('button',name='Space',exact=True).click()
    p.get_by_label('Delay',exact=True).fill('0.8')
    p.get_by_label('Distortion',exact=True).fill('0.5')
    p.get_by_label('High-pass',exact=True).fill('80')
    p.screenshot(path='/tmp/beats-v4-fx.png')
    with p.expect_download(timeout=45000) as d:p.get_by_role('button',name='↓ Track WAV',exact=True).click()
    wet=read_wave(d.value.path())
    assert dry!=wet and rms(wet,.9,1.8)>10,(rms(dry,.9,1.8),rms(wet,.9,1.8))
    print('FX tail rms dry/wet',rms(dry,.9,1.8),rms(wet,.9,1.8),flush=True)
    p.get_by_role('button',name='Close',exact=True).click()
    p.get_by_role('button',name='Project ⌄',exact=True).click()
    with p.expect_download(timeout=45000) as d:p.get_by_text('Back up project (.beats)').click()
    with zipfile.ZipFile(d.value.path()) as z:
        project=json.loads(z.read('project.json'))['project'];pat=project['patterns'][0]
        assert any(h.get('pitchLock') for h in pat['hits'])
        assert any(h.get('lengthSteps')==6 and h.get('midi')==48 for h in pat['hits'])
        assert project['tracks'][6]['fx']['reverb']>.5
        assert 'pack/tones/FM-Keys.wav' in z.namelist()
    p.get_by_role('button',name='Close',exact=True).click()
    p.wait_for_timeout(500)
    # Offline worker must also be in service-worker cache.
    ctx.set_offline(True);p.reload();p.get_by_label('Project title').wait_for()
    p.get_by_label('Play',exact=True).click();p.get_by_label('Stop',exact=True).wait_for(timeout=45000);p.get_by_label('Stop',exact=True).click();ctx.set_offline(False)
    # A new genre template has keys, bass, complete arrangement and new kit.
    p.get_by_role('button',name='✦ Presets',exact=True).click();p.get_by_label('Preset style').select_option('Afrobeats')
    p.locator('article.recipe').filter(has_text='Mirage').get_by_role('button',name='Build song',exact=True).click()
    p.get_by_role('heading',name='Song arrangement').wait_for()
    assert p.locator('.song-section').count()==6
    p.get_by_role('button',name='▦ Beat',exact=True).click()
    assert p.get_by_label('Drum kit').input_value()=='Pulse'
    assert p.get_by_label('Keys step 1',exact=True).get_attribute('aria-pressed')=='true'
    p.get_by_role('button',name='♪ Roll',exact=True).click();assert p.get_by_label('Piano roll instrument').input_value()=='Glass Pluck'
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print('PASS: transient slicing, pitch-preserved and vinyl WAVs, polyphonic piano roll, drag/resize, effects, backup, offline worker, new genre song')
    b.close()
