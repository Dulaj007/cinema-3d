# Cinema 3D

**A booking site for cinemas in Sri Lanka. Made for phones, with the view from every seat in 3D.**

[Open the site](https://misty-lite-cinema.vercel.app)

![Home page with the film King](docs/home.webp)

> **The site runs with sample data.** The first cinema is real, and so are its hall, address and phone number. Show times and taken seats are samples, and tickets are not valid. For real tickets call the cinema.

> Version 3 is being built: one product for every cinema, with a database, an admin panel and real payments. The [issues](https://github.com/Dulaj007/cinema-3d/issues) say what is done.

## What it does

![Four phones: film of the day, times, seats and ticket](docs/phones.webp)

- **From film to ticket in a minute.** Tap a time, look at the two seats that are chosen for you, type a name.
- **See the screen before you sit there.** The hall is measured from a photograph of the real one. Tap a seat and look around with a finger.
- **One tap moves everybody.** Say how many people come, tap where you want to be, and the group sits together. Couple boxes are sold as a whole.
- **Honest advice.** "Best view", "Close to the screen" or "From the side", calculated from the angles of each seat.
- **The ticket stays on the phone** with QR code, seat plan, calendar entry and directions. No account.
- **Every film in its own colours.** Buttons, light and seats take them from the poster.

![Choosing seats on a computer, with the view from seat E11](docs/seats.webp)

## Fast

|                         |                                                                     |
| ----------------------- | ------------------------------------------------------------------- |
| Lighthouse, phone       | Home page: 97 speed, 100 accessibility, 100 best practices, 100 SEO |
| Main picture on slow 4G | 1.4 to 2.2 seconds                                                  |
| JavaScript              | 200 KB in all, the 3D hall is 11 KB of it                           |
| Nothing jumps           | Layout shift 0 while a page loads                                   |

Measured on a computer that imitates a phone, with the production build. Pages work with a keyboard, with reduced motion and without 3D.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. There are no keys and no database.

|                                     |                                                                 |
| ----------------------------------- | --------------------------------------------------------------- |
| `npm run build` and `npm start`     | The finished site                                               |
| `npm test`                          | 44 tests for hall, seats, times and tickets                     |
| `npm run test:browser`              | Books seats in Chrome on a phone and a computer (after a build) |
| `npm run lint`, `npm run typecheck` | Style and types                                                 |
| `node tools/film.mjs`               | Pictures and colours for a new film                             |
| `node tools/stills.mjs`             | Photographs the 3D hall again                                   |

Settings are in [.env.example](.env.example).

## Where things are

|                  |                                                |
| ---------------- | ---------------------------------------------- |
| `src/data`       | Facts of the cinema, prices and films          |
| `src/hall`       | The measured hall and everything that draws it |
| `src/lib`        | Programme, choosing seats, time, tickets       |
| `src/components` | Everything you see                             |
| `src/app`        | The pages                                      |

## More

- [How the hall was measured](docs/HALL.md)
- [Where the facts come from, and what the owner has to confirm](docs/FACTS.md)
- [From preview to a real ticket office](docs/GO-LIVE.md)
- [Decisions](docs/DECISIONS.md), [changes](docs/CHANGELOG.md), [pictures and fonts](docs/ASSETS.md)

The seat numbers and prices come from the first 3D model of the hall in [LiteCinemas-3D-Booking](https://github.com/chathuka55/LiteCinemas-3D-Booking). Posters and stills belong to their studios and come from TMDB, which does not endorse this site.
