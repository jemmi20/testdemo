// The attempts made while rebuilding the glove, in order, with the numbers they used. Kept so that each can be built and measured again.
import { candidateA, candidateB, candidateC, THUMB } from './glove.mjs';

// First hand: typed in by reading the reference's points, ring by ring.
const HAND_READ = [
  { is: 'cuff lip', y: 0, left: 0.259, right: 0.256, back: -0.168, palm: 0.16, boxy: 0.69, side: 0.007, half: 0.038 },
  { is: 'cuff lip', y: 0.047, left: 0.259, right: 0.256, back: -0.168, palm: 0.16, boxy: 0.69, side: 0.007, half: 0.038 },
  { is: 'cuff', y: 0.047, left: 0.24, right: 0.238, back: -0.149, palm: 0.142, boxy: 0.69, side: 0.007, half: 0.035 },
  { is: 'cuff', y: 0.213, left: 0.228, right: 0.226, back: -0.142, palm: 0.135, boxy: 0.7, side: 0.007, half: 0.032 },
  { is: 'wrist', y: 0.315, left: 0.22, right: 0.234, back: -0.111, palm: 0.108, boxy: 0.77, side: 0.014, half: 0.024 },
  { is: 'wrist', y: 0.429, left: 0.236, right: 0.254, back: -0.094, palm: 0.099, boxy: 0.99, side: 0.015, half: 0.025 },
  { is: 'palm', y: 0.492, left: 0.25, right: 0.267, back: -0.094, palm: 0.099, boxy: 1, side: 0.015, half: 0.02 },
  { is: 'palm', y: 0.621, left: 0.259, right: 0.269, back: -0.094, palm: 0.083, boxy: 1, side: 0.015, half: 0.02 },
  { is: 'palm', y: 0.751, left: 0.26, right: 0.272, back: -0.064, palm: 0.065, boxy: 1, side: 0.014, half: 0.016 },
  { is: 'fingers', y: 0.855, left: 0.242, right: 0.258, back: -0.029, palm: 0.097, boxy: 1, side: 0.038, half: 0.011 },
  { is: 'fingertip', y: 0.96, left: 0.238, right: 0.238, back: 0.006, palm: 0.134, boxy: 1, side: 0.045, half: 0.012, bow: 0.075 },
  { is: 'fingertip', y: 0.992, left: 0.197, right: 0.203, back: 0.069, palm: 0.109, boxy: 1, side: 0.089, half: 0.012, lean: -0.45, bow: 0.03 },
];
// First thumb: straight outlines guessed from the overall sizes in GR-4.1.
const THUMB_GUESS = { root: [0.237, 0.594, 0.065], turn: 50, rise: 39, roll: 0, outlines: [[0.12, 0.09, 0.055, 0, 0], [0.17, 0.066, 0.05, 0, 0], [0.225, 0.035, 0.03, 0, 0]], base: { along: 0.12, across: 0.06, shift: [0, 0], lift: 0.01, tilt: 0 }, sink: 0.05 };
// Second thumb: read from the reference's own thumb points, which showed that its outlines are tilted.
const THUMB_READ = { ...THUMB_GUESS, outlines: [[0.07, 0.09, 0.055, -0.006, 0, 0.5, 0.35], [0.137, 0.057, 0.04, 0.001, 0.004, 0.3, 0.3], [0.166, 0.032, 0.024, -0.006, 0.003, 0.35, 0.35]], base: { along: 0.12, across: 0.065, shift: [-0.015, 0], lift: 0.01, tilt: 0 } };
// Third thumb: every number refined by fit.mjs, the base included.
const THUMB_PINCHED = {root: [0.237, 0.594, 0.066], turn: 56.6, rise: 38.4, roll: 10.8, outlines: [[0.07, 0.103, 0.055, -0.008, 0.001, 0.392, 0.008], [0.143, 0.06, 0.037, 0.016, 0.004, 0.15, 0.258], [0.166, 0.032, 0.024, 0.015, 0.003, 0.26, 0.44]], base: {along: 0.132, across: 0.071, shift: [-0.009, 0.006], lift: 0.01, tilt: -0.105}, sink: 0.05};
// A's thumb refined on its own, starting from C's.
const THUMB_A = { ...THUMB, root: [0.238, 0.591, 0.066], turn: 60.5, rise: 37.5, roll: 13.2,
  outlines: [[0.082, 0.115, 0.055, -0.008, 0.001, 0.542, 0.008], [0.143, 0.06, 0.037, 0.016, 0.004, 0.27, 0.498], [0.166, 0.032, 0.012, 0.015, 0.003, 0.44, 0.41]] };

