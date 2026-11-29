# Steering since the first answers

The second half of the plan (`docs/plans/horowo-clip.in-progress.md` § "Steering since"), split off for the 400-line cap. Each of the operator's messages verbatim, in order, with the lead's reading; a new one is appended here in a commit of its own before any code changes.

2026-11-28, with a screenshot of the usage limits (5-hour 28%, weekly all models
78%, weekly Fable 4%, the weekly ones resetting Monday 23:00), verbatim:

> 1- нужно поглядывать за лимитом и вовремя фиксировать прогресс (в идеале ещё
> разворачивать его -- либо артефактом, либо на превью. в принципе артефакта
> должно хватить)
>
> 2- #240 скоро смерджится, надо будет его вмерджить
>
> 3- как всё закончим, и если лимит ещё не кончится, нужно сделать вертикальную
> версию 30 секунд для сториса в телеграмме, и заканчиваться он должен короткой
> нарезкой из видюшек, как в конце
> https://github.com/vovas-music/lebed/commit/161d879e7e1e9dd0e1c7299ddf4bc5b8fc92fe6d#diff-99cc97a52a50eeba0c2eb0eb798aeafc2ecf7d006de07acb4c6324b82ef8acb1
> (только используемые видюшки надо выложить в релиз, а не в репу)
>
> 4- а, ну и то что здесь делаем, тоже лучше делать через релизы, чтобы не
> забить всю историю

And a question a few minutes later, verbatim:

> а, собственно, видео же никто генерить и не будет пока мы не завершим, это
> будет обычный хтмл? у тебя чуть ли не тула для таких видео-артефактов
> ("эксплейнеров") есть, но не знаю, насколько она подходит для концертов в
> дурдоме гг

Answered: yes, plain HTML until the end, the mp4 walked out of the same code
last. The tool is the "Motion" artifact type, and it was weighed and left: it
allows no scene under a second and no more than three cuts a second, which is
the zapping; its looks must suit a room of coworkers; and a film lives in the
artifact's own store, so the site's page would no longer be the clip's code. One
thing is taken from it as the clip's own rule: **no full-frame flash faster than
three a second** — cuts ride the beat (about 2.6 a second), never a strobe.

Then the song's structure by feel, verbatim:

> обращай внимание ещё на изменения темпа, там примерно такая структура:
>
> до 0:19 -- вступление (дискретные удары в начале такта), до 0:28 --
> double-time мясо до 0:36 -- первые полкуплета, бочка на четвертях, почти
> танцевальная до 0:43 -- вторая половина, типичный панковский standard time до
> 1:00 -- припев, халфтайм до 1:17 -- предбридж, четверть тайм (т.е. в 2 раза
> медленнее халфатайма) до 1:35 -- мелодичный бридж, четверть тайм потом до
> конца -- полностью меняется темп, медленный брейдаун с глитчами

It replaces the lead's own section map wherever they differ; § "The cut by feel"
below is the shot list redone against it.

And on how the rhythm shows, verbatim:

> ритм должен чувствоваться в видеоряде -- не перебарщивая, конечно, но нет-нет
> да бочка/ведущий должны совпадать со сменами кадра или ещё какими-то ощутимыми
> движениями

Then, on the lead's "measure the ending's tempo separately", verbatim:

> я не уверен что это только к концовке относится, интро возможно тоже другого
> темпа. пусть по каждой секции замерит
>
> #240 тем временем смерждился

So every section's tempo and downbeat is measured on its own, none assumed.

On the rhythm note: the kick and the snare are onset lists in the score, and
every scene has at least one thing that lands on them — a cut, a camera punch, a
head coming down, the TV's glow — while most of the frame stays off the grid, so
it reads as feel and not as a metronome.

Then, with the storyboard's kids'-show panel attached (the host waving on the
meadow under the grinning sun, the bunny behind the hill), verbatim:

> припев такой faux-счастливый должен быть, понимаешь, типа все веселятся и
> скачут по этому creepy лугу (но конечно это должно перемежаться с выскребанием
> надписи в дурдоме)

And right after: «врезки группы тоже можно делать» — the band playing live may
cut in as well.

Then, on what comes after and on moving accounts, verbatim:

