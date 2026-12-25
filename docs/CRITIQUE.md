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

## Round 23, nobody flies through the night

- A stop chosen on the line of the night was reached by rolling through everything in between: four scenes in a second, none of them seen. Neighbours are still rolled to. Anything further closes the curtain of the compartment, the page moves behind it in one step, and the little train on the sill makes the journey meanwhile. A test counts the places the page has been to: two.
- The first curtain was a red gradient with folds of equal width. The cloth keeps its length now, so pushed together it stands deep and narrow, pulled flat it is almost smooth; the hem hangs on its own spring and arrives later.
- A hand that turned the wheel during the journey was overruled. It wins: the curtain turns round where it is.
- The page and the hour were measured with a window whose address bar comes and goes. They are measured with the tallest state, and a phone turned on its side stays at the same minute.

## Round 24, what a hand feels

- Only the big buttons answered a press. The lamp switch gives a little under the pointer and turns past half under a finger; tabs come down on their slide and go up under a press; a stop on the line gets a lamp on its platform; the three windows raise their blind by a hand's breadth.
- On a phone the pliers stayed closed after a tap, because a phone keeps the last thing touched "pointed at". They open when the finger is lifted.
- The timetable opened in half a second and let the page roll underneath. The links are there after a quarter of a second, the night behind stands still, and on a phone the sheet goes back up with the finger that pushes it.
- The boards of the berths were the same steel as the ladder. They are mahogany under brown lacquer: flames, pores, scratches from buckles, wood bare at the edges. Rails and ladder are brass, bright where hands go, nearly black at the sides and beside the brackets, with the lamp drawn out along the tube.
- Sound was one loop with a click. There are four beds that follow the hour, and every blow differs a little from the one before.

## Round 25, a village and not crumbs

- Seen from above the houses lay on the snow like crumbs: no street, no reason to stand where they stood. There is a road through the valley now, and everything has its reason: a main street with lamps, two lanes, a church on its own green, a station with a lit platform, farms at the end of their lanes. The road is cut into the slope and the plough has left banks.
- Round lights hung over every house and made it pink. The light lies on the snow, under the lamps and in front of the doors, and dies out on the walls above.
- Nothing but the train moved. Wood smoke rises from a third of the chimneys and leans the same way everywhere, with its shadow on the snow.
- The first picture had an empty hill behind the engine. A farmhouse stands on it with two storeys of windows.

## Round 26, somebody has bought a berth

- After the ticket was printed the site went on selling it. Now the board of the train carries a reservation card with the name, carriage and berth, the ticket on the sill is punched, the timetable and the last paper show it, the night is marked in the table and the morning says good morning by name. It stays after a reload and in the other language, and the counter offers to change it or to start again.
- On a tablet held upright the word was small and the board covered its last row; the scene comes nearer and stands higher. On a phone lying on its side the board is one line along the sill, so that the picture keeps its height.

## Round 27, black squares

Black steps the size of a fist lay over the valley and over the compartment. One pixel that is not a number is enough: the glow reads the scene at an eighth to a sixty-fourth of its size, and there such a pixel is a square. The sources were found by drawing the page with each program left out in turn and by asking the graphics chip what it makes of each formula.

| Where                           | Formula                                                                  | What went in                                                                                                              | What came out                                    |
| ------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Smoke over the village chimneys | `pow(1. - t, 1.25)`                                                      | `t` is interpolated along the plume; at its upper edge antialiasing takes it a little past 1, and the base turns negative | not a number, 567 pixels in the first picture    |
| Brass rails and ladder          | `pow(nc, mix(520., 60., rough * 2.))`, the lamp drawn out along the tube | worn brass has a roughness of 0.65, `mix` runs on past its end and the exponent is −78; away from the lamp the base is 0  | infinity; times a lamp that is off, not a number |

Both are repaired where they were made: `t` is clamped, the mix ends at 60. Four more powers of `1 - cos` and two normalisations that could meet a zero vector were closed the same way, though none of them had failed. Behind that stands a net: every shader writes its light through one function that compares the bits of the number, because a compiler may take `isnan()` for always false. Checked at 25 places of the page on a computer and on a phone: none left. With the two old formulas put back, the same check fails at five places out of nine.

What let it through: the storyboard of that evening already showed the squares, and it was read for its timing. Every sheet is now looked at for what is wrong in it before anything else is started.

## Round 28, the wait and the end

- For two seconds a first visit looked at a photograph while the valley was being built. It snows on it now from the first paint, both clocks show 21:03 and count the seconds with their colon, and the train leaves nine tenths of a second earlier. The snow belongs to the page and not to the scene, so nothing the scene is busy with can hold it up.
- The sill said 21:04 while the board still said 21:03. One clock, twice.
- The last page was a fifth of a screen of travel long and its heading was cut on a tablet. It stays on the sill now for more than half a screen, and the day goes by behind it: the sun crosses over and sets, the coast lights up, boats come out and the lighthouse turns. At 20:48 the row "from Trieste" lights up. The same train, from the other end of the night.
- After the purchase the last paper still asked who was travelling. It names the berth.
- In Russian, lines ended on "с", "в" and "и", and "24" stood on another line than its "€". Texts are set by a small compositor now.
- At 768 wide the six hours ran into each other; at 550 high the clock was cut by the sill; on a phone lying on its side the punch stood on the price.

## Round 29, strangers at the window

The site was handed to people who had never seen it, and to a script that presses everything.

