"""Render project announcements and Lightning loop using Flite and libsndfile."""
import array
import ctypes as c
import math
import os
from pathlib import Path
import random
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / 'assets/audio'
RATE = 24000
VOICES = {
    'classic': ('rms', .86),
    'thunder': ('awb', .81),
    'dojo': ('kal16', .94),
    'cyber': ('kal', 1.03),
    'champion': ('slt', 1.05),
}
CALLS = {'round-' + str(n): 'Round ' + str(n) + '!' for n in range(1, 13)}
CALLS.update({
    'fight': 'Fight!', 'attack': 'Attack!', 'defend': 'Defend!',
    'lightning': 'Lightning round!', 'rock': 'Rock!', 'paper': 'Paper!',
    'scissors': 'Scissors!', 'shoot': 'Shoot!', 'perfect': 'Perfect guess!',
    'knockout': 'Knockout!', 'victory': 'Victory!', 'defeat': 'Defeat!',
    'draw': 'Draw!', 'final': 'Final round!', 'offensive': 'Offensive gesture detected.',
})

class Info(c.Structure):
    _fields_ = [('frames', c.c_int64)] + [(key, c.c_int) for key in ('rate', 'channels', 'format', 'sections', 'seekable')]

snd = c.CDLL('libsndfile.so.1')
snd.sf_open.argtypes = [c.c_char_p, c.c_int, c.POINTER(Info)]
snd.sf_open.restype = c.c_void_p
snd.sf_close.argtypes = [c.c_void_p]
snd.sf_write_float.argtypes = [c.c_void_p, c.POINTER(c.c_float), c.c_int64]
snd.sf_write_float.restype = c.c_int64
snd.sf_read_float.argtypes = snd.sf_write_float.argtypes
snd.sf_read_float.restype = c.c_int64

def write(path, samples):
    path.parent.mkdir(parents=True, exist_ok=True)
    handle = snd.sf_open(os.fsencode(path), 0x20, c.byref(Info(0, RATE, 1, 0x200060, 0, 0)))
    if not handle:
        raise RuntimeError(f'Could not encode {path.name}')
    buffer = (c.c_float * len(samples))(*samples)
    written = snd.sf_write_float(handle, buffer, len(samples))
    snd.sf_close(handle)
    if written != len(samples):
        raise RuntimeError(f'Incomplete encode: {path.name}')

def read(path):
    info = Info()
    handle = snd.sf_open(os.fsencode(path), 0x10, c.byref(info))
    if not handle:
        raise RuntimeError(f'Could not decode {path.name}')
    buffer = (c.c_float * (info.frames * info.channels))()
    count = snd.sf_read_float(handle, buffer, len(buffer))
    snd.sf_close(handle)
    return buffer[:count]

def render_voice(voice, rate, style, line, wav):
    subprocess.run([os.environ.get('FF_FLITE', 'flite'), '-voice', voice, '-t', line, '-o', str(wav)], check=True)
    with wave.open(str(wav)) as recording:
        pcm = array.array('h', recording.readframes(recording.getnframes()))
        speed = recording.getframerate() / RATE * rate
    active = [index for index, sample in enumerate(pcm) if abs(sample) > 110]
    if not active:
        raise RuntimeError('Empty voice clip')
    pcm = pcm[max(0, active[0]-120):active[-1]+200]
    output = []
    for i in range(int((len(pcm)-1)/speed)):
        n = i*speed
        j = int(n)
        x = (pcm[j]*(1-n+j) + pcm[j+1]*(n-j))/32768
        if style == 'cyber':
            x *= .67+.33*math.cos(i/RATE*math.tau*54)
        output.append(x)
    dry = output[:]
    if style in ('classic', 'thunder'):
        for delay, mix in ((.075, .19), (.135, .09)) if style == 'thunder' else ((.055, .12),):
            offset = int(RATE*delay)
            output += [0.] * max(0, len(dry)+offset-len(output))
            for index, sample in enumerate(dry, offset):
                output[index] += sample*mix
    peak = max(map(abs, output))
    return [math.tanh(1.38*x/peak)*.72 for x in output]

def lightning():
    beat = .40
    randomiser = random.Random(4402)
    samples = []
    notes = [55, 55, 65.41, 58.27, 55, 73.42, 65.41, 49]
    for i in range(round(RATE*beat*32)):
        t = i/RATE
        step = int(t/beat)
        dt = t%beat
        note = notes[(step//2)%len(notes)]
        bass = .23 * math.exp(-4*dt)*math.sin(math.tau*note*dt)
        kick = .37 * math.exp(-22*dt)*math.sin(math.tau*(48*dt+2.5*(1-math.exp(-36*dt))))
        pulse = t%(beat/2)
        lead_note = note*[4,6,8,5][int(t/(beat/2))%4]
        lead = .14*math.exp(-12*pulse)*math.sin(math.tau*lead_note*pulse+math.sin(math.tau*lead_note*.5*pulse))
        crackle = .1*(2*randomiser.random()-1)*math.exp(-64*pulse)
        edge = min(1, i/180, (RATE*beat*32-i)/300)
        samples.append(edge*(bass+kick+lead+crackle))
    return samples

if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        wav = Path(directory)/'voice.wav'
        for style, (voice, rate) in VOICES.items():
            for call, phrase in CALLS.items():
                write(AUDIO/'announcer'/style/(call+'.ogg'), render_voice(voice, rate, style, phrase, wav))
    write(AUDIO/'lightning.ogg', lightning())
    for track in sorted(AUDIO.glob('*.ogg')):
        samples = read(track)
        rms = math.sqrt(sum(s*s for s in samples)/len(samples))
        print(track.stem, round(20*math.log10(rms), 1), round(20*math.log10(max(map(abs,samples))),1))
