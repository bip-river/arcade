// The Scores, in the order the sound menu shelves them. Each of the first eleven is the one Jack approved by
// ear on 2026-12-06 (tools/audition/scores.mjs plays these same definitions into a
// recording). `gain` sets a whole Score to the loudness of the recording he approved;
// `leadName` names the instrument that carries its tune as written (`leadIcon` its drawing,
// where the sound menu has one), and `loud` is how loud that instrument plays it.
import { Parlour, StillWater, Workshop } from './quiet.js';
import { Overture, Nocturne, Pizzicato } from './hall.js';
import { MusicBox, Cathedral, Invention, Clockwork } from './chamber.js';
import { BarnDance, Harbour, SilentPicture, Tavern, FrontPorch, Courtyard } from './roots.js';
import { Sunday, Veranda, Noir } from './night.js';
import { Cabinet, Neon } from './arcade.js';

export const SCORES = Object.fromEntries([Parlour, StillWater, Workshop, Overture, Nocturne, Pizzicato, MusicBox, Cathedral, Invention, Clockwork, BarnDance, Harbour, SilentPicture, Tavern, FrontPorch, Courtyard, Sunday, Veranda, Noir, Cabinet, Neon].map(S => [S.id, S]));
