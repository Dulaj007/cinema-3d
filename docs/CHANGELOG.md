# Changelog

## 3.1: simpler for visitors

- **A menu that says what it is.** Movies, Showtimes and My tickets. Everything else is one step further, in the footer.
- **The booking window shows everything.** The whole week in one strip, all films of the day below each other, nothing hidden behind an edge. "Show all movies" stays on the chosen day.
- **Seats anywhere.** Every tap is one seat, together or apart.
- **Snacks are optional.** One switch takes them off the site, the booking and the panel. The cinema chooses the name, the question while booking, what is asked about, and whether people pick it up or get it at their seat, with a message of its own.
- **Look around the hall.** The front page has the real hall in 3D next to its plan, and moves from the front row to the couple boxes until somebody takes over. Four still pictures are gone.
- **A footer with hills** that end nowhere, and a name that can be read.

## 3.0: a product for every cinema

- **A new name.** Misty Lite Cinema is now Cinema 3D. Name, logo, icon, texts and everything for search engines are changed in the admin panel.
- **A database.** Postgres, or one inside the program for the first steps. Tables build themselves. The demo on Vercel runs without one and forgets what it is told.
- **An admin panel** for films, times, cinemas, halls, prices, food, offers, orders, texts and admins, with three roles and a list of who did what.
- **Films from a link.** IMDb, TMDB, Wikipedia or a name fill in the form.
- **Several cinemas**, each with its halls. A hall is drawn with the mouse and has its 3D view at once.
- **Real tickets and real payments.** Seats are held while somebody pays. PayHere for cards and wallets, or cash at the counter. Nobody can buy a seat twice, and a payment that comes too late is given back.
- **The counter and the door.** Selling, printing, reading QR codes with the camera, and handing out food.
- **Food and offers** with a page, on the bill and on the ticket. All pictures are our own models.
- **Profiles** with Google: tickets, films for later, films that were seen, purchases. Or everything stays on the phone.
- **Cookies and numbers.** One fair question, and then the cinema sees how far people get on the way to a ticket. No other company is involved.
- **The phone feels like an app.** Booking from every page in one window, a booking button that stays on film pages, and a place on the home screen.
- **Film pages** with trailer, cast, facts and sharing.
- **Checks.** 142 unit tests and 39 tests in Chrome, with the database inside the program and on a Postgres server.

## 2.0: one real hall, made for phones

- **The facts are real.** One hall in Nawalapitiya with its real address, phone, equipment and prices. The three halls, offers, member card, accounts and events of the first version are gone, because the cinema does not have them. Sources and open questions: [FACTS.md](FACTS.md).
- **The hall is measured.** Rows, couple boxes and screen come from a photograph of the hall. The first row is 6.6 m from the screen and no longer inside it. How: [HALL.md](HALL.md).
- **The 3D hall is drawn by 11 KB of own code** and needs no library and no model file. Before: three.js, React Three Fiber, drei and a 2 MB model. It works on phones without an extra tap, and computers without a graphics card keep the photograph.
- **Booking takes two taps and a name.** Two good seats are chosen from the start, one tap moves the whole group, and the view follows. The ticket has a QR code and stays on the phone, with calendar, sharing and directions.
- **New design.** Night in the hill country: plum seats, a warm sun behind mist, ticket stubs as buttons, and every film brings its own colour. A bar at the bottom of the phone leads everywhere.
- **Nine films of the season** with posters, stills and texts of our own.
- **Times are never from yesterday.** Pages are prepared, and a page that got old, on the server or in an open tab, is replaced by itself.
- **Search engines** get the facts of the cinema and the films, a preview picture for every film, a manifest and icons. Sample times are kept out of search results.
- **Checks.** 44 unit tests, 9 tests that use the site in Chrome, and a pipeline that runs them for every change.
- Lighthouse for phones, production build: home page 97 for speed and 100 for accessibility, best practices and SEO.

## Seat booking, halls C1–C3, new brand (v3)

- **Seat picking**: `/book/[showtimeId]`.
  - A 2D seat map works on every hall. Couple boxes are picked as a pair, with a Full/Half choice per seat and a running total.
  - C1 adds a live 3D hall: the camera flies to your seat and the screen shows the film.
  - Mobile seat map fits the screen and has a Zoom toggle.
- **Checkout review** at `/book/[id]/checkout`: seats are validated server-side; payment is coming later.
- **Halls**: C1 Standard (3D view), C2 Dolby Atmos, C3 IMAX. VIP removed. Five shows per hall per day.
- **Movies**: 4 new now-showing titles, all with placeholder posters and details:
  - The Hunger Games: Sunrise on the Reaping
  - Narnia: The Magician's Nephew
  - Hexed
  - Street Fighter