> в конце видео нужно будет добавить на страницу песни -- но это уже скорее
> после тебя опус займётся, и скорее с нового аккаунта (лимит тут кончится).
>
> кстати, да, необходимость переноса на новый акк нужно учитывать -- релеи
> должны быть актуальными

So: the finished video goes onto the song's page (`/music/songs/horowo`) as a
last step, likely by an Opus session on another account. And the limit here will
run out, so the run must be resumable from the repository alone by a session
that can reach none of these sessions: the parked relay file is brought current
at every milestone, and nothing that matters lives only in a session.

The lead's reading of the four notes, each its own and open to correction:

1. Every milestone ends committed, pushed and playable from a link: the clip as
   it stands is published as an artifact (the page's code bundled into one HTML
   file, the song beside it). A preview slot is the fallback. The weekly limit
   across all models is the tight one, so wave 2 is sized to what is left rather
   than to what would be fastest.
2. When PR 240 lands on `main`, `main` is merged into this branch, `clip` takes
   `music` as a parent and the audio comes from the catalogue.
3. Last, if the limit allows: a vertical 30-second cut for a Telegram story,
   ending on a quick montage of video clips as that commit's does. The clips it
   uses go into a GitHub release, never the repository.
4. Nothing binary and heavy that this work produces is committed: every mp4 is a
   release asset. Board frames stay committed, small and few, under
   `docs/remove-before-merging/`, which a squash never carries to `main`.

On the tape's test card frame (the plate reading «КАНАЛ / ГБ»), attached to the
message:

> телеканал / грёбаный бал / представляет

The lead's reading: «ГБ» stands for «Грёбаный бал», and the clip opens on the
channel's ident — the test card's plate reads «ТЕЛЕКАНАЛ», «ГРЁБАНЫЙ БАЛ»,
«ПРЕДСТАВЛЯЕТ» on three lines, each line arriving on one of the intro's
bar-start hits, before the kids' show begins. The bug in the corner stays «ГБ».
The slashes are read as line breaks, not as three separate cards.

And a few minutes later, correcting that reading:

> заставка с телешумом/паттерном же ДО начала музыки показывается, да?

Yes: the ident is a pre-roll, before the first note. The film opens on about
three seconds without music — snow, the test card, the three lines arriving one
after another — and the song's first hit zaps to the kids' show. So the film is
longer than the song by the pre-roll: the film's playhead and the song's time
differ by that offset, the page starts the audio after it, and the mp4 carries
silence there. The lines on the intro's bar-start hits, as first read, are
dropped.

> а, и t.me/fknball вставить где подойдёт (лучше раньше)

The lead's reading: the channel's Telegram address is on screen from the first
second — written on the test card under the ident, in the tape's dot face, as a
TV channel prints its address. It may come back once more on the last frame
before the tube switches off, if the ending has room for it.

On the cast sheet, attached:

> чё-то у нас басисты-гитаристы левую руку не с той стороны грифа держат) я
> понимаю что треш, но на святое!

The lead's reading: the guitarist's and the bassist's fretting arm is draped
over the neck from above, the fist sitting on top of the fretboard. A player's
fretting hand comes from under the neck: elbow down, palm behind the neck,
fingers curling over its top edge onto the frets. A fix-up package on Opus,
branch `claude/horowo-clip-cast-fix-lrxscd`.

At 11:05 UTC, on the limit:

> так, мы на сейчас потратили 10% недельного лимита, остаётся 15%, оцени сколько
> это по API-костам и на сколько это хватит до того как нужно будет релейнуться
> и переключить акк

and «имею в виду "запарковаться"». The lead's answer, from the cost ledger: the
run's 10% is about $65–70 at API rates, so 1% is about $7 and the 15% left about
$100; at wave 1's pace that is an hour to an hour and a half. What is left of
the clip to a first full cut is about $65–70. The run parks (`/relay park`) when
about 3% is left; wave 2 runs on Opus only, and children wire their own scenes
so the lead reads less.

At about 14:15 UTC, after the five-hour limit had stopped every session for two
hours:

> Можешь продолжать но в принципе надо закругляться. Подсессии разбудил

