#!/usr/bin/env python3
"""Write poster.cube: a 3D LUT that maps any colour to one of a few flat app colours by brightness.
Usage: python3 make-cube.py [out.cube]"""
import sys

# Darkest to lightest. These are the app's own colours (css/styles.css and the ink faces).
TONES = ['#17242c', '#2386cf', '#9fc6e6', '#dcedfb', '#faf8f2']
# Brightness (0-1) where each tone ends. Tuned on Sarah-Jane's videos so the face sits in the light tones.
CUTS = [0.16, 0.34, 0.55, 0.78]
N = 33

def rgb(hexs):
    return tuple(int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5))

cols = [rgb(t) for t in TONES]
out = sys.argv[1] if len(sys.argv) > 1 else 'poster.cube'
with open(out, 'w') as f:
    f.write(f'TITLE "FaceVox poster"\nLUT_3D_SIZE {N}\n')
    for bi in range(N):          # .cube order: red changes fastest
        for gi in range(N):
            for ri in range(N):
                y = (0.2126 * ri + 0.7152 * gi + 0.0722 * bi) / (N - 1)
                k = sum(y > c for c in CUTS)
                f.write('%.5f %.5f %.5f\n' % cols[k])
print('wrote', out)
