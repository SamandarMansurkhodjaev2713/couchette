# Video memory

Counted, not estimated: a script wrapped the WebGL calls that allocate storage and added up what was alive after a walk through every stop. Budget for textures: 120 MB on a computer, 60 MB on a phone.

| MB                                                   | 1440×900, density 2 | 390×844, density 3 |
| ---------------------------------------------------- | ------------------- | ------------------ |
| Trees and houses beside the line (colour, alpha)     | 24.0                | 6.0                |
| Light maps: compartment, bedding, curtain            | 13.5                | 6.3                |
| Light maps: twin carriage, lit windows of the houses | 4.5                 | 4.5                |
| Shadow of the moon over the valley                   | 55.4                | 21.6               |
| Fog on the glass                                     | 1.2                 | 3.0                |
| **Textures**                                         | **98.6**            | **41.4**           |
| Pictures the scene is drawn into                     | 51.3                | 14.8               |
| Their antialiasing and depth                         | 166.2               | 34.6               |

What keeps it there:

- Light maps are grey and are stored with one byte per texel instead of four.
- The shadow map has the proportions of the valley, 3072×2364, and is drawn once.
- Drawing density is capped at 1.5 on a computer and 1.6 on a phone, and goes down when frames get expensive.
- The phone loads its own room, its own light maps and a quarter-size sheet of trees.

The browser's own page surfaces are not included.
