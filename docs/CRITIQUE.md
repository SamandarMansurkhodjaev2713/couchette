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

## Round 8, material and light: the viaduct

- 03:00: faceted vaults, courses broken into dashes, a parapet like a ribbon. The bridge is now laid stone by stone: voussoirs long and short by turns, stepped piers, coping slabs, refuges; the moon rakes the wall and the shadows are real. Checked at 1.5× density in three crops.
- The same frame: the arch stones were black on one side of the bridge. Their faces were wound for the other side.
- Red and green sparks ran along the carriages. Brightness of a single pixel is held, colours no longer leave their range, only the last carriage carries red lamps.
- The first cure for the rock made it a zebra: every bed held snow. Ledges are now torn and rare, and the grain of lying snow no longer runs down a steep face as hatching.

## Round 9, the same frame looked at once more

- 03:00: after the paint of the engine was mended, most carriage windows went dark. An uncut inner shell stands two millimetres in front of the glass and had become visible. It is culled again. Without the windows the frame lost its reason, so it is now looked at first.

## Round 10, trees beside the line

- 22:30: a near spruce was a flat herringbone. Every tree and house carries its own normals and depth, the light slides over it and near boughs move against far ones.
- 05:50 and 07:12: bushes hung over the sea. Plants stay on the strip of ground.

## Round 11, motion

- Language reloaded the page for 616 ms. It is a split-flap board now, the train keeps rolling and the form keeps its entries.
- The first version of the board left halves of old words where the new line was shorter. An old line and its successor now share one row of flaps.
- Buttons answered a press with a colour. They are punched by the conductor's pliers, and the disc of paper falls out.

## Round 12, typography and order

- Timetable: "Compartments" broke its last letter onto a second line. Checked in both languages at 1440 and 390 px.
- Timetable: the five leaves ran 21:04, 00:15, 03:00, 22:30, 07:12. A timetable is read in order of time, and now it can be.
- Timetable on a phone: a strip of the page showed under the last leaf. The sheet covers the screen.

## Round 13, a visitor who switches

- After the language had changed the browser asked for the icon at an address that does not exist. File names are fixed before the address changes; a test asks for the icon too.

## Round 14, art direction: a strip of twenty frames down the page

- 06:33: a black screen in the last tunnel, and one could stop there. Lamps now pass on the wet stone, then daylight creeps along it until it is the sea. Checked at nine places of the scroll.
- 04:03: the camera went through the mouth of the tunnel and saw the back of the mountain. It follows the roof of the train into a round brick mouth and ends there.
- 22:07 and 00:51: papers stood cut in half by the ledge. They come and go on their own clock and are always whole.
- Pairs of equal frames at three stops: the pauses were longer than the scenes. They are a third shorter.

## Round 15, material: the cliff

- The rock had long torn stripes instead of ledges. Shelves are now cut into the ground itself every fourteen metres and snow lies on them.
- First try: the edge of the snow followed the net of the ground and looked like torn paper. The edge is drawn per pixel. Far rock is darker and quieter.
- Second try: every shelf was white and the face read as a pattern. Half of them are bare now.

## Round 16, a buyer reads everything

- The first board said you get on after dinner, the second stop sells dinner on board. The seat page put the lights out at 23:00, the timetable at 00:15. Both agree now.
- Two of the three windows of the twin were so dim that they did not look for sale. All three are lit, the chosen one brighter.
- Times and names of the stops shared one narrow line. The time stands above the name, both larger.

## Round 17, the one moment worth showing

- The wiping was there and nobody noticed: the mist was so thin that there was nothing to wipe. The pane is steamed from edge to edge now, and somebody has written on it with a finger.
- A streak used to stay for good. It closes in half a minute, so there is a reason to wipe again.
- Two black fades and a last dark tunnel broke the night into slides. The mist is the only curtain: it closes at the pane and opens somewhere else.
- The sea came as a flash with a paper on top. The sun dries the pane from its own place, and for a third of a scroll there is nothing but water.

## Round 18, the same night on a phone

- Every screen was a picture with a board over its lower half. The pane is as wide as the screen, and three of the six stops show the picture alone before the paper comes.
- The thumb left one dot: the browser took the finger for a scroll. Sideways belongs to the hand now, up and down to the page.
- The sun was outside the frame at the best moment. The phone looks nine degrees to the right of where the desktop looks.
- The sill took a fifth of the screen in two rows. It is one row, and the line of the night runs along its edge.
- The word was two letters too wide for the narrow pane, and came back in the morning where nobody had written it.

## Round 19, a slow connection

- Four equal frames of a carriage from the side: the compartment had not arrived and the page waited at the ugliest end of the zoom. The compartment no longer waits for the mountain; whoever is still faster keeps the name in the snow and gets the change under a passing train.
- That train was two beige rectangles when the scroll stopped on it. It has curtains, berths and steel lips round its windows.

## Round 20, the graphics card goes away

- A strip of twenty frames came out white: the computer had been asleep and the browser had lost the scene. The page stood there with an empty hole and a broken picture in its corner. The still frames step in at once now and a new scene is built when somebody looks again. There is a test for it.
- The smallest drops near a lamp were single pixels and turned into crosses. They are fainter.

## Round 21, what a finger clears

- The wiped place was hardly cleaner than the steam around it. The film is milkier now, the water is really gone from under the hand and the eye opens a little where the milk is.
- On the phone the pane showed mostly bright snow, and steam in front of snow is white on white. The head lies lower on the pillow: the village stands in the middle, above it is only night. The word on the glass is twice as tall and in reach of a thumb.
- The train between the valley and the compartment moved with the scroll, so a hand that stopped left a flat green wall with frozen windows on the screen. It runs on its own clock now, three quarters of a second, and is drawn the way an eye sees it: a headlamp, ribbons of light, thrown snow.
- Snow on the cliff had torn white edges like a picture that did not finish loading. A ledge has a round lip over the drop and thins out towards the wall along the beds of the rock; the snow has a thickness and its own light and dark.
- The table on the phone ended in the middle of a row and now closes with its last line. On the computer the morning paper stood next to the same button on the sill: the ticket leaves the sill when the paper comes.
- On a screen 320 pixels wide the button read “Buy a t…”. It fits.
- Every shadow map carried a colour picture nobody looks at. They hold depth only.

## Round 22, the phone between the first screen and the sea

- The arrival cut the name into “ou / ch” for the first two seconds. A phone now begins above the whole name and a light runs along its letters.
- The steam was the same grey-blue as the night behind it. There is a night light in the room now, more lamps go past, the villages burn brighter, and the letters are darker than the milk around them.
- The snow edges on the cliff had teeth of equal size: the net of the ground showed through. The net is finer there.
- Five screens of morning looked like one. The sun really rises: under the horizon at five, on the water at ten to six, high at the sea; and the stop is a third shorter. So is the one with the three windows.
- “Sleeper for two” broke the head of the table on the phone into two lines. It says “Sleeper” there.
- The steel clip under the ticket looked like an empty white bar on the phone. It is gone.

## Still weak

- Trees beside the line are cards with depth, not models: seen from the side they would be thin. The window never shows them so.
- The twin's bedding is simple and its light is a bake with one lamp.
- The site has not been run on a real phone.
