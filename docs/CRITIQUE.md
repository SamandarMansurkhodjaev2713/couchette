# Critique

One line per finding: what was wrong and where, what was done, how it was checked. Frames were taken in a real browser at the stops of the night.

## Round 1, first frames of the whole path

- 03:00: the parapet of the viaduct was drawn as one straight strip across the whole bend. The stone is now built slice by slice along the curve. Checked from six cameras.
- 22:30: far mountains stood as vertical teeth. Crests are rounded, the ranges are longer and lower. Checked in the window at 1440×900.
- 21:04: rails faded into the snow and the village had no light. Darker ballast, lit windows, warm light on the snow. Checked at 1440×900 and 390×844.

## Round 2, the compartment

- 22:30: black squares on the blanket. The light map cut the cloth into hundreds of scraps; it is now unfolded as one flat sheet. Checked in the map itself and at 1.5× density.
- 22:30: the guard rail was thick and crossed the picture. 19 mm tube, 45 cm long, moved towards the window.
- Fabrics were flat colour. Twill, linen and a raised nap are drawn at thread size and fade before they shimmer.

## Round 3, the twin and the tunnel

- 00:15: the twin was too far, dark and dotted along the window frames. It stands 2.3 m away, all three windows fit into ours, the outside picture is antialiased. Checked with each of the three choices.
- 03:51: the portal was large even blocks with one gradient. Courses of uneven height, soot over the crown, icicles, snow on ledges, light only from the lamp and the engine.
- 04:10: the camera passed the end of the bore and saw bare rock. The move stops inside the mountain.

## Round 4, the sea and the small sizes

- 07:12: the beach took a quarter of the finale. The line now runs on the edge of the water; the sky is colder above, the water greener.
- 1200×550: names of the stops ran under the ticket. Times stay, names appear from 1360 px.
- 320×640: the last column of the price table stuck out of the paper. The heading wraps.
- 390×844: the third line of the word was behind the board. The camera stands higher on the phone.

## Round 5, light and speed

- Lamp on: the pane still showed the land. The room is brighter, the eye adapts, two panes reflect 16 % at a right angle and more at a slant.
- Lamp on: wool shone like plastic. Cloth no longer mirrors the bulb.
- First scroll froze for three seconds while shaders were built. Every scene is now compiled and drawn once in advance; the longest frame fell from 3023 ms to 67 ms.

## Round 6, the light maps

- 22:30 with the lamp on: the blanket was covered in flecks and the right pillow in stripes. Every light map was read upside down, and the lower skin of the pillows repeated the upper one. Both fixed, the compartment baked again. Checked by drawing each part of the light on its own.
- The same frame: a woven stripe spread into a grey patch over the fold. Removed.
- Light maps used four channels for one value and the shadow map was a square of 4096. Textures now take 98.6 MB on a computer and 41.4 MB on a phone, see [MEMORY.md](MEMORY.md).

## Round 7, the pages nobody had looked at

- Lost page in Russian on a phone: the longest word pushed the board past the right edge. The size now follows that word. Checked at 320, 360 and 390 px.
- Timetable in Russian on a phone: "Fold it away" and the sound switch were cut off. The switch has its own row. A test now covers both.
- Booking, after the ticket is printed: on a low screen the page heading pushed the ticket under the ledge. The heading stays for screen readers only.

## Still weak

- Trees and bushes are flat cards. At 22:30 a near spruce can show it.
- The viaduct has no fine geometry; up close all relief is in the shading.
- The twin's bedding is simple and its light is a bake with one lamp.
