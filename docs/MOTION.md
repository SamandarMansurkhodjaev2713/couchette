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

2.4 s, once per visit. On a computer the train is under way with the first paint: a short film of the same departure runs until the scene takes over at the same metre of track. The board still says 21:03. It turns to 21:04, the brakes come off, and the engine takes up the slack of its couplings: 17 cm per carriage, so nine buffers knock one after another. The end of the rail runs ahead of the engine and writes the name; the camera draws back by a constant factor per unit of time until the word fits the window. That last frame is the first frame of the site.

Any key, touch or turn of the wheel ends it: what is left goes by with a time constant of 0.05 s, without a cut. A second visit starts in the valley.

Until the scene is built a first visit sees the same picture as an image. Forty-four flakes fall across it from the first paint, moved by the compositor alone, and fade in `1.1 s` while the train pulls out. The colon of the clock on the sill goes on and off once a second; the sign does not. The picture starts 9 % closer and steps back for `7 s`. The canvas carries the same movement from the same moment, so the scene may come early or late and nothing jumps.

At rest the valley goes on living: the train crosses it at the speed its curves allow, and wood smoke climbs from the chimneys, 52 to 86 m of it, straight up for the first ten and then leaning east-south-east like all the rest. The air is the same over the whole valley, so no plume may lean its own way.

## Scroll

Whole numbers are stops. The way between two stops takes one screen of scroll, the rest of a section is a short pause. Twice the pane is steamed from edge to edge; a scroll that stops there is carried on to the nearer picture. The picture follows the scroll with a time constant of 0.16 s, in both directions.

| Between       | How                                                                                                                            | Why                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| 21:04 → 22:30 | A train on the next track goes by on its own clock, 0.75 s, never at the pace of the scroll                                    | You are on the line now, others are too                                     |
| 22:30 → 00:15 | No cut: we brake into a station                                                                                                | 1.2 m/s² is the most a sleeper forgives                                     |
| 00:15 → 03:00 | The twin leaves, the mist closes, the eye comes up to the pane; the mist opens on the viaduct                                  | Breath on glass is the only curtain a berth has                             |
| 03:00 → 05:50 | Over the roof into the mouth, lamps go by on the wet pane, the eye draws back into the compartment                             | You wake up from where you fell asleep                                      |
| 05:50 → 07:12 | The eye comes up to the pane, the sun dries it from its own place outwards, and it is the sea                                  | The one loud moment                                                         |
| 07:12 → 20:48 | Behind the last page the sun crosses over and sets, the coast and the boats light up, the lighthouse turns once in ten seconds | The day is short: half a screen of travel, then the same train leaves again |

## A jump across the night

A stop next door is rolled to. Anything further than a screen and a half is never flown through: the curtain of the compartment is pulled shut, the page moves behind it in one step, and it opens on the new hour. The sill stays, and the little train on it runs along its line to the new stop meanwhile, so there is always one thing that lives through both pictures. A hard throw of the wheel or the thumb across half the night gets the same curtain instead of a flicker of scenes; the page itself stays where the hand has put it.

- The hand holds the cloth at the rail: a critically damped spring, 17 s⁻¹ to shut it, 10 s⁻¹ to open it. The hem hangs on a second, softer one (12 rad/s, damping 0.5), so it comes later and swings past.
- The cloth keeps its length. Pulled flat it loses depth; pushed together it stands in deep narrow folds.
- It opens when the place behind it is built and the page has come to rest, not before.
- A wheel or a finger before it is shut takes the journey back: the curtain turns round from where it is.

## Things

- **Plate with advice**: comes down from the upper edge like every piece up there, 0.5 s, and goes up in 0.24 s. While it speaks of the lamp a ring leaves the switch every 1.9 s.
- **Papers** come by themselves, 0.42 s up and 0.22 s down, once the night is within a third of a screen of their stop and the hand has slowed down. Wherever the scroll rests, a paper is either whole or gone. No fades.
- **Lamp**: filament, time constant 0.09 s. The eye adapts, so the land darkens as the room lights up.
- **Twin's lamps**: 0.12 s.
- **Lamp switch**: goes into the sill in 0.36 s where there is no compartment to light, and comes out again at the window.
- **Ticket**: rises 14 px out of its steel lip, the punch goes through on press.
- **Buttons**: the conductor's pliers. A steel jaw slides over the end of the paper in 0.17 s and comes to rest round the printed ring; a press closes it and the hole goes right through to what lies underneath. The disc of paper falls out, 230 px in 0.72 s, turning edge on. While the page is busy the jaw keeps biting.
- **Door** between pages: 0.4 s, a heavy leaf with a soft end.
- **Timetable**: one sheet with five creases. A single number, 0 folded and 1 open, places every leaf; a critically damped spring moves it (12.5 s⁻¹ opening, 15 s⁻¹ closing), so it can turn back at any angle. On a phone a finger that pushes the sheet up holds the same number. Each hinge starts 0.115 after the one before and carries the rest of the packet with it.
- **Language**: a split-flap board. A letter falls in 0.15 s, the wave crosses the window in 0.43 s from left to right, everything is still after 0.8 s. The words underneath have already changed; one canvas draws the flaps.
- **Mist** closes over a trace in 33 s, from its edges inwards, because a trace is thinner there. A pane nobody touches gets one sweep of a sleeve after 3.4 s, 1.25 s long.
- **Wind** of the other train: the torn edge of the mist crosses the pane with its nose and leaves long rags.
- **Drops** gather under a stroke, stick for up to 1.2 s, then run at no more than 170 px/s, stretched by their speed. Every knock shortens the wait.

- **Tabs** are plates on a slide: they come down 6 px to a pointer and go up under a press. **Stops** on the line light a lamp on the platform. The **three windows** have a blind: pointed at it goes up a hand's breadth, chosen it is up.

## Sound

Off until somebody turns it on, remembered after that, silent within a fifth of a second when the tab is hidden. Everything is worked out in the browser, no recording is loaded. Four beds lie under each other and follow the hour: the hall of the station until the train has left it, the wheels with the speed, the wind along the window, the sea from half past six.

- **Rail joints**: two axles 2.56 m apart, then the far bogie 18 m behind, at the present speed. The same event shakes the picture.
- **Tunnel**: the outside is cut above 600 Hz and comes back after 31 ms, as in a pipe. A drawn curtain takes the top off as well.
- **Train on the next track**: a wall of air from right to left whose pitch falls, seven bogies.
- **Curtain**: one breath of wool, eleven rings that run after each other on the rod.
- **Lamp**: the spring, then the contact 34 ms later. **Punch**: the jaw, then the die 52 ms later. **Ticket**: a ratchet, a tear, the bell of the machine. **Door**: rollers, the leaf, the latch. **Mistake**: two dull knocks on a door that stays shut.
- Every blow differs from the one before by a few per cent in pitch and strength. A soft ceiling keeps the sum nine decibels under full scale.

## Reduced motion

The train stands still, the knocks and the sway are off, stops change without a journey, papers appear without sliding. The order and the meaning stay.
