#!/usr/bin/env python3
"""Render the nine original arena loops. Requires Python 3 and libsndfile."""
from array import array
from ctypes import CDLL, POINTER, Structure, byref, c_char_p, c_double, c_float, c_int, c_int64, c_void_p
from functools import lru_cache
from math import exp, pi, sin, tanh
from pathlib import Path
from random import Random

RATE = 32000
TAU = 2 * pi
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'audio'

# Each row specifies a tempo, four chord voicings, four two-bar melodic phrases,
# instruments, and a drum pattern. MIDI note numbers keep the arrangements editable.
SCORES = {
    'midnight-express': (112, [(45,57,60,64),(41,57,60,65),(48,55,59,64),(43,55,59,62)],
        [(69,72,76,74,72,67),(69,72,77,76,72,69),(67,71,76,79,76,74),(74,71,67,69,71,67)],
        'pulse','electric','rail'),
    'snow-summit': (104, [(50,57,62,66),(47,54,62,66),(43,55,59,62),(45,57,61,64)],
        [(78,81,86,81,76,74),(78,83,86,81,78,71),(74,79,83,81,79,74),(73,76,81,76,73,69)],
        'soft','ice','snow'),
    'desert-ruins': (98, [(50,57,62,65),(51,58,63,67),(53,60,65,68),(45,57,61,67)],
        [(74,77,76,75,73,74),(75,79,82,79,77,75),(77,80,84,80,79,77),(76,73,70,69,73,74)],
        'reed','pluck','sand'),
    'forest-canopy': (108, [(48,55,60,64),(45,57,60,64),(41,53,60,65),(43,55,62,65)],
        [(72,76,79,81,79,76),(72,76,81,84,81,76),(72,77,81,84,81,77),(74,79,84,83,79,74)],
        'soft','wood','forest'),
    'toy-room': (132, [(48,60,64,67),(45,57,60,64),(50,57,62,65),(43,55,59,65)],
        [(76,79,84,79,81,84),(76,81,84,88,84,81),(77,81,86,81,77,74),(77,74,71,74,79,77)],
        'round','toy','toys'),
    'open-ocean': (87, [(48,55,59,64),(45,52,55,60),(41,53,57,64),(43,55,59,62)],
        [(79,76,74,72,76,79),(76,72,71,69,72,76),(77,76,72,69,72,76),(74,79,81,79,74,71)],
        'soft','guitar','water'),
    'freefall': (145, [(42,54,57,61),(38,50,54,57),(45,57,61,64),(40,52,56,59)],
        [(85,81,78,73,76,81),(81,78,74,69,73,78),(88,85,81,76,78,85),(83,80,76,71,76,80)],
        'pulse','glide','air'),
    'endless-staircase': (116, [(45,57,60,64),(47,59,62,65),(48,60,64,67),(52,56,62,65)],
        [(69,72,76,81,76,72),(71,74,77,83,77,74),(72,76,79,84,79,76),(74,77,80,83,80,76)],
        'round','organ','steps'),
    'assembly-line': (122, [(40,52,55,59),(40,52,58,62),(43,55,58,62),(38,50,55,57)],
        [(64,67,71,67,70,64),(64,70,74,67,70,64),(67,70,74,77,74,70),(62,67,69,74,69,67)],
        'pulse','metal','plant'),
}

PATTERNS = {
    'rail': ((0,2,3.5),(1,3),(0,.5,1,1.5,2,2.5,3,3.5)),
    'snow': ((0,2.5),(1.5,3.5),(.5,1.5,2.5,3.5)),
    'sand': ((0,1.5,3),(1,2.5,3.75),(.5,1.25,2,2.75,3.5)),
    'forest': ((0,2.75),(1.25,3.25),(.5,1.5,2.5,3.5)),
    'toys': ((0,2),(1,3),(.5,1.5,2.5,3.5)),
    'water': ((0,2.5),(1.5,3.5),(.75,1.75,2.75,3.75)),
    'air': ((0,1.5,2.5,3.5),(1,3),(0,.5,1.5,2,2.5,3.5,3.75)),
    'steps': ((0,1.5,2,3.5),(1,3),(.5,1.5,2.5,3.5)),
    'plant': ((0,1.75,2.5),(1,3),(0,.75,1.5,2,2.75,3.25,3.5)),
}


@lru_cache(maxsize=180)
def voice(kind, note, samples):
    f = 440 * 2 ** ((note - 69) / 12)
    harmonic = {
        'soft': (.81,.15,.04), 'round': (.74,.12,.14), 'pulse': (.74,.08,.16,.02),
        'reed': (.70,.16,.11,.03), 'electric': (.63,.24,.11,.02),
        'ice': (.75,.08,.02,.10,.05), 'pluck': (.67,.16,.09,.08),
        'wood': (.86,.03,.09,.02), 'toy': (.62,.24,.12,.02),
        'guitar': (.76,.13,.07,.04), 'glide': (.67,.21,.09,.03),
        'organ': (.68,.16,.12,.04), 'metal': (.74,.09,.03,.05,.09),
    }[kind]
    percussive = kind in {'wood','ice','pluck','toy','guitar','metal'}
    attack = RATE * (.006 if percussive else .032)
    release = min(samples * .48, RATE * .21)
    signal = array('f')
    for i in range(samples):
        t = i / RATE
        envelope = min(1, i / attack, (samples - 1 - i) / release)
        phase = TAU * f * t
        if kind in {'electric','glide','reed','organ'}:
            phase += .035 * sin(TAU * 5.1 * t)
        value = sum(a * sin(phase*h) for h,a in enumerate(harmonic,1))
        if percussive:
            value *= exp(-t * (6 if kind in {'wood','metal'} else 3.3))
            if kind in {'ice','metal','toy'}:
                value += .10*sin(phase*2.76)*exp(-t*15)
        signal.append(value * envelope)
    return signal


