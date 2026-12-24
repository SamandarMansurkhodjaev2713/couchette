# Couchette

![Half past ten: a hand has wiped the steamed window, behind it a lit house and snow](docs/media/cover.jpg)

A site for a night train that does not exist, from Zürich to Trieste. You spend the night on the upper berth: the land goes by at its real speed, the glass fogs up and can be wiped, the reading lamp turns the window into a mirror. At a quarter past midnight a second train stops alongside, and its three lit windows are the three things on sale. In the morning there is the sea.

It is a study in real-time graphics. The railway, prices and timetable are invented, and booking sends nothing anywhere.

## Run

```sh
npm ci
npx playwright install chromium webkit
npm run dev       # http://localhost:5173
npm run check     # types, lint, formatting, build, browser tests
```

Node 22 or newer. The Blender sources need Git LFS.

## What to try

- At 22:30 wipe the steamed glass, with a mouse or with a thumb sideways. Water runs from the streak and the mist closes over it. The key is W.
- Press L, or the switch on the ledge: the lamp comes on and the glass shows your own compartment.
- At 00:15 choose another compartment, on its card or on its window.
- Pull the timetable out at the top right.
- Turn the sound on: the knocks are the rail joints that shake the picture.

## Structure

| Folder                | Contents                                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `src/pages`           | Templates of all pages, built to plain HTML in English and Russian                                                     |
| `src/content`         | Texts                                                                                                                  |
| `src/gl`              | Land, compartment, glass, fog, twin train, valley, mountain pass                                                       |
| `src/ui`, `src/state` | The night line, booking, timetable, what is kept between visits                                                        |
| `src/audio`           | Rails, synthesised                                                                                                     |
| `art`                 | Blender scripts and scenes, light baking                                                                               |
| `scripts/pack.mjs`    | Turns Blender output into web files                                                                                    |
| `docs`                | [Direction](docs/DIRECTION.md), [motion](docs/MOTION.md), [critique](docs/CRITIQUE.md), [video memory](docs/MEMORY.md) |

Without WebGL, on a software renderer or without JavaScript the same pages work with still frames. With reduced motion the train stands.

## Frames

![Six stops of the night on a computer](docs/media/desktop.jpg)
![The same six stops on a phone](docs/media/phone.jpg)
![Inner pages, the timetable and the lost page](docs/media/pages.jpg)

## Measurements

Taken on 23 December 2026 from the production build served locally, Chromium on an Apple computer with its GPU. Speed is measured over one scroll through the whole night.

|                                         | Computer, 1440×900, density 2 | Phone size, 390×844, density 3, slow 4G, CPU ×4 slower |
| --------------------------------------- | ----------------------------- | ------------------------------------------------------ |
| Largest contentful paint                | 116 ms                        | 1216 ms                                                |
| Layout shift                            | 0                             | 0                                                      |
| Slowest response to input               | 32 ms                         | 32 ms                                                  |
| Frames per second                       | 110                           | 117                                                    |
| Frame time, 95th percentile and longest | 16.7 and 33.4 ms              | 9.9 and 141.6 ms                                       |
| Sent before load, sent in total         | 38 KB, 3374 KB                | 114 KB, 2997 KB                                        |
| Textures in video memory                | 98.6 MB                       | 41.4 MB                                                |

Script: 14 KB gzipped to start, 197 KB more for the scene once the page is readable.

The phone column has a phone's screen, network and processor speed, but a computer's graphics chip. The site has not been run on a real phone yet, so its frame rate there is unknown.

`npm run check` runs 141 tests in Chromium, WebKit and a phone-sized WebKit, accessibility rules included. Those that need a graphics card or a wheel are skipped where there is none.

## Licences

See [CREDITS.md](CREDITS.md).
