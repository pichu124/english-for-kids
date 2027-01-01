#!/usr/bin/env python3
"""Sounds that Bix's own voice reads as letter names ("ess" for /s/): made from phonemes with a voice that
obeys them, held a little longer, and written over the files of the same text in public/audio.
Run once after scripts/tts-azure.mjs --all:  python3 scripts/phonics-sounds.py   (needs curl, ffmpeg, numpy)
The Azure key is added by the network proxy, or taken from AZURE_SPEECH_KEY."""
import json, os, subprocess, sys, tempfile, time
import numpy as np

SR, VOICE = 24000, 'en-US-JennyNeural'
# text in content/phonics.json → (phonemes, how to cut: None = as said, 'hiss' / 'hum' = the consonant between two vowels, seconds)
SOUNDS = {'sss': ('s.s.s', None, .8), 'fff': ('f', None, .7), 'lll': ('l', None, .7), 'rrr': ('ɹ', None, .7), 'kss': ('ks', None, 0),
          'vvv': ('ʌvʌ', 'hum', .7), 'zzz': ('ʌzʌ', 'hiss', .7), 'thhh': ('θ', None, .6), 'ah': ('æ', None, .5), 'ih': ('ɪ', None, .4)}
URL = f"https://{os.environ.get('AZURE_SPEECH_REGION', 'southeastasia')}.tts.speech.microsoft.com/cognitiveservices/v1"
lines = json.load(open('public/audio/manifest.json', encoding='utf8'))['lines']
lines = {k: lines[k].split('?')[0] for k in SOUNDS}

def speak(ph):
    x = f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice name="{VOICE}"><prosody rate="-60%"><phoneme alphabet="ipa" ph="{ph}">x</phoneme></prosody></voice></speak>'
    cmd = ['curl', '-sS', '--fail', '-X', 'POST', URL, '-H', 'Content-Type: application/ssml+xml', '-H', 'X-Microsoft-OutputFormat: riff-24khz-16bit-mono-pcm', '-H', 'User-Agent: bix-english-voice-maker', '--data-binary', '@-']
    if os.environ.get('AZURE_SPEECH_KEY'): cmd += ['-H', 'Ocp-Apim-Subscription-Key: ' + os.environ['AZURE_SPEECH_KEY']]
    raw = subprocess.run(cmd, input=x.encode(), capture_output=True, check=True).stdout
    return np.frombuffer(raw[44:], '<i2').astype(float) / 32768

def rms(a, n=240): return np.array([np.sqrt(np.mean(a[i:i + n] ** 2)) for i in range(0, len(a) - n, n)])
def band(a, lo, hi):
    f = np.fft.rfft(a); hz = np.fft.rfftfreq(len(a), 1 / SR); f[(hz < lo) | (hz > hi)] = 0
    return np.fft.irfft(f, len(a))
def trim(a, db=30):
    e = rms(a); k = np.where(e > e.max() * 10 ** (-db / 20))[0]
    return a[k[0] * 240:(k[-1] + 1) * 240]
def middle(a, kind):
    """The consonant between two vowels: where the vowel band (600-3000 Hz) dips."""
    a = trim(a); e = rms(band(a, 600, 3000)); n = len(e); k = n // 4 + int(np.argmin(e[n // 4:3 * n // 4])); lim = max(e.min() * 1.6, e.max() * .12)
    i = j = k
    while i > 0 and e[i - 1] < lim: i -= 1
    while j < n - 1 and e[j + 1] < lim: j += 1
    return a[i * 240:(j + 1) * 240]
def hold(a, sec):
    """Longer without changing the pitch."""
    if not sec or len(a) >= sec * SR: return a
    with tempfile.TemporaryDirectory() as d:
        write(a, d + '/a.wav'); t = max(.25, len(a) / SR / sec); f = [f'atempo={max(.5, t):.3f}'] + ([f'atempo={t / .5:.3f}'] if t < .5 else [])
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/a.wav', '-af', ','.join(f), '-f', 's16le', d + '/b'], check=True)
        return np.fromfile(d + '/b', '<i2').astype(float) / 32768
def write(a, path):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '48k', path], input=(np.clip(a, -1, 1) * 32767).astype('<i2').tobytes(), check=True)

out = sys.argv[1] if len(sys.argv) > 1 else 'public/audio'
for text, (ph, cut, sec) in SOUNDS.items():
    a = speak(ph)
    a = hold(middle(a, cut) if cut else trim(a, 16 if text == 'thhh' else 30), sec)
    fade = np.minimum(1, np.minimum(np.arange(len(a)), np.arange(len(a))[::-1]) / (SR * .04))
    a = a * fade * (.1 if text in ('sss', 'fff', 'thhh', 'kss') else .13) / np.sqrt(np.mean(a ** 2))
    a *= min(1, .95 / np.abs(a).max())
    v = np.sum(band(a, 80, 400) ** 2) / np.sum(a ** 2); hi = np.sum(band(a, 3500, 12000) ** 2) / np.sum(a ** 2)
    print(f'{text:5} {len(a) / SR:.2f}s  voiced {v:.2f}  hiss {hi:.2f}  {lines[text]}')
    write(np.concatenate([np.zeros(int(SR * .06)), a, np.zeros(int(SR * .15))]), os.path.join(out, lines[text]))
    time.sleep(3)