The lead's reading: no new scenes and no third passes. The second passes over A,
B and C and the engine's pre-roll, which he woke, are let finish and merged;
then the run closes — the code's quality passes, a green vet, the mp4 in a
release, the PR and the relay summary current.

To the lead's one question — whether to put `masd-disable promotion` in
`puppet/body` and `puppet/head`, since the bedroom and the ward take only the
body from the puppet and the ending only the head, and neither can move out from
under the band, which stands on the body:

> Ок

Read as the yes for those two markers and nothing wider.

## The verdict on the first full cut

2026-11-28, about 17:40 UTC, in a new session on another account (the lead is now that session; the first account's sessions and artifacts are out of reach), after watching `horowo-clip-720p.mp4`, verbatim:

> так, ну, во-первых, хорошо! 👍😁
>
> а теперь давай что нужно улучшать (и не забудь что всё делалось на другом акке, т.е артефакты, если надо, надо пересобирать):
> 0- небольшое вступительное слово белым по чёрному, про эпилептикам не смотреть (нормальная фразировка, но не очень длинная)
> 1- вступление-заставка: можно шип добавить (негромкий) и бип-бип-бип на надписи, всё это держать подольше
> 2- интро: неправильный фон, должно быть только "лицо" аватара, крупным планом (возможно даже крупнее чем чтоб полностью влезало), на чёрном фоне, на биты можно добавлять в углу какие-то из наших метафор -- солнце, зайчиков, таблетки, кубики, чёрточки. Ещё, движения челюсти не совпадают со словами
> 3- весь клип должен быть с текстом на экране (именно текущих слов-строчек). не обязательно супер-заметно, но в общем стиле, можно в разных частях экрана, по ситуации
> 4- дабл-тайм мясо должно быть намного динамичнее и мяснее, дёргающаяся камера, разные части "музыкантов" и пр.
> 5- сюжету с взлетающими ракетами-ушами уделить больше времени, и его чаще вставлять где в принципе вставляем перемежения
> 6- куплет -- в принципе ок, но, кажется, сцена с сидящим в кровате слишком засиживается, должно быть какое-то минимальное развитие, камерой или самой сценой.
> 7- "не сдохнуть бы" -- сломаи на чёрном фоне, чтобы припев с поляной (теперь она появляется впервые) входил неожиданно, и сама поляна появляется на "счастья"
> 8- "зарядке" из куплета тут тоже уделить больше времени, она прикольна
> 9- предбридж -- замечаний нет
> 10- бридж. Идея с засыпанием хорошая, но должно быть больше динамики (постепенный зум на лицо засыпающего при приближающемся кролике), и больше перемежения с сюжетами, возможно немного галлюциногенными (вращение, искажение, зумы), типа такое "предзасыпательное" тревожное состояние
> 11- перед брейкдауном, где небольшое затизание -- обманчивый фейд ту блек с пульсаццией на "о о о о о"
> 12- брейкдаун. должно быть супермясо. Намёки на него есть и сейчас, но должно изменяться больше, на битах, можно даже прямо на бочках (мелькание -- в этом месте приветствуется, эпилептиков уже отвадили)
> 13- на заключительном зайчикее вместо "хорошо" -- "t.me/fknball" (соответственно сверху подпись не надо). заключительный зайчик появляется только на последнем "хорошо!", и потом отдаляется уже под тишину
> 14- last but not least, новый сюжет для "ложки новой": мы видим зайчика со спины, едящего что-то ложкой из миски. Когда мы приближаемся, он резко поворачивается, и там окровавленные зубы со свисающим изо рта человеческим глазом. Этот reveal однократно перед мелодичным бриджем.
>
> на этом аккаунте 77% недельной квоты, так что творим :)

The lead's reading, each its own and open to correction:

0. The film opens on a card before the ident: a short warning in white on black that the clip flickers and is not for people with photosensitive epilepsy. It is part of the pre-roll, so the pre-roll grows.
1. The ident is held longer and gets sound of its own: a low tape hiss under the snow and three beeps as its lines arrive. So the film's sound is no longer the song alone — the pre-roll has a track, played by the page and muxed into the mp4 from one source.
2. The intro is no longer the kids' show. It is the puppet's masked face alone on black, in close-up large enough to run off the frame, singing the first stanza; on the bar-start hits one of the clip's own emblems lands in a corner — the cardboard sun, a bunny, pills, letter blocks, tallies. The jaw must move with the words: today it does not, which is a defect in the score (the vocal envelope's offset or smoothing), to be found and fixed, not papered over.
3. The line being sung is on screen through the whole clip, in the scene's own idiom (the tape's dot face on a broadcast, hand lettering in reality), not loud, placed where the scene leaves room. This overrides the earlier default "words only where the scene has them".
4. The double-time gig gets far more violent: a jerking camera, extreme close-ups of parts of the players (a fretting hand, sticks, the jaw, an LED eye), cut faster.
5. The audience's ears lifting off like rockets becomes a storyline of its own: more screen time in the gig, and one of the pictures every intercut rotation draws on.
6. The verse stays, but the man sitting in bed is held too long without change: the shot develops, by the camera or by the scene.
7. The chorus's opening «не сдохнуть бы» breaks to black — the lead takes it as the intro's face on black coming back for those words — and the meadow, which the clip has not shown before now, bursts in on «счастья».
8. The aerobics channel («зарядка») from the verse gets more time in the chorus's rotation too.
9. The pre-bridge stays as it is.
10. The bridge keeps the falling asleep, with more movement: a slow zoom onto the sleeper's face as the bunny comes nearer, cut with the clip's other storylines bent as on the edge of sleep — spinning, warped, zoomed.
11. In the lull before the breakdown, a deceptive fade to black that pulses on the sung «о о о о о».
12. The breakdown is the most violent stretch: the picture changes on the beats and on the kicks themselves. Flicker is welcome here, so the rule "no full-frame flash faster than three a second" is lifted for the breakdown alone, the warning card having said so.
13. The last bunny's plaque reads `T.ME/FKNBALL` instead of «ХОРОШО», with no caption above it; the bunny with the globe appears only on the last «Хорошо!» and pulls away in silence, so the film runs on after the song ends.
14. A new storyline for «Ложка новая с секретом»: the bunny seen from behind, eating from a bowl with a spoon. The camera comes nearer; it snaps round, and its teeth are bloody with a human eye hanging from its mouth. The turn happens once, just before the melodic bridge; before that the back view may recur, nearer each time.

The budget: 77% of this account's week is free, so the third wave is sized to the notes, not to the limit; children still run on Opus.

A few minutes later, quoting reading 7's «the lead takes it as the intro's face on black coming back for those words», verbatim:

> нет, прямо только lyrics на экране "не" -> "не сдохнуть" -> "не сдохнуть бы", "от" is skipped, а на "счастья" -- уже луг

So reading 7 is replaced: the break is black with nothing on it but the words, building up as they are sung — «НЕ», then «НЕ СДОХНУТЬ», then «НЕ СДОХНУТЬ БЫ» — «от» is never shown, and on «счастья» the picture is already the meadow. No face. The chorus's package draws it; the overlay of sung lines stays out of that span.

At about 18:05 UTC, to the lead's question whether his 77% was the share left or the share spent, verbatim:

> сейчас 81%, пока живём. главное чтобы при пересечении потерялось минимум работы в том смысле, чтобы сессия на новом аккаунте смогла это подхватить

The lead's reading: the figure is the share spent, and it rose four points in the wave's first twenty minutes, so the account may run out before the wave lands. The rule is that crossing the limit loses as little as possible: every child pushes each working step at once and keeps a notes file on its own branch (`w3-<letter>-notes.md` beside this file) saying what is built, what is next and how its exports are wired, so a session on another account can carry any package on from its branch alone; the relay summary names those files. Depth yields to that: a package reports as soon as its notes are built, and second passes wait.

A few minutes later, on the line that precedes that break, verbatim:

> хорошо-шо-шо можно стилизовать:
> хорошо
> хороШО
> хоро<ещё больше>ШО</ещё больше>

The lead's reading: «Так хорошо-шо-шо» is lettered as a stack of three lines building up as sung («хорошо-» 42.56, «шо-» 43.04, «шо» 43.32) — «хорошо», then «хороШО» with the ШО capital, then «хороШО» with the ШО larger still — in the lettering of the break's words, over the verse's last picture rather than on black, so the cut to «НЕ» keeps the type and drops the world. Package C exports it as letters with no ground; the lead lays it over the verse's tail at the seam and silences the overlay of sung lines there.