def drum(kind, style):
    duration = {'kick':.22,'snare':.14,'hat':.065}[kind]
    rnd = Random(style+kind)
    previous = 0
    signal = array('f')
    for i in range(round(duration*RATE)):
        t = i/RATE
        noise = rnd.uniform(-1,1)
        edge = noise-previous
        previous = noise
        if kind == 'kick':
            value = sin(TAU*(44*t+.54*(1-exp(-t*42))))*exp(-t*17)
        elif kind == 'snare':
            value = (.42*edge+.23*sin(TAU*(154 if style in {'sand','forest'} else 201)*t))*exp(-t*24)
        else:
            value = edge*.38*exp(-t*46)
        signal.append(value*min(1,t*800,(duration-t)*310))
    return signal


class SoundInfo(Structure):
    _fields_=[('frames',c_int64),('samplerate',c_int),('channels',c_int),
              ('format',c_int),('sections',c_int),('seekable',c_int)]


def write_ogg(name, values):
    lib = CDLL('libsndfile.so.1')
    lib.sf_open.argtypes=[c_char_p,c_int,POINTER(SoundInfo)]
    lib.sf_open.restype=c_void_p
    lib.sf_command.argtypes=[c_void_p,c_int,c_void_p,c_int]
    lib.sf_writef_float.argtypes=[c_void_p,POINTER(c_float),c_int64]
    lib.sf_writef_float.restype=c_int64
    lib.sf_close.argtypes=[c_void_p]
    info=SoundInfo(0,RATE,2,0x200000 | 0x0060,0,0)  # Ogg Vorbis
    handle=lib.sf_open(bytes(OUT / (name+'.ogg')),0x20,info)
    if not handle:
        raise RuntimeError('Could not open Ogg encoder')
    quality=c_double(.27)
    lib.sf_command(handle,0x1300, byref(quality),8)
    buffer=(c_float*len(values)).from_buffer(values)
    expected=len(values)//2
    written=lib.sf_writef_float(handle,buffer,expected)
    status=lib.sf_close(handle)
    if written!=expected or status:
        raise RuntimeError(f'Ogg write failed for {name}')


def render(name, score):
    bpm, chords, phrases, bass, lead, style = score
    beat=60/bpm
    frames=round(32*beat*RATE)
    left=array('f',[0])*frames
    right=array('f',[0])*frames

    def mix(sample, at, gain, pan=0):
        start=round(at*beat*RATE)
        lg=gain*(1-pan*.73)
        rg=gain*(1+pan*.73)
        for j,x in enumerate(sample):
            i=(start+j)%frames
            left[i]+=lg*x
            right[i]+=rg*x

    def note(kind, pitch, at, length, gain, pan=0, echo=False):
        sample=voice(kind,pitch,round(length*beat*RATE))
        mix(sample,at,gain,pan)
        if echo:
            mix(sample,at+.75,gain*.18,-pan)
            mix(sample,at+1.5,gain*.07,pan*.65)

    for bar in range(8):
        at=bar*4
        chord=chords[bar//2]
        # Long voices are staggered to keep the bass, motif, and percussion readable.
        for i,pitch in enumerate(chord[1:]):
            note('soft' if style!='plant' else 'reed',pitch,at+i*.08,3.72,.043,(i-1)*.48)
        if style in {'rail','air','plant','steps'}:
            bassline=((0,chord[0],.78),(1,chord[0],.43),(1.75,chord[0]+12,.22),(2.5,chord[0],.64),(3.5,chord[0]+7,.34))
        else:
            bassline=((0,chord[0],1.1),(1.75,chord[0]+7,.45),(2.5,chord[0],.82),(3.75,chord[0]+12,.21))
        for time,pitch,length in bassline:
            note(bass,pitch,at+time,length,.22)
        phrase=phrases[bar//2]
        offsets=(0,.75,1.5,2.25,2.75,3.5) if style in {'sand','toys','steps'} else (0,.5,1.25,2,2.75,3.25)
        for i,time in enumerate(offsets):
            if bar%2==0 and i in {3,5} and style in {'snow','water','forest'}:
                continue
            pitch=phrase[(i+(2 if bar%2 else 0))%len(phrase)]
            length=(.74 if i%3==0 else .49) if style in {'snow','water','air'} else (.49 if i%3==0 else .31)
            note(lead,pitch,at+time,length,.16 if i in {0,3} else .105,(-1)**i*.24,True)
        if style in {'rail','toys','steps','air','plant'}:
            for i in range(4):
                note('wood' if style in {'toys','steps'} else 'pulse',chord[1+i%3]+12,at+i+.5,.23,.052,(-1)**i*.63)
        for i,kind in enumerate(('kick','snare','hat')):
            sample=drum(kind,style)
            beat_gain=(.33,.16,.085)[i] if style in {'rail','plant','air','toys'} else (.25,.13,.066)[i]
            for j,time in enumerate(PATTERNS[style][i]):
                mix(sample,at+time,beat_gain*(1 if j%2==0 else .72),0 if not i else (-1)**j*i*.13)
    output=array('f')
    for l,r in zip(left,right):
        output.extend((tanh(l*1.17)*.89,tanh(r*1.17)*.89))
    write_ogg(name,output)
    print(f'{name}: {frames/RATE:.2f}s, {(OUT / (name+".ogg")).stat().st_size:,} bytes')


if __name__ == '__main__':
    for song, settings in SCORES.items():
        render(song, settings)
