// The Scores, in the order the sound menu shelves them. Each of the first eleven is the one Jack approved by
// ear on 2026-12-06 (tools/audition/scores.mjs plays these same definitions into a
// recording). `gain` sets a whole Score to the loudness of the recording he approved;
// `leadName` names the instrument that carries its tune as written (`leadIcon` its drawing,
// where the sound menu has one), and `loud` is how loud that instrument plays it.
import { Parlour, StillWater, Workshop, Snowfall } from './quiet.js';
import { Overture, Nocturne, Pizzicato, Alpine, Pastorale } from './hall.js';
import { MusicBox, Cathedral, Invention, Clockwork } from './chamber.js';
import { BarnDance, Harbour, SilentPicture, Tavern, FrontPorch, Courtyard, Mesa } from './roots.js';
import { Sunday, Veranda, Noir } from './night.js';
import { Cabinet, Neon, Countdown } from './arcade.js';

export const SCORES = Object.fromEntries([Parlour, StillWater, Workshop, Snowfall, Overture, Nocturne, Pizzicato, Alpine, Pastorale, MusicBox, Cathedral, Invention, Clockwork, BarnDance, Harbour, SilentPicture, Tavern, FrontPorch, Courtyard, Mesa, Sunday, Veranda, Noir, Cabinet, Neon, Countdown].map(S => [S.id, S]));
