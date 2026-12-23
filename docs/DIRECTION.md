# Direction

**Feeling.** You are lying on the upper berth and somebody else is driving. The night outside is real, large and slow.

**Law.** Everything on screen is measured in metres and seconds. The land goes by at 25 m/s, so a thing at 6 m races and a thing at 6 km stands still. Nobody picks a parallax factor by hand. See [MOTION.md](MOTION.md).

**Share-worthy scene.** 00:15. The glass is fogged. You wipe it, and two metres away stands the twin train from Trieste. Its three windows are the three things we sell: a seat, a couchette, a sleeper for two. The one you choose has its lamp on. Then one of the two trains starts to move, and for a second you cannot tell which.

## Storyboard, desktop

| #   | Time  | Picture                                                                                            | What changes it                 |
| --- | ----- | -------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | 21:04 | Beside the engine, low, headlamps on snow                                                          | Intro, 2.4 s, any input ends it |
| 2   | 21:04 | The camera rises: the line spells _couchette_, the train is on the second letter                   | Stop 0, the destination board   |
| 3   |       | Down towards one lit window                                                                        | Scroll                          |
| 4   |       | Dark flank and a race of windows: a train on the next track                                        | The cut                         |
| 5   | 22:30 | Upper berth. Lake, villages, wires rising and falling, lamps drawing the window across the ceiling | Stop 1                          |
| 6   |       | Lamp on: the window becomes a mirror                                                               | Switch, or L                    |
| 7   | 00:15 | Fog, a wiped arc, the twin and its three compartments                                              | Stop 2, the choice              |
| 8   |       | The twin leaves, its windows stretch, the tunnel mouth crosses the picture                         | Scroll                          |
| 9   | 03:00 | Outside for the second and last time: stone arches, the train bending into the mountain            | Stop 3, prices                  |
| 10  |       | The camera follows the rails into the mouth                                                        | Scroll                          |
| 11  | 05:50 | Turned on your side; the sea between bare trees, light on the blanket                              | Stop 4                          |
| 12  | 07:12 | Black, silence, a flash, the Adriatic edge to edge                                                 | Stop 5, the name on the ticket  |

## Storyboard, phone

The window is a different object there: 72 cm wide and 96 cm tall, with its own model and its own light bake. One paper at a time, always at the thumb.

1. The word breaks into three lines, _cou / che / tte_, each a railway line of its own.
2. Berth: glass takes two thirds of the height, blanket below.
3. The thumb wipes the pane while the page scrolls under it.
4. 00:15: the pane frames one compartment. Choosing another one shifts the twin along by exactly one compartment.
5. Viaduct with the mouth above the price sheet.
6. Dawn, tunnel, sea in the full height of the screen.

## Colour and type

Carriage lacquer (deep blue-green), ticket paper (terracotta pink), seat cloth (brick), platform enamel (cold white). Four flat planes with hard edges, no gradients except where a material has one. One family, Overpass, drawn after road and rail signage: 880 for boards, 480 for text.

Text never lies on the picture. It is printed on something: a destination board, a menu card, a page of the timetable, a door sign, a ticket.

## Decisions

- **Real time instead of stills.** The compartment is a Blender model with three light bakes (sky through the window, reading lamp, occlusion). Outside lamps are not baked: every point of the room asks whether a ray from it to the lamp passes through the glass, so the window crawls over ceiling and blanket in the right shape.
- **WebGL 2 through `WebGLRenderer`.** The heaviest part is two full-screen shaders; WebGPU would add a fallback path and no speed here.
- **The outside is seen exactly twice.** Everything else is seen from the pillow.
- **The twin is the shop window.** A picker over a photo would leave the world; a train alongside is what you do see at a quarter past midnight.
- **Models are ours**, built by the scripts in `art/`. No downloaded assets.
- **No animation library.** Every movement is a function of scroll, time or a spring, written in a few lines each. A tween engine would have nothing to do.
