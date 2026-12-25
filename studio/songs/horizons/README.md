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

## Band score and tablature from the session

Use the same `Source` directory as the hybrid project. From an empty build
directory point `tools` at this directory and `song` at the song repository's
`Studio/Source` folder. Use absolute paths.

```sh
python "$tools/scorexml.py" --source "$song"
python "$tools/engrave.py" --source "$song"
python "$tools/tabs.py" Tabs --source "$song"
lilypond -dno-point-and-click paper/sources/*.ly
pdfunite 0[1-9]-*.pdf 10-*.pdf Horizons-Parts.pdf
```

See the [band reading guide](Band.md) and the TAB book assembly commands below.
The band score includes the extra kick, intro pad and low guitar. The player
parts use short syncopations without unnecessary ties. Holds into the next bar
and longer chords such as the opening of bar 49 stay tied.

### Drum chart

The band build above produces `04-Drum-kit.pdf` from the hand and kick voices on
a single five-line percussion staff. The chart has a kit key on page one and a
page turn during the seven bars of rest. The two crash symbols distinguish the
left and right cymbals. For isolated MusicXML and a performance MIDI with
original timing, run this alongside the band export.

```sh
python "$tools/scorexml.py" --source "$song" --drums --midi "$song/../Horizons.mid"
```

The MusicXML uses the written 12/8 grid. The kit MIDI keeps the session clock,
including its pickup, and carries only tempo, markers and drums.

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

## Separate guitar and bass parts

The band edition has three guitar parts and one bass part. The notation book
uses a single staff per player. Each TAB book gives rhythms, rests, ties and bar
numbers on the tab staff. Both guitar editions sound in A minor without a capo.
The two rhythm takes share Guitar II. The additional low guitars share the Low
double part. The bass needs the low A0.

| Book     | Strings from low to high |
| -------- | ------------------------ |
| TAB-E    | E A D G B E              |
| TAB-Cs   | C♯ F♯ B E G♯ C♯          |
| TAB-Bass | A E A D G                |

From `studio/`, use the studio dependencies, LilyPond 2.24.4 and Poppler. The
Python command writes four MusicXML files and individual LilyPond parts. The
remaining commands produce the individual PDFs and the four books.

```sh
python songs/horizons/tabs.py ../Tabs
cd ../Tabs
lilypond -dno-point-and-click Horizons-*.ly
for book in TAB-E TAB-Cs TAB-Bass Notation; do
  pdfunite Horizons-"$book"-[1-4].pdf "Horizons-$book.pdf"
done
```
