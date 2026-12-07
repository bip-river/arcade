// The Scores, in the order the sound menu shelves them. Each is the one Jack approved by
// ear on 2026-12-06 (tools/audition/scores.mjs plays these same definitions into a
// recording). `gain` sets a whole Score to the loudness of the recording he approved;
// `leadName` names the instrument that carries its tune as written (`leadIcon` its drawing,
// where the sound menu has one), and `loud` is how loud that instrument plays it.
import { Parlour } from './quiet.js';
import { Overture, Nocturne } from './hall.js';
import { MusicBox, Cathedral } from './chamber.js';
import { BarnDance, Harbour } from './roots.js';
import { Sunday, Veranda } from './night.js';
import { Cabinet, Neon } from './arcade.js';
import { Bronze } from './far.js';

export const SCORES = Object.fromEntries([Parlour, Overture, Nocturne, MusicBox, Cathedral, BarnDance, Harbour, Sunday, Veranda, Cabinet, Neon, Bronze].map(S => [S.id, S]));
