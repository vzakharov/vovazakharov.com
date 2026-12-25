# Horizons

Vova Zakharov · Ghosts of Flesh · 10

The main take follows the 2:48 album clock. The ten source parts contain 1,420
attacks. Rhythm II plays the 507 rhythm notes again with independent timing,
velocity and release. This gives 1,927 attacks across eleven MIDI tracks. The
project starts with 98 ms of lead-in. The session then runs at about 122.727 BPM
in 4/4. The score prints that pulse as four dotted quarters in 12/8. The guitar
and bass staves sound an octave below the written pitches.

## Performance choices

- Arpeggio plays the sounding C5–B4 descent in bars 8, 16, 24 and 32. The two
  alternate registers live in the A and C files under `alternates/`.
- In bars 9–10, 11–12 and 13–14 each long rhythm chord ties across the bar. Bass
  has its own ties. The upper guitar keeps picking.
- At G, bar 49 (1:33.97), the rhythm guitar sustains A, then plays B and C. The
  downbeat and movement are clearer than the intervening attacks. The high E–D–C
  contour is audible in the singing, which is outside this edition. `Repeated A`
  is the other plausible reading. `One chord` retains the rejected full-bar hold
  for comparison. `Earlier reading` restores the previous C–D–C turn. None of
  these alternatives changes another bar.
- At J, bars 65–72, this edition assigns 36 additional upper notes to strings.
  The split between sustained strings and lead guitar is an interpretation.
  Quiet overlaps, drum articulations and exact chord voicings are estimates. The
  bass reaches sounding A0.
- The clean intro, high lead and tom roll still sound synthesized in places.

## Engraving

Run the following from the studio directory after installing the Python
dependencies. LilyPond 2.24.4 produces the PDFs. The MusicXML export needs only
Python and Mido.

```sh
mkdir -p build/Horizons
cd build/Horizons
python ../../songs/horizons/scorexml.py
python ../../songs/horizons/engrave.py
mkdir -p paper/pdf
for source in paper/sources/*.ly; do
  lilypond -dno-point-and-click -o "paper/pdf/$(basename "$source" .ly)" "$source"
done
pdfunite paper/pdf/0[1-8]-*.pdf paper/Horizons-Parts.pdf
```

The optional last step uses Poppler. `scoredata.py` rounds the notes for
reading, then checks every pitch count against the performance. MusicXML and
LilyPond share that result. The score follows the main take. Player groups,
clefs, line breaks and rehearsal letters are specific to Horizons.