const C = e => t => candidateC(t, e, { check: false }), A = e => t => candidateA(t, e), B = o => (t, R) => candidateB(t, R.S, o);
export const ITERATIONS = [
  { id: 'A1', method: 'A', build: A({ hand: HAND_READ, thumb: THUMB_GUESS }), change: 'Hand typed in from the reference points, thumb guessed from overall sizes', aim: 'A first shape to measure' },
  { id: 'A2', method: 'A', build: A({ hand: HAND_READ, thumb: THUMB_READ }), change: 'Thumb outlines read from the reference and tilted', aim: 'Halve the thumb error' },
  { id: 'A3', method: 'A', build: A({ thumb: THUMB }), change: "Hand refined numerically, and C's thumb used", aim: 'See whether one thumb suits both methods. This is the A that is compared' },
  { id: 'A4', method: 'A', build: A({ thumb: THUMB_A }), change: 'Thumb refined for A alone', aim: "Give A the same treatment as C" },
  { id: 'A5', method: 'A', build: A({ thumb: { ...THUMB, sink: 0 } }), change: 'As A3, thumb no longer sunk into the hand', aim: 'Find how deep the thumb must start' },
  { id: 'A6', method: 'A', build: A({ thumb: { ...THUMB, sink: 0.12 } }), change: 'As A3, thumb sunk deeper', aim: 'The same, other way' },
  { id: 'B1', method: 'B', build: B({ count: 12, pick: 'even' }), change: '12 points, evenly spaced along each outline', aim: 'The simplest matching of points' },
  { id: 'B2', method: 'B', build: B({ count: 12, pick: 'corners', startAtThumb: false }), change: '12 points on the corners of each outline', aim: 'Keep the thumb sharp' },
  { id: 'B3', method: 'B', build: B({ count: 24, pick: 'corners', startAtThumb: false }), change: '24 points on corners', aim: 'See whether more points help' },
  { id: 'B4', method: 'B', build: B({ count: 12, hold: 0.01 }), change: '12 points on corners, but discouraged from sliding between rows. Rows start at the thumb', aim: 'Remove the wrinkles and the folded end cap' },
  { id: 'B5', method: 'B', build: B({}), change: 'The same with 24 points and a stronger hold', aim: 'The best single loft' },
  { id: 'B6', method: 'B', build: B({ count: 36 }), change: '36 points', aim: 'See whether still more points help' },
  { id: 'C1', method: 'C', build: C({ hand: HAND_READ, thumb: THUMB_GUESS }), change: 'Same description as A1, joined by a branch', aim: 'Prove the joint' },
  { id: 'C2', method: 'C', build: C({ hand: HAND_READ, thumb: THUMB_READ }), change: 'Same thumb as A2', aim: 'Halve the thumb error' },
  { id: 'C3', method: 'C', build: C({ thumb: THUMB_PINCHED }), change: 'Hand and thumb refined numerically, the thumb base included', aim: 'Lower every error' },
  { id: 'C4', method: 'C', build: C({}), change: 'Thumb base set back from the edge of its opening by hand, the rest refined again', aim: 'Remove the pinch above the thumb' },
];