- Nobody was told that the pane can be wiped or that the lamp is a switch. A small enamel plate says it, the kind that is screwed under a carriage window. It names one thing at a time, does it itself when pressed, and is gone for good after the first success. The cursor is a hand over the wet glass, and the words beside the lamp say what a press will do.
- The hand and its streak did not meet: a point was measured against the window, though the picture ends at the sill, so near the lower edge the glass came clear some 80 pixels above the finger. It is measured against the picture now.
- People pressed the three lit windows of the other train and nothing happened. The windows are the choice.
- Back from the counter led to a stop visited long before, because its name was still in the address. Every entry of the history keeps its own place, and a stop leaves no name behind.
- Whoever scrolled before the scene was built saw the engine at 21:03 and a clock at 22:30. The picture of each stop is there ahead of the scene and follows the clock; after ten seconds nobody waits for the scene any more.
- The same fault a second later: the valley was there, the compartment was not yet, and a fast visitor saw the letters in the snow under a clock at 05:50. A stop whose place is not built is shown as its still, and the scene comes in on the right minute.
- The other language has another address, and files named relative to the old one were then looked for outside the site. Every address is written out in full, and going back from English to Russian turns the board as well.
- The still came to rest within a second and then nothing moved but a colon, and that one blinked in the big sign, where "21 03" reads as a misprint. The picture now takes one slow step back that the still begins and the scene finishes, there is more snow and it falls faster, and only the clock on the sill counts seconds. A dash over the last figure of the sign was the 4 showing from under the 3.
- For a quarter of a second the window was black. A forty-eight pixel copy of the first picture is written into the page itself and painted together with the text.
- The timetable ended across the middle of "Trieste 07:12" and looked broken. The ledge is cleared while the sheet is open, and a page of text goes dark behind it.
- In Safari the open timetable was five blank leaves: the browser painted the back of the paper over the print. The sheet works out by itself now which side is up. The frames of an earlier round had shown it and were read for something else.
- The door between two pages took 0.42 s to shut before the browser was even told to leave: an impatient hand scrolled on and did it on the wrong page. It shuts in 0.24 s, and the next page is asked for as soon as the hand is on the link.
- Between daybreak and the sea a whole screen passed without a word. The paper comes up after half of that.
- The first picture stood still. It comes to rest while the scene is on its way, and ends exactly where the scene begins.
- The heading about dinner stuck out of its card between 1400 and 1500 pixels; small print on the sill and in the cards was small on a large window. It grows with the window now.
- Paid twice when pressed twice; an address that was typed and then lost; a printed ticket with no way back to the train; a press on the page one is on already loaded it again. All four are gone.

## Round 30, a stranger with a list

- 1512×830: until the scene was ready the snow flew and the train stood still. Five seconds of the departure are filmed from the scene itself, metre by metre; the film starts with the page and the scene goes on from the metre the film has reached.
- The scene began with a wider picture than the still it replaced. It begins with the same crop now and lets go of it on the way up.
- Quick scroll on the Russian page: the still of the compartment said WIPE. The still has the word of its own language.
- The lamp switch did nothing over the valley, on the viaduct and by the sea. It goes into the sill there and the clock takes its place.
- 320×640: “нет мест” was cut in the table of nights. It stands in two lines, and the table has narrower margins.
- The price on the ticket lost its last sign with a sleeper for two. The ticket uses the short name, and a night without room shows no price.
- A lost page lost its text and its way back after a purchase, and on every low window. The rule belonged to the first page only.
- A night without room was named under the three kinds of place, with a price under it. It is named under the date and again at the button that does not press, and no price stands there.
- The menu promised to ask about allergies and nobody asked. There is a line for it, and it is printed on the ticket.
- A slip in an address was answered as if nothing had been typed.
- The whole night was downloaded before the first live frame. Only the valley is now; everything behind it is asked for when the train is under way, and unpacked when it has arrived. The train itself went from 505 to 312 KB on the line: three millimetres are fine enough from forty metres.
- One frame in twenty came late on the way down. Everything outside the window is drawn with two samples an edge instead of four, because there is always wet glass before it, and the picture gives way earlier when frames are missed.
- While this was being mended the empty error lines came up as red boxes. A test caught it before anybody saw them.

## Who looked, and what it changed

- **Art director.** One frame without the logo must still be ours: the window of the twin at a quarter past midnight is. The first frame was not until the village got its streets.
- **Product designer.** A visitor wants a berth on a night: from any stop it is one press on the sill. What stood in the way was a shop that forgot its customer.
- **Psychologist.** The curiosity is in the steamed pane, the reward is the berth with your name on the board. The tired moment was the end, and now the day goes by there.
- **Information architect.** After the timetable, the language, a reload and a turn of the phone the minute of the night is the same.
- **Interface and system.** One slide for every tab and one press for every button; the hole in the ticket sits where the ring is drawn, at every size.
- **Motion.** The curtain, the lamp switch and the timetable are springs and can be turned round half way.
- **Three dimensions.** Mahogany, brass, wool and glass were made for the distance at which they are seen. The trees beside the line are still cards.
- **Editor.** No sentence here would fit another site, apart from the labels of the form.
- **Accessibility.** The line of the night is a list of links, papers come up for the keyboard, and with reduced motion the train stands and nothing is missing.
- **Frontend architect.** The whole village, lamps and smoke included, is four draw calls. The snow costs the main thread nothing.
- **Acceptance.** Found the black squares, the clock that lost its colon on a phone, and the berth sold twice.

## Still weak

- Trees beside the line are cards with depth, not models: seen from the side they would be thin. The window never shows them so.
- The twin's bedding is simple and its light is a bake with one lamp.
- The site has not been run on a real phone.
