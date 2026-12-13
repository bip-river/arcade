// The Scores, in the order the sound menu shelves them. Each of the first eleven is the one Jack approved by
// ear on 2026-12-06 (tools/audition/scores.mjs plays these same definitions into a
// recording). `gain` sets a whole Score to the loudness of the recording he approved;
// `leadName` names the instrument that carries its tune as written (`leadIcon` its drawing,
// where the sound menu has one), and `loud` is how loud that instrument plays it.
import { Anthem } from './anthem.js';
import { Walnut } from './walnut.js';
import { Ivory } from './ivory.js';
import { BlueGlaze } from './blueglaze.js';
import { Lantern } from './lantern.js';
import { Pavilion } from './pavilion.js';
import { RoseWindow } from './rosewindow.js';
import { Crisp } from './crisp.js';
import { Parlour, StillWater, Workshop, Snowfall, GardenAtDusk, Pond } from './quiet.js';
import { Overture, Nocturne, Pizzicato, Alpine, Pastorale, Ballroom, Processional } from './hall.js';
import { MusicBox, Cathedral, Invention, Clockwork, Fizz } from './chamber.js';
import { BarnDance, Harbour, SilentPicture, Tavern, FrontPorch, Courtyard, Mesa, Island } from './roots.js';
import { Sunday, Veranda, Noir, RainyDay, BlueHour, Cafe } from './night.js';
import { Cabinet, Neon, Countdown, Starfield, Stack } from './arcade.js';

export const SCORES = Object.fromEntries([Parlour, StillWater, Workshop, Snowfall, GardenAtDusk, Pond, Overture, Nocturne, Pizzicato, Alpine, Pastorale, Ballroom, Processional, MusicBox, Cathedral, Invention, Clockwork, Fizz, BarnDance, Harbour, SilentPicture, Tavern, FrontPorch, Courtyard, Mesa, Island, Sunday, Veranda, Noir, RainyDay, BlueHour, Cafe, Cabinet, Neon, Countdown, Starfield, Stack, Anthem, Walnut, Lantern, BlueGlaze, Pavilion, Ivory, RoseWindow, Crisp].map(S => [S.id, S]));
