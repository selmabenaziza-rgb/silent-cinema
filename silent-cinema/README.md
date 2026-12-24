# Silent Cinema

A quiet place to study, set in a silent-era cinema. The big screen is a focus
timer, there are four rooms to sit in, and each room has its own sound.

![The auditorium, with 25:00 on the screen](screenshots/auditorium.png)

## What it does

- **Focus timer.** Study in "reels" (25 minutes) with an intermission after each
  one and a long intermission after the fourth. You can change every length.
- **Four rooms.** The auditorium, a rain café, the projection booth and a rooftop
  by the sea. In the booth, the film winds from one reel to the other as your
  time runs out.
- **Sound mixer.** Projector, rain, voices, crickets and piano. Each room
  remembers its own mix.
- **Lights down.** Hides everything except the room and the time.
- **It remembers.** Your room, settings, sound mix, today's reels and a running
  timer are kept in your browser. Nothing is sent anywhere.

| Rain café | Projection booth | Rooftop |
|---|---|---|
| ![Rain café](screenshots/cafe.png) | ![Projection booth](screenshots/booth.png) | ![Rooftop](screenshots/rooftop.png) |

## Run it

There is nothing to install. Download the repository and open `index.html` in a
browser.

## Keyboard

| Key | Action |
|---|---|
| Space | Start or pause |
| 1 to 4 | Change room |
| M | Sound on or off |
| L | Lights down |
| N | Skip |
| R | Rewind |
| F | Full screen |

## How it works

Plain HTML, CSS and JavaScript, with no libraries.

| File | Job |
|---|---|
| `js/timer.js` | The timer's rules. It has no page code, so it can be tested alone. |
| `js/sounds.js` | Works out every sound sample by sample. There are no audio files. |
| `js/mixer.js` | Plays the sounds with the Web Audio API. |
| `js/rooms.js` | Draws the rooms on two canvases: one for the room, one for what moves. |
| `js/app.js` | Joins everything to the buttons and saves your choices. |

Some details worth a look:

- The timer reads the clock instead of counting ticks, because browsers slow
  down timers in hidden tabs.
- Sounds loop without a click: the end of each noise is cross-faded into its
  beginning.
- Sounds are made in a Web Worker, so the page does not freeze.
- Animation is switched off for people who ask their system for less motion.

## Tests

With Node 22 or newer:

```
npm test
```

They cover the timer's rules, and check that each sound loops cleanly and never
gets too loud.

## Licence

The code is under the [MIT licence](LICENSE). The fonts, Limelight and Sorts Mill
Goudy, are under the SIL Open Font License (see `fonts/`).
