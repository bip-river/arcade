# Recordings

Single recorded notes of real instruments, used by the Scores that need them
(`js/scores/`, played by `js/core/recordings.js`). 197 notes, about 9.5 MB.

**Where they come from.** Two sample libraries by Versilian Studios, both released
under Creative Commons 0 (public domain: free to use, change and redistribute, in
commercial work too, with no credit required):

- VSCO 2 Community Edition: https://github.com/sgossner/VSCO-2-CE
- VCSL (Versilian Community Sample Library): https://github.com/sgossner/VCSL

Credit is given anyway, here and in the app's About box.

**What was done to them.** Each note was cut to the length the Scores can need (at most
12 seconds), made mono, and compressed (AAC, 72 kbit/s). `manifest.json` lists every
file with its measured pitch and the gain that brings it to a common loudness.

**How to rebuild them.** `tools/audition/fetch-samples.sh` fetches the original files;
`tools/audio/pack.mjs` works out which notes the Scores can ask for and writes this
folder. If the result differs, raise `PACK` in `pack.mjs` and `AUDIO` in `sw.js` together
so phones fetch the new files.

| Folder | Instrument | Library |
| --- | --- | --- |
| bass | double bass, plucked | VSCO 2 CE |
| cellos, violas, violins | string sections, bowed | VSCO 2 CE |
| cellopizz, violinpizz | string sections, plucked | VSCO 2 CE |
| fiddle | solo violin | VSCO 2 CE |
| harp | concert harp | VSCO 2 CE |
| clarinet, flute, horn | solo winds and French horn | VSCO 2 CE |
| harmontrumpet | trumpet, harmon mute | VSCO 2 CE |
| grand | grand piano (Steinway B) | VCSL |
| sax | tenor saxophone | VCSL |
| folkharp | folk harp | VCSL |
| recorder | alto recorder | VCSL |
| organ, pedal | pipe organ, quiet stops | VCSL |
| chimes | tubular bells | VCSL |
| timpani, glock, framedrum | timpani, glockenspiel, frame drum | VCSL |
| vibraphone | vibraphone, soft mallets | VCSL |