Corrected at about 18:10 UTC, quoting the lead's «три строки стопкой, каждая появляется на свой слог», verbatim:

> я скорее имел в виду, чтобы одно слово хорошо видоизменялось на каждом "шо"

So not a stack: one word in one place, changing on each «шо» — «хорошо», then its ШО capital, then that ШО larger still, the «хоро» staying put. The rest of the reading stands (the break's lettering, over the verse's last picture, C's export, the overlay silenced).

## The second verdict

On the second cut, at about 21:00 UTC on 2026-11-28, to a new lead session on the same account, verbatim:

> так, почти всё идеально, осталось:
> 1- в заставке, четвертый бип давай на тритон выше
> 1.5- перед самым началом ("не сдох...") нужно показать черноту, то есть картинка должна начинаться ровно с "не"
> 2- интро -- давай начинать с меньшего лица, и увиличивать его на каждый такт. Вторая половина интро при этом должна как-то различаться, а то у нас просто по кругу одни и те же штуки "в углу" идут.
> 3- подписи слов (в смысле тех что по тексту идут) везде убрать, чё-т не смотрится
> 4- на "как, сука, хорошо" в интро вообще челюсть не двигается
> переход "через язык к выступлению" -- отлично
> 5- на рык на ~23.5 лучше показать крупный план лица с открытым ртом
> 6- больше времени уделить взлетанию "ушей-ракет", пока это последняя split-second, и там вообще непонятно
> 7- на зарядке вместо подписи "ЗАРЯДКА" -- "СЕРОТОНИНОПАД!"
> 8- болтающийся глаз -- сейчас выпадает на "хоРОшо", нужно на "хороШО", и подольше подержать, где-то полтакта, чтобы успеть показать начало засыпания, которое ещё через полтакта перейдёт в танцующих на поляне. дальше -- ок
> 9- болтающийся глаз показать на split second на последние "ХОРО", сейчас это где идёт последний зум-ин аватара перед сменой на зайца с шаром.
>
> сейчас 86% недельной квоты, но мы на Опусе, и правки кажутся в основном механическими, поэтому, думаю, должно хватить

The lead's readings, built by the lead alone with no children:

1. The fourth beep is the address's long one; it sounds at √2 times the pips' 1000 Hz.
2. (1.5) Black from the song's first hit to «Не» at 0.6 s; the face's shot starts on the first sung line.
3. (2) The face starts at about a third of its old size and steps nearer on every bar, to the old size on «Как, сука, хорошо». The second half differs: from «И на стене дурдома» the black is the ward's wall in shadow, its tallies scratched in as the stanza goes on, and each emblem stays where it lands, so the corners fill up; the wall-scrap emblem is gone, the wall itself standing for it.
4. (3) The overlay of sung lines is removed from the whole film, and its feature with it. The words the scenes letter themselves (the chorus's break, «хороШО», the ward's scratching) stay.
5. (4) The jaw was held fully open from «Как» on; it now follows the voice through the line and hangs open only for the fall into the mouth. The face still startles on «Как».
6. (5) The roar is on the vocal stem at 23.8–24.3 s; the singer's face fills the frame there for three half-beats from 23.58 s, mouth open with the voice.
7. (6) The double time's last nine half-beats (2.3 s) are the rocket ears' take-off, the camera close on the heads and tilting up after the ears; the chorus's returns pick the story up from there.
8. (7) The aerobics show's caption reads «СЕРОТОНИНОПАД!».
9. (8) The last chant's «ШО» is at 77.46 s on the vocal stem, a kick after its «РО», where the face landed. The face now lands on «ШО» and holds half a bar; half a bar of him falling asleep follows, then the meadow's dancers, the bridge's first look away moved from beat 6 to beat 3.5.
10. (9) The «ХОРО» he hears is inside the staring head's last step nearer, before the bunny with the globe; the master's vocal band is buried under the held chord there, so it is placed by his ear: the spoon bunny's face flashes for 0.15 s at 114.4 s.

## The third verdict

On the third cut, on 2026-11-29, to a new lead session on the same account, verbatim:

> всё норм, всё супер, осталось:
> 1- выбрать 30-секундный кусок для вертикального видео в сториз (жду предложений),
> 2- сделать артворк для сингла (и мп3), предложи идеи
> 3- в мп3 поправить баг: "русская" мп3 скачивается с английскими тегами
> 4- выложить видео на страницу песни

And mid-turn, verbatim, his typo kept:

> (в сторизе предлагаю "телевизорный" вормат, а снизу подписи слов, т.к. сториз часто смотрят без звука изначально

Later in the same turn, verbatim, over four stills of the film — the snow globe of pills on its wooden base with a «ХОРОШО!» plaque, the meadow with the letter blocks spelling ХОРОШО and three bunnies under the grinning sun, the tape's red frame with the bunny's black silhouette and the glitched «НЕ СДОХ…» across it, and the face sweating behind «хороШО» with eyed bunnies in the dark:

> варианты для обложки, как вижу я (не именно те картинки что я прикрепил; сюжеты/сцены имею в виду)

His next message, verbatim, after the lead proposed the chorus for the story, the snow globe as its cover lean, and the video on the song's page as the same cut re-encoded for the site:

> > Видео на странице песни. Это тот же монтаж, пережатый под сайт
>
> а если совать прямо хтмл, это более или менее загрузно будет для машины (особенно на телефонах)?
>
> 1 - ок, давай припев. только начало прямо с "не", и давай "переснимем" первую часть, уберём больничный крест, уберём слова, и просто на каждое слово (точне даже на кажды слог) -- солнышко на чёрном, увеличивающегося размера, потом стандартный припев
>
> 2 так ты как сам думаешь?

The lead's readings: the story is the chorus from the «не» of «шо-шо не сдохнуть бы» (song 43.68), 30 seconds. Its break is reshot for the story alone: the pharmacy cross and the stacked words go, and each syllable of «не сдох-нуть бы от счас-тья» lights one sun on black, larger each time; the standard chorus follows from the burst. The film keeps its break. The story's captions under the TV still run, the break's syllables included. Item 2 asks for the lead's own pick among his four scenes.

His answer to the lead's snow-globe pick, verbatim, over a frame of the meadow — the ХОРОШО blocks along the foot, three bunnies right of them and the sun top right — with a dashed red line round the bunnies and the sun and an arrow pointing left:

> обложка -- аргументы принял, но давай всё же луг!, только "сдвинем" зайчиков и солнце влево над буквами. плюс-минус поиграться, чтобы не очень мусорно было.
>
> а, и в буквах должен быть восклицательный знак тоже (именно на обложке, в клипе не переделывать)

The lead's reading: the cover is the meadow, recomposed square: the bunnies and the sun above the letter blocks rather than beside them, the clutter thinned, and a seventh block «!» ending ХОРОШО on the cover alone; the clip's blocks stay as they are.

Then, over two stills of the story — the first two suns, «не» and «сдохнуть» lit under the set — verbatim:

> 1- "сдохнуть" заменить на "лопнуть", и по слогам "лоп-нуть" подстветку добавлять
> 2- ", сука," заменить на "всё же". на "экране", соответственно, заменить моменты где видно "сука" на какие-то другие нарезки
> 3- после припева слова не подписывать
>
> видео не кодируй пока не просмотрю

And over the cover's draft — the sun top left, three bunnies standing over the ХОРОШО! blocks in a straight row — verbatim:

> 1- мне нравилась раскладка кубиков полугругом
> 2- зайчиков чуть правее, чтобы солнце на них "смотрело"
> 3- маленькими буквами где есть свободное место попробовать подписать "грёбаный бал"

The lead's readings: the story's captions say «лопнуть», lit «лоп», then «нуть», and «Как всё же хорошо»; the song itself is not touched. Every ward-wall slot of the story that shows «СУКА» cuts to another of the chorus's storylines instead. Nothing is captioned past the chorus, the chant included. The story's video waits for his look: stills go to him, nothing is encoded. On the cover the blocks arc as the clip's meadow lays them, the bunnies move right into the sun's gaze, and «грёбаный бал» goes small into free space.

While those were in hand, verbatim:

> кадры по "су" можно оставить

The lead's reading: a ward slot whose gouging has reached only «СУ» stays in the story; only a slot showing «СУК» or more is cut away.

Then, verbatim:

> посмори, получится ли не меняя настроения, после припева где-то вкрапить перемежениями кадры из идента с https://github.com/vovas-music/lebed/commit/161d879e7e1e9dd0e1c7299ddf4bc5b8fc92fe6d#diff-99cc97a52a50eeba0c2eb0eb798aeafc2ecf7d006de07acb4c6324b82ef8acb1

And straight after, verbatim:

> ну и t.me/fknball где-то, можно в принципе просто под телевизором после припева

The lead's readings: both are for the story, whose span past the chorus is the chant. The ident's frames are cut in among the chant's shots without changing its mood, and the channel's address, t.me/fknball, takes the captions' place under the set once the chorus is over.

Then, over a frame of the clip's meadow — the ХОРОШО blocks rising in an arch from the left, the outer ones tipped outward, three bunnies to the right — verbatim:

> полукруглый -- вот этот имел в виду

The lead's reading: the cover's blocks stand on that arch, the middle highest and each outer block tipped away from the middle.

Over the second cover draft — «ГРЁБАНЫЙ БАЛ» under the sun, the blocks on an even arch — verbatim:

> 1- лучше справа-сверху над большим облаком. маленькое можно сдвинуть влево или вообще убрать
> 2- дуга получилась слишком геометрично ровной

The lead's readings: «грёбаный бал» moves top right, over the big cloud, and the small cloud moves left out of its way. The arch keeps its shape but each block is set off it by hand — its lift, tip and spacing each a little out.

Answering the lead's «и вставить их вспышками на экран телевизора можно», verbatim:

> не на экран, а прямо вместо всего кадра

The lead's reading: each flash of the ident takes the story's whole 9:16 frame, set and wall included — the ident is shot vertical, so it fills it.

Then, over a picture of a black-and-white «ВНИМАНИЕ / НЕНОРМАТИВНАЯ / ЛЕКСИКА» plate, verbatim:

> ой, ещё правка по тегам: там где explicit, перед названием должно быть `🅴 `
>
> ну и на обложку где-то не сильно заметно а-ля (но перерисуй сам)

The lead's readings: an explicit song's title tag opens with «🅴 » in every spelling; its file names stay as they are. The cover gets a small plate of that kind, redrawn in the clip's hand, placed where it is not the first thing seen.

Over the third cover draft — «ГРЁБАНЫЙ БАЛ» just over the big cloud, the blocks tossed — verbatim:

> самую малость выше над облаком, чтобы воздух был. буквы -- хорошо :)

The lead's reading: the byline rises a little off the cloud; the blocks stay as they are.

Then, verbatim:

> а артефакт с видео для сториз ты ещё не собирал? посмотреть бы текущее состояние пока ты доделываешь

The lead's reading: the story's page player, published as an artifact with the song beside it, opening at the story's first frame; the video itself stays unencoded until he has seen it.

Over the published story artifact, verbatim:

> хм, пока "сторисовый" артефакт намного длиннее сториза (60 секунд) кажется, нет?

The lead's reading: the story's player ran on to the film's end, its scrub bar spanning the whole film; it now plays the story's span alone, which is 29 s, inside a story's 60.

Over a close crop of the cover's plate, a dashed red line drawn along the hill's slope above it, verbatim, his typo kept:

> "ненормативную лексику" -- процентов на 15 меньше,и наклонить по склону холима

The lead's reading: the plate is drawn at 0.85 and tilted to the hill's slope, about 12° up to the right.

Replying to the sheet of the five ident flashes cut from the lebed footage, verbatim:

> блин, там вотермарки соры, забей тогда. или из того же коммита возьми пнгшку вместо мп4 и попробуй повертеть-поглитчить сам

Then, replying to the lead's "делаю вспышки через ffmpeg сам", verbatim:

> а чего не в хтмле?

The lead's reading: the footage goes; the flashes are drawn from the commit's still of the biscuit, on the page's own canvas, so the player and the artifact show them as the filmed story does, and filming splices nothing.

Then, verbatim:

> а кавер-арт весь покажешь?

The lead's reading: the whole cover goes to him as an image, not a crop.

Over the story artifact, verbatim:

> сториз начинается не с "не", а с "сдохнуть" (точнее с последних звуков "е" из "не"), чуть-чуть буквально влево подвинуть

Then, over the artifact's frame on the fourth flash — the biscuit torn, its red bled out — verbatim:

> вот на этом закончить, "хорошоо", чтобы "не" от "не сдохнуть бы как хорошо" уже не попало

The lead's reading: the story opens on the chorus's first downbeat, in the gap after «шо»'s «ш», so «не» is heard whole; it closes after the fourth flash's «хорошо» rings out, before the «не» of the chant after it, and the fifth flash goes with that chant.

Over the same flash in the republished artifact, verbatim:

> нет, лишнего захватил. тебе ориентир -- кончаться должно ровно на конце вот этой штуки

The lead's reading: the story's last frame is the fourth flash's last, 69.44 plus its eight steps at 30 a second.

Over the republished artifact, verbatim:

> да, можно кодировать

The lead's reading: the story is approved as the artifact plays it; it is filmed now.

Then, verbatim:

> как закончишь, можно финализировать

The lead's reading: once the story is filmed and in the release, `/finalize` runs — without merging.

The lead's readings on the third verdict: the film is accepted as it stands. Items 1 and 2 are questions — proposals go out and wait for his pick. Items 3 and 4 are work to do now. The story cut is the 16:9 picture as a TV set in a 9:16 frame, the sung words under it — the words he had removed from the film come back for the story alone, because a story plays muted first. The cover is one of his four scenes, recomposed for a square rather than cropped from the frame: a draft of each goes to him to pick from.

## Typed into a child's session

The operator also writes to the children directly; each such message is kept here as the child reported it.

To package S (the spoon bunny), at 17:58:25 UTC, over a still of the reveal's face with a blue iris on the hanging eye, verbatim:

> я кареглазый :)

