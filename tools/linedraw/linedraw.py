"""Line-drawing look for Sarah-Jane's videos.
python linedraw.py in.mp4 out_prefix --times 3,11   -> stills
python linedraw.py in.mp4 out.raw --video          -> raw rgb frames to stdout/file"""
import sys, argparse, numpy as np, cv2, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--times', default='')
ap.add_argument('--model', default='/tmp/ld/models/selfie_multiclass_256x256.tflite')
ap.add_argument('--crop-top', type=int, default=190)
a = ap.parse_args()

PAPER = np.array([0xfa, 0xf8, 0xf2], np.uint8)
INK = np.array([0x17, 0x24, 0x2c], np.uint8)

seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
    base_options=BaseOptions(model_asset_path=a.model), output_confidence_masks=True,
    running_mode=vision.RunningMode.VIDEO))
# classes: 0 bg, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 others(accessories)
state = {'m': None, 'skin': None}

def draw(bgr, ts):
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    r = seg.segment_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ts)
    m = np.stack([c.numpy_view() for c in r.confidence_masks], -1).astype(np.float32)
    if state['m'] is None: state['m'] = m
    # Hair and shoulders: heavy smoothing over time so the outlines hardly move. Face: light smoothing.
    k = np.array([0.88, 0.88, 0.5, 0.5, 0.88, 0.5], np.float32)
    state['m'] = state['m'] * k + m * (1 - k)
    m = np.stack([cv2.GaussianBlur(state['m'][..., i], (0, 0), 2) for i in range(state['m'].shape[-1])], -1)
    person = 1 - m[..., 0]
    skin = m[..., 2] + m[..., 3] + m[..., 5] * 0.0
    H, W = person.shape
    out = np.empty((H, W, 3), np.uint8); out[:] = PAPER
    # Skin tone: her own, sampled from the face, softened and lightened a little.
    face = m[..., 3] > 0.7
    if face.sum() > 500:
        px = rgb[face].astype(np.float32); lum = px.sum(1); tone = px[(lum > np.percentile(lum, 55)) & (lum < np.percentile(lum, 90))].mean(0)
        state['skin'] = tone if state['skin'] is None else state['skin'] * 0.9 + tone * 0.1
    # Face and neck: the posterised shading of the first (blue) version, in her own skin colours.
    t = state['skin'].astype(np.float32)
    ramp = np.array([INK, t * 0.55 + INK * 0.15, t * 0.8, t * 0.95 + PAPER * 0.05, t * 0.45 + PAPER * 0.55]).clip(0, 255).astype(np.uint8)
    sm = cv2.bilateralFilter(rgb, 9, 25, 8)
    y = (0.2126 * sm[..., 0] + 0.7152 * sm[..., 1] + 0.0722 * sm[..., 2]) / 255
    band = np.digitize(y, [0.12, 0.28, 0.48, 0.72])
    zone = (m[..., 2] + m[..., 3] + m[..., 5]) > 0.5
    zone = cv2.morphologyEx(zone.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0
    out[zone] = ramp[band][zone]
    g = cv2.cvtColor(sm, cv2.COLOR_RGB2GRAY)
    soft = (cv2.Canny(cv2.GaussianBlur(g, (0, 0), 1.2), 20, 51) > 0) & zone
    lines = np.zeros_like(soft)
    # Outlines only: her silhouette, the hairline round the face, and the neck
    lines |= edge(person, 3)
    lines |= edge(zone.astype(np.float32), 2) & (person > 0.5)
    lines |= speckless(edge(m[..., 1], 3) & (person > 0.5), 150)
    out[soft] = ramp[1][None]  # fine face lines in a dark skin shade, like a pencil
    out[lines] = INK
    out = cv2.GaussianBlur(out, (0, 0), 0.6)
    return out[a.crop_top:]

def speckless(mask, minpx):
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), 8)
    keep = st[:, cv2.CC_STAT_AREA] >= minpx; keep[0] = False
    return keep[lab]

def edge(mask, w=2):
    mk = (cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 3) > 0.5).astype(np.uint8)
    return cv2.morphologyEx(mk, cv2.MORPH_GRADIENT, np.ones((w, w), np.uint8)) > 0

cap = cv2.VideoCapture(a.src)
fps = cap.get(cv2.CAP_PROP_FPS)
times = [float(t) for t in a.times.split(',') if t]
want = {int(round(t * fps)) for t in times}
sink = None if times else open(a.out, 'wb')
n = 0
while True:
    ok, f = cap.read()
    if not ok: break
    if times and n > max(want): break
    img = draw(f, int(n * 1000 / fps))
    if times:
        if n in want: cv2.imwrite(f'{a.out}_{n}.png', cv2.cvtColor(img, cv2.COLOR_RGB2BGR))
    else: sink.write(img.tobytes())
    n += 1
