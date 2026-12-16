// The facial muscles shown on muscles.html: where each one lies on the face, and which face
// movements (MediaPipe blendshapes) make it work. Our own simplified drawing, not a copy of any
// anatomy chart.
//
// path:   points along the muscle's length. Each point is a face landmark number, or a list of
//         numbers to average. Paths are given for the person's RIGHT side (canonical x < 0); the
//         left side is mirrored automatically unless the muscle is `single` (on the midline).
// width:  belly width in cm. shape: 'spindle' (fat middle), 'fan' (widens towards the end),
//         'sheet' (nearly even width) or 'ring' (closed loop).
// fibres: direction of the fibre lines: 'along' (default) or 'across'.
// label:  which side of the screen the name goes on ('right' labels the person's right side,
//         which a mirror shows on the screen's right).
// drive:  how hard the muscle works, 0..1, from the blendshapes `b` (already relaxed-face
//         corrected). S is 'Left' or 'Right', the person's own side.

const mx = (...v) => Math.max(...v);
const avg = (b, n) => ((b[n + 'Left'] || 0) + (b[n + 'Right'] || 0)) / 2;

export const MUSCLES = [
  {
    id: 'frontalis', name: 'Frontalis', does: 'raises the eyebrows',
    path: [[109, 67], [108, 69], [66, 107], [65, 55]], width: 3.3, shape: 'sheet', label: 'right',
    drive: (b, S) => mx(b.browInnerUp || 0, b['browOuterUp' + S] || 0) * 1.3,
  },
  {
    id: 'corrugator', name: 'Corrugator supercilii', does: 'pulls the brows together into a frown',
    path: [[193], [55], [65], [52]], width: 0.75, shape: 'spindle', label: 'left',
    drive: (b, S) => (b['browDown' + S] || 0) * 1.6,
  },
  {
    id: 'procerus', name: 'Procerus', does: 'wrinkles the top of the nose',
    path: [[197], [6], [168], [9]], width: 1.1, shape: 'sheet', single: true, label: 'left',
    drive: (b) => mx(avg(b, 'browDown') * 1.2, avg(b, 'noseSneer') * 1.4),
  },
  {
    id: 'oculi', name: 'Orbicularis oculi', does: 'closes and squeezes the eye',
    path: [[226], [113], [225], [224], [223], [222], [221], [189], [188], [232], [231], [230], [229], [228], [31]],
    width: 1.5, shape: 'ring', label: 'right',
    drive: (b, S) => mx(b['eyeSquint' + S] || 0, (b['eyeBlink' + S] || 0) * 0.8, b['cheekSquint' + S] || 0) * 1.3,
  },
  {
    id: 'llsan', name: 'Levator labii sup. alaeque nasi', does: 'lifts the lip and flares the nostril (a sneer)',
    path: [[122], [196], [236], [198], [209], [129]], width: 0.7, shape: 'spindle', label: 'left',
    drive: (b, S) => (b['noseSneer' + S] || 0) * 1.5,
  },
  {
    id: 'lls', name: 'Levator labii superioris', does: 'lifts the upper lip',
    path: [[120], [100], [142], [203], [165]], width: 1.0, shape: 'spindle', label: 'left',
    drive: (b, S) => mx(b['mouthUpperUp' + S] || 0, (b['noseSneer' + S] || 0) * 0.5) * 1.4,
  },
  {
    id: 'zminor', name: 'Zygomaticus minor', does: 'lifts the upper lip in a smile',
    path: [[118], [50, 101], [205, 36], [206], [92]], width: 0.85, shape: 'spindle', label: 'right',
    drive: (b, S) => mx((b['mouthUpperUp' + S] || 0) * 0.8, (b['mouthSmile' + S] || 0) * 0.7) * 1.3,
  },
  {
    id: 'zmajor', name: 'Zygomaticus major', does: 'pulls the mouth corner up and out: the smile muscle',
    path: [[143, 116], [117, 123], [187, 205], [207, 206], [216], [57]], width: 1.2, shape: 'spindle', label: 'right',
    drive: (b, S) => (b['mouthSmile' + S] || 0) * 1.3,
  },
  {
    id: 'risorius', name: 'Risorius', does: 'pulls the mouth corner straight out',
    path: [[177], [213], [192], [214], [212], [57]], width: 0.8, shape: 'spindle', label: 'right',
    drive: (b, S) => mx(b['mouthStretch' + S] || 0, b['mouthDimple' + S] || 0) * 1.8,
  },
  {
    id: 'oris', name: 'Orbicularis oris', does: 'closes, purses and pushes out the lips',
    path: [[61], [185], [40], [39], [37], [0], [267], [269], [270], [409], [291], [375], [321], [405], [314], [17], [84], [181], [91], [146]],
    width: 1.35, shape: 'ring', single: true, label: 'left',
    drive: (b) => mx(b.mouthPucker || 0, b.mouthFunnel || 0, avg(b, 'mouthPress') * 1.2, b.mouthRollLower || 0, b.mouthRollUpper || 0) * 1.3,
  },
  {
    id: 'dao', name: 'Depressor anguli oris', does: 'pulls the mouth corner down (a sad face)',
    path: [[57], [43], [202], [210], [169]], width: 1.5, shape: 'fan', label: 'right',
    drive: (b, S) => (b['mouthFrown' + S] || 0) * 2.2,
  },
  {
    id: 'dli', name: 'Depressor labii inferioris', does: 'pulls the lower lip down',
    path: [[181], [182], [194], [32], [140]], width: 0.95, shape: 'spindle', label: 'left',
    drive: (b, S) => (b['mouthLowerDown' + S] || 0) * 1.6,
  },
  {
    id: 'mentalis', name: 'Mentalis', does: 'lifts and wrinkles the chin (a pout)',
    path: [[83], [201], [208], [171]], width: 0.8, shape: 'spindle', label: 'left',
    drive: (b) => mx(b.mouthShrugLower || 0, (b.mouthShrugUpper || 0) * 0.5) * 1.6,
  },
];