And at 17:58:51 UTC, over a still of the back view with a white bowl of dark red at the bunny's side, verbatim:

> миску не должно быть видно до поворота, может и после не должно -- суть не в том чтобы именно миска была, а чтобы было понятно, что что-то ест

The child's reading, which the lead keeps: the hanging eye is the operator's own, so it is brown; there is no bowl anywhere, before or after the turn, and the eating shows in the elbow, the spoon's handle over the shoulder and the shudder of chewing.

To package E (the engine), between 18:05 and 18:07 UTC, over a screenshot of its session showing its still at song time 1.0 — the old intro on the meadow — verbatim:

> этого же (луга) не будет после интро, да? обсуждал это с лидом

The child answered that the meadow is not seen before the chorus; the intro is package I's face on black.

To package C (the chorus), four messages. At 18:08:29 UTC, over a still of the break — «НЕ / СДОХНУТЬ / БЫ» stacked white on black — verbatim:

> о, интересно, похожа форма получается на аптечный крест, давай обыграем

At 18:10:37 UTC, on the break's lettering, then a round white marker hand, verbatim:

> какой-то недостаточно insane шрифт. не в смысле что он прямо должен быть all over the place, но сейчас он просто комичный, а не комично-ужасный

At 18:11:14 UTC, over a still of the ending's hospital with its small red cross above the roof, verbatim, his typo kept:

> и вот смотри зздесь крест какой, не совсем такой

At 18:12:39 UTC, after the solid red cross and the shaking hand, verbatim, his typo kept:

> во, лучше. "сдохнуть" можно более узким шрифтом, чтобы крест получился "квардатным"

What the child built from them, which the lead keeps: the break's words are in a shaking hand gone over twice more out of register; on «бы» the hospital's solid red cross lights behind the stack with a tube sign's flicker and the words turn to ink on it; every word is set at 0.6 width so the cross is square.

Packages B, V, D and G report that he typed nothing into their sessions.

To the lead, at about 18:14 UTC, over the bridge's last frame before the breakdown — him and the bunny sat beside him — verbatim:

> больше бы страха у героя при взгляде на этого зайца

The lead's reading: on the last «о» he was scowling at it (the brow was set to a scowl). Now his eye is wide on it, the brow up, the jaw dropped, the head pulled back, sweat pouring.
