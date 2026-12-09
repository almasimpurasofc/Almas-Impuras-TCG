"""Gera os sons de correntes da subida de nível (assets/sfx/n_correntes*.mp3).

Som próprio, feito por síntese (sem gravações de terceiros):
- n_correntes: correntes esticando e chacoalhando, o estalo do elo que parte e os elos caindo no chão.
- n_correntes_caem: só os elos caindo e quicando (usado na cena do Marko).
Uso: python3 correntes.py  (precisa de numpy e ffmpeg)
"""
import subprocess, numpy as np

SR = 44100
rng = np.random.default_rng(7)


def buf(sec):
    return np.zeros(int(SR * sec))


def add(out, t, sig):
    i = int(t * SR)
    if i >= len(out):
        return
    n = min(len(sig), len(out) - i)
    out[i:i + n] += sig[:n]


def tilintar(f0, dur=0.12, vol=0.5, brilho=1.0):
    """Elo de metal batendo: parciais inarmônicas com queda rápida e um clique de ruído."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for r, a, d in [(1, 1, 1), (2.76, .7, .8), (5.40, .45, .6), (8.93, .3, .45), (13.3, .18 * brilho, .3)]:
        f = f0 * r * (1 + rng.uniform(-.01, .01))
        if f > SR / 2.2:
            continue
        s += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / (dur * d * .35))
    clique = rng.standard_normal(n) * np.exp(-t / .004) * .6
    return (s + clique) * vol / 2.2


def baque(f=70, dur=.35, vol=.8):
    n = int(SR * dur)
    t = np.arange(n) / SR
    fr = f * np.exp(-t * 6)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / (dur * .3)) * vol


def ruido(dur, vol, corte=.25):
    n = int(SR * dur)
    t = np.arange(n) / SR
    r = rng.standard_normal(n)
    r = r - np.convolve(r, np.ones(6) / 6, 'same')  # tira os graves: chiado metálico
    return r * np.exp(-t / (dur * corte)) * vol


def estalo(vol=1.0):
    """O elo que parte: crack seco, metal agudo tinindo e um baque grave."""
    s = buf(1.0)
    add(s, 0, ruido(.08, .9 * vol, .15))
    add(s, 0, baque(85, .5, .9 * vol))
    for k in range(7):
        add(s, rng.uniform(0, .02), tilintar(rng.uniform(900, 2600), .6, .55 * vol, 1.4))
    return s


def queda(out, t0, n=22, dur=1.0, vol=.55):
    """Elos soltos caindo no chão, cada um quicando duas ou três vezes."""
    for _ in range(n):
        t = t0 + abs(rng.normal(0, dur * .35))
        v = vol * rng.uniform(.4, 1)
        f = rng.uniform(1300, 3600)
        g = rng.uniform(.06, .14)
        for _q in range(rng.integers(2, 4)):
            add(out, t, tilintar(f * rng.uniform(.97, 1.03), .09, v))
            t += g
            g *= .6
            v *= .5


def tensao(out, t0, dur, vol=.4):
    """Correntes esticadas chacoalhando, cada vez mais rápido."""
    t = t0
    passo = .11
    while t < t0 + dur:
        prog = (t - t0) / dur
        add(out, t, tilintar(rng.uniform(1100, 2400), .08, vol * (.5 + prog * .7)))
        if rng.random() < .5:
            add(out, t + .012, tilintar(rng.uniform(1500, 3000), .06, vol * .4))
        add(out, t, ruido(.05, vol * .15))
        t += passo * rng.uniform(.7, 1.3)
        passo = max(.035, passo * .9)


def salva(sig, nome):
    sig = sig / max(1e-6, np.max(np.abs(sig)))
    sig = np.tanh(sig * 3) / np.tanh(3) * .92  # comprime: os elos pequenos ficam audíveis
    # cauda suave no fim
    fim = int(.05 * SR)
    sig[-fim:] *= np.linspace(1, 0, fim)
    pcm = (sig * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-codec:a', 'libmp3lame', '-b:a', '96k', 'assets/sfx/' + nome + '.mp3'], input=pcm, check=True)
    print('assets/sfx/' + nome + '.mp3', round(len(sig) / SR, 2), 's')


# cena das correntes (2,2 s): tensão 0–1,05 s, estalo em 1,05 s, elos caindo depois
a = buf(2.3)
tensao(a, .02, 1.0, .6)
add(a, .5, baque(60, .25, .35))
add(a, 1.05, estalo())
add(a, 1.07, estalo(.55)[::1])
queda(a, 1.15, 26, .9, .5)
salva(a, 'n_correntes')

# só os elos caindo (cena do Marko)
b = buf(1.5)
add(b, 0, estalo(.6))
queda(b, .08, 20, .8, .55)
salva(b, 'n_correntes_caem')
