# Cinema 3D

**Ticket office for cinemas in Sri Lanka: a site that feels like an app, the view from every seat in 3D, and an admin panel for everything on it.**

[Open the demo](https://misty-lite-cinema.vercel.app)

![Booking a seat and looking around from it, the ticket, and a hall that is drawn in the admin panel](docs/film.webp)

> **The demo runs with sample data.** Its first cinema is real, and so are the hall, address and phone number. Times and taken seats are samples, and nothing is sold. For real tickets call the cinema.

## For visitors

![Five phones: film of the day, booking window, seats, snacks and ticket](docs/phones.webp)

- **Three taps from anywhere to a seat.** "Book" opens films, days and times on every page. Two good seats are chosen already.
- **See the screen before you sit there.** The front page moves through the hall from row to row. While booking, tap a seat and look around with a finger. Every tap is one seat, so friends can also sit apart.
- **Pay the Sri Lankan way.** Cards, eZ Cash, mCash, Genie and more through PayHere, or cash at the counter.
- **Popcorn without standing in line.** Snacks and drinks go on the same bill, if the cinema sells any. Offers and codes take something off it.
- **The ticket is a QR code** on the phone and in the mail, with calendar, directions and seat plan.
- **A profile, if you like.** Sign in with Google for tickets, films you have seen and films for later on every phone. Booking works without it.
- **Trailers, cast and facts** on the page of every film.

![Choosing seats on a computer, with the view from seat E12](docs/seats.webp)

## For the cinema

![Admin panel: numbers, show times, a film, snacks and drinks](docs/admin.webp)

|                         |                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Films**               | Paste a link from IMDb, TMDB or Wikipedia, or type the name, and facts, trailer and pictures are filled in. Or write everything by hand.   |
| **Show times**          | Several times and days at once, or a copy of a whole day. Two films never overlap.                                                         |
| **Cinemas and halls**   | As many as you have, each with address, prices and a hall plan that is drawn with the mouse. Every hall gets its 3D view by itself.        |
| **Orders**              | Find and cancel them, move a show or call it off. People with an email hear about it.                                                      |
| **Sell, door and food** | Tickets at the counter, a camera that reads them at the door, and food that is handed out once.                                            |
| **Snacks and drinks**   | One switch for the whole thing. Call it what you like, say whether people pick it up or you bring it to their seats, in your own words.    |
| **Offers**              | Per cent or rupees, on tickets, food or both, for a day of the week, a group or a code.                                                    |
| **Numbers**             | How many people look at a film, choose a time, choose seats, go to pay and get tickets. Counted only after a yes, without another company. |
| **Name and texts**      | Name, logo, icon, search texts, contact, front page, questions, terms and privacy. Nothing says "Cinema 3D" if you do not want it to.      |
| **Admins**              | The owner does everything, managers run the cinema, and people at the door only sell and check.                                            |

## Start

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000, and http://localhost:3000/admin for the panel. The first person there becomes the owner. There is nothing to set up: a database inside the program keeps its files in `.data`.

**For a real cinema**, follow [GO-LIVE.md](docs/GO-LIVE.md): database, PayHere, Google, emails and film data, one after the other.

|                                     |                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------- |
| `npm run build` and `npm start`     | The finished site                                                         |
| `npm test`                          | 143 tests: seats, times, money, signatures of payments, offers, film data |
| `npm run test:browser`              | 41 tests in Chrome, from the first tap to the door (after a build)        |
| `npm run lint`, `npm run typecheck` | Style and types                                                           |
| `node tools/stills.mjs`             | Photographs the 3D hall again                                             |

The pipeline runs all of it for every change, once with the database inside the program and once on a Postgres server.

## Fast

Lighthouse for phones, production build: front page 96 for speed, film page 98, and 100 for accessibility, best practices and search on both. Nothing jumps while a page loads, and the 3D hall is 11 KB of own code.

## Where things are

|                                |                                                             |
| ------------------------------ | ----------------------------------------------------------- |
| `src/app/(site)`, `components` | The site                                                    |
| `src/app/book`, `pay`, `api`   | Seats, test payments, messages from PayHere and Google      |
| `src/app/admin`, `src/admin`   | The panel                                                   |
| `src/server`                   | Orders, payments, people and everything that needs a secret |
| `src/db`                       | Tables, and the steps that build them                       |
| `src/hall`                     | The measured hall and everything that draws it              |
| `src/lib`                      | Rules without a server: seats, prices, offers, time         |

## More

- [Go live, step by step](docs/GO-LIVE.md)
- [How the hall was measured](docs/HALL.md)
- [Where the facts about the cinema come from](docs/FACTS.md)
- [Decisions](docs/DECISIONS.md), [changes](docs/CHANGELOG.md), [pictures and fonts](docs/ASSETS.md)

Posters and stills belong to their studios and come from TMDB, which does not endorse this site. Developed by [Yasitha Dulaj](https://ydulaj.com).
