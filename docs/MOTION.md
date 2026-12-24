# Motion

**Law: mass on rails.** A forty-tonne carriage never starts or stops at once, sways on its springs, and is struck by every rail joint. Constants live in `src/gl/ride.ts`, `src/gl/valley.ts` and `src/gl/stage.ts`.

## Numbers

| Quantity                                   | Value                                               | Where it comes from                                                          |
| ------------------------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------- |
| Cruise                                     | 25 m/s (90 km/h)                                    | A night train on a mountain line                                             |
| Speed on screen of a thing at distance _z_ | `v / z` rad/s                                       | 6.4 m post: 3.9 rad/s, crosses the pane in 0.35 s. 1.5 km shore: 0.017 rad/s |
| Roll                                       | 0.30° at 1.6 s plus 0.16° at 2.7 s                  | Two periods, so the sway never repeats visibly                               |
| Side play                                  | 7.5 mm at 1.6 s, a quarter period ahead of the roll | The body leans after it is pushed                                            |
| Rail length                                | 36 m                                                | One double knock every 1.44 s at cruise                                      |
| Double knock                               | 2.56 m wheelbase: 0.10 s apart                      | Two axles of one bogie                                                       |
| Second pair                                | 18 m later, 35 % as strong                          | The far bogie                                                                |
| Answer to a knock                          | `e^(-t/0.055) · sin(2π·9·t)`, 1.6 mm                | Secondary springs, about 9 Hz                                                |
| Shutter                                    | `v / 170` m, 15 cm at cruise                        | Posts become trapezoids, snow becomes lines                                  |
| Curve limit                                | `√(1.1 · r)`, at most 17 m/s                        | 1.1 m/s² sideways is what a sleeper tolerates                                |
| Wheel                                      | angle = distance / 0.46 m                           | Rolling without slipping                                                     |
| Lamps beside the line                      | 34 m apart                                          | A light crosses the ceiling every 1.36 s                                     |
| Wire                                       | 3 m of sag over 50 m, parabola                      | Old telegraph spans                                                          |

The land does not sway. The carriage does, so the outside camera is the inside camera with the body motion taken out. That is why the horizon tilts in the frame.

## Arrival

2.4 s, once per visit. The board still says 21:03. It turns to 21:04, the brakes come off, and the engine takes up the slack of its couplings: 17 cm per carriage, so nine buffers knock one after another. The end of the rail runs ahead of the engine and writes the name; the camera draws back by a constant factor per unit of time until the word fits the window. That last frame is the first frame of the site.

Any key, touch or turn of the wheel ends it: what is left goes by with a time constant of 0.05 s, without a cut. A second visit starts in the valley.

## Scroll

Whole numbers are stops. The way between two stops takes one screen of scroll, the rest of a section is a short pause. Twice the pane is steamed from edge to edge; a scroll that stops there is carried on to the nearer picture. The picture follows the scroll with a time constant of 0.16 s, in both directions.

| Between       | How                                                                                                | Why                                             |
| ------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 21:04 → 22:30 | A train on the next track goes by on its own clock, 0.75 s, never at the pace of the scroll        | You are on the line now, others are too         |
| 22:30 → 00:15 | No cut: we brake into a station                                                                    | 1.2 m/s² is the most a sleeper forgives         |
| 00:15 → 03:00 | The twin leaves, the mist closes, the eye comes up to the pane; the mist opens on the viaduct      | Breath on glass is the only curtain a berth has |
| 03:00 → 05:50 | Over the roof into the mouth, lamps go by on the wet pane, the eye draws back into the compartment | You wake up from where you fell asleep          |
| 05:50 → 07:12 | The eye comes up to the pane, the sun dries it from its own place outwards, and it is the sea      | The one loud moment                             |

## Things

- **Papers** come by themselves, 0.42 s up and 0.22 s down, once the night is within a third of a screen of their stop and the hand has slowed down. Wherever the scroll rests, a paper is either whole or gone. No fades.
- **Lamp**: filament, time constant 0.09 s. The eye adapts, so the land darkens as the room lights up.
- **Twin's lamps**: 0.12 s.
- **Ticket**: rises 14 px out of its steel lip, the punch goes through on press.
- **Buttons**: the conductor's pliers. A steel jaw slides over the end of the paper in 0.17 s and comes to rest round the printed ring; a press closes it and the hole goes right through to what lies underneath. The disc of paper falls out, 230 px in 0.72 s, turning edge on. While the page is busy the jaw keeps biting.
- **Door** between pages: 0.4 s, a heavy leaf with a soft end.
- **Timetable**: one sheet with five creases. A single number, 0 folded and 1 open, places every leaf; a critically damped spring moves it (10.5 s⁻¹ opening, 15 s⁻¹ closing), so it can turn back at any angle. Each hinge starts 0.115 after the one before and carries the rest of the packet with it.
- **Language**: a split-flap board. A letter falls in 0.15 s, the wave crosses the window in 0.43 s from left to right, everything is still after 0.8 s. The words underneath have already changed; one canvas draws the flaps.
- **Mist** closes over a trace in 33 s, from its edges inwards, because a trace is thinner there. A pane nobody touches gets one sweep of a sleeve after 3.4 s, 1.25 s long.
- **Wind** of the other train: the torn edge of the mist crosses the pane with its nose and leaves long rags.
- **Drops** gather under a stroke, stick for up to 1.2 s, then run at no more than 170 px/s, stretched by their speed. Every knock shortens the wait.

## Reduced motion

The train stands still, the knocks and the sway are off, stops change without a journey, papers appear without sliding. The order and the meaning stay.
