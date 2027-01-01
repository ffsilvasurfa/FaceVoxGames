// Golf with its short demo first: the guide face says 'aah' and the ball rolls in, in grey, then PLAY appears.
import { golf } from './golf.js';

export const golfDemo = (app, params) => golf(app, { ...params, demo: true });
