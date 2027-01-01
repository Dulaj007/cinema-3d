# How the hall was measured

The first version showed the hall as if the front row sat inside the screen: its eyes were 3.9 m away from a screen that was almost as wide as the hall. The new hall in [`src/hall/layout.ts`](../src/hall/layout.ts) is measured.

The source is one photograph of the hall on litecinemas.lk, taken from the back with a 16 mm lens. The photograph itself is not in this repository.

1. **Scale.** The ceiling has square tiles, and ceiling tiles have a standard size of 61 cm. Their lines give the position of the camera, the way it points, and metres.
2. **Seats.** Every backrest has its number on the rear. 60 of these numbers were marked in the photograph. The distance between seats, between rows and the height of every row were changed until the calculated positions met the marked ones. The average miss is 5.5 pixels in a picture that is 1,600 pixels wide.
3. **Couple boxes.** The walls between the boxes and both floors were solved in the same way.
4. **Screen.** Its four corners and the bend of its upper edge give size, height and curve.

Then the 3D hall was photographed from the same place with the same lens. Both pictures match.

|               |                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------- |
| Screen        | 11.7 x 5.06 m, lower edge 1.7 m above the floor, middle 0.6 m further back than the edges |
| Hall          | 13.3 m between the walls, ceiling at 7.6 m                                                |
| Seats         | 56 cm from seat to seat, 1.05 m from row to row, every row 7 cm higher                    |
| First row (K) | eyes 6.6 m from the edges of the screen                                                   |
| Couple boxes  | 1.57 m wide, walls 0.94 m high                                                            |

The numbers come from one photograph, so a few per cent of error are likely. A tape measure for the width of the screen and the distance to row K would settle it: change `SCREEN` and `FIRST_ROW`, and map, 3D hall and seat advice follow.

## What a seat is worth

`viewFrom()` works with angles only: how much of the view the screen fills (40 to 55 degrees is comfortable), how far the head goes up for the upper edge, and how far the seat is off the middle.

| Seat            | To the middle of the screen | Screen fills | Head goes up | Advice              |
| --------------- | --------------------------- | ------------ | ------------ | ------------------- |
| K12, first row  | 7.9 m                       | 82°          | 38°          | Close to the screen |
| H12             | 10.8 m                      | 61°          | 27°          | Good view           |
| F12, middle     | 12.8 m                      | 52°          | 23°          | Best view           |
| F1, at the wall | 14.2 m                      | 44°          | 21°          | From the side       |
| C12, last row   | 15.9 m                      | 42°          | 18°          | Best view           |
| B9, couple box  | 17.6 m                      | 38°          | 14°          | Best view           |

## How it is drawn

There is no model file and no 3D library. [`room.ts`](../src/hall/room.ts) builds walls, seats and people from the measurements, [`shader.ts`](../src/hall/shader.ts) lights them with the film on the screen, and [`renderer.ts`](../src/hall/renderer.ts) moves the camera. Together that is about 11 KB for the visitor. The first version loaded a library and a 2 MB model.

- A picture of the same view is there at once. The live hall takes over when it is ready, and the picture stays on devices without 3D.
- It draws only when something changes, so a phone stays cool.
- It starts in small pieces, measures how long one picture takes, and lowers its resolution when a phone cannot keep up. On a computer without a graphics card the photograph stays.

After a change of the hall or of a film, run `node tools/stills.mjs` to photograph the hall again.

## Halls that somebody draws

The admin panel has a plan where seats, couple boxes and aisles are drawn with the mouse. [`plan.ts`](../src/hall/plan.ts) turns it into the same kind of layout with sensible distances, so map, seat advice and 3D view work at once. A hall that is measured from a photograph is only more exact.