- **Hero**:
  - New stills for Dune, Doom (green smoke), Peaky Blinders, Mother Mary (text removed) and Project Hail Mary.
  - Every slide is full-bleed with its poster beside the copy: poster then text, or text then poster on right-aligned slides like Mother Mary.
  - Dunesday fans out the Dune and Avengers posters.
- **Book early**: Dune: Part Three and Avengers: Doomsday have opening-week shows on sale now (IMAX plus C2 evenings from 18 Dec). Every hero button now books: "Book Early" with a "First show" link on coming-soon slides. Movie pages show an "Opening week" schedule, the "Save the date" cards get "Book early", and `/events/dunesday` sells both films' opening weekend.
- **Home "Now showing"**: a big poster grid (2/3/4 columns), day pills, and time pills under each poster that go straight to seats. Every poster carries a "Book now" tag.
- **Coming soon**: "Save the date." cards with the film's still, a calendar date tile, "N days to go", and Details and Add to calendar buttons.
- **Our halls (home)**: rebuilt as a showroom. A big crossfading hall photo and large C1/C2/C3 tabs that advance on their own. Each hall shows its seats, lowest price and features, with a button to book its next show ("Pick a seat in 3D" for C1).
- **Members section**: "Members get more." replaces "Your seat is waiting." A tilted glossy member card with sample notifications floating around it, four perks below, and a "Join free" button.
- **3D seat view**:
  - Large sticky panel on desktop and a full-screen mode.
  - Constant horizontal field of view, so the whole screen is always in frame.
  - Distance to screen and off-centre angle for each seat.
- **Responsive**: no horizontal overflow at 390, 768, 1024 or 1440 px on home, movies, movie, booking, schedule and screens. Nav links show from 1024px.
- **Movie pages**:
  - Backdrop banner, Book tickets and trailer buttons.
  - The week's showtimes for that film, one row per day.
  - Story and credits.
- **Brand**: new SVG mark and "Misty Lite / CINEMA" lockup, new favicon.
- **Nav**: floating glass capsule that hides on scroll, sliding hover highlight, "Book tickets" CTA, sign-in icon. The mobile menu shows address and hours.
- **Footer**: rebuilt with newsletter and Visit-us cards, link columns and a giant wordmark.
- **Screenshots**: current ones are in `docs/images/` (shown in the README).

## Home page redesign (v2)

- New visual language: monochrome, Inter only, white pill buttons, per-movie accent glows. Gold and Oswald removed.
- Hero showcase: auto-advancing slides (event + featured movies), Ken Burns imagery, staggered text entrance, progress segments with pause, swipe/keyboard, "Up next" card, one-tap "Next show" booking link.
- Now Showing: "Pick a day. Tap a time. You're in." Day pills plus always-visible showtime pills on every card; hover "Book" button removed.
- Experiences: "Choose your screen." row of four screen cards (swipeable on phones).
- Removed after review: the scroll-lit statement, the scaling "See it bigger" image, the sticky format story and the seat legend under Now Showing. Section spacing tightened.
- Coming Soon: countdown cards with blurred-poster ambience.
- Offers: bento grid with oversized numbers.
- Final CTA with parallax seats image and "shows left today".
- Mobile Get Tickets bar; mobile full-screen menu.
- Nav: transparent over the hero, frosted glass on scroll.
- Inner pages, footer, schedule and cards restyled to match.
- Data: `Movie.accentColor`, `Movie.isFeatured`, `FeaturedEvent.subtitle`, `FeaturedEvent.accentColor`; queries `getHeroSlides`, `getNextShowtime`, `getShowsLeftToday`.
- Removed `embla-carousel-react`.
- Lighthouse (mobile, production build): Performance 100, Accessibility 100, Best Practices 100, SEO 100 (LCP 0.9 s, CLS 0.015, TBT 60 ms).
- Screenshots: taken locally during review (not in the repo).

## Phase 1: Foundation + Landing page

- Next.js 16 + TypeScript strict + Tailwind v4 tokens, Oswald/Inter via next/font.
- Shared components, `/dev/ui` gallery (noindex).
- Typed seed fixtures + `server/queries` mirroring the Prisma shapes.
- Landing: hero (crossfade, trailer modal), seats band, sticky/scroll-spy nav, movies carousel, schedule with URL-synced dates and format filters, screen types, offers, footer.
- Placeholder routes: movies, movies/[slug], schedule, screens(/[slug]), offers(/[slug]), events/[slug], book/[showtimeId], login, help pages.
- Lighthouse (mobile): Performance 96, Accessibility 100, SEO 100, Best Practices 100.
