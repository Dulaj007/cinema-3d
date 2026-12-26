# From preview to a real ticket office

The site is a proposal. These steps make it real.

1. **Confirm the facts** in [FACTS.md](FACTS.md) and correct [`src/data/cinema.ts`](../src/data/cinema.ts).
2. **Connect the programme.** [`src/lib/shows.ts`](../src/lib/shows.ts) makes sample times. Replace the inside of `showsOn()` with the real times and `takenSeats()` with the real seats. Lists, seat map, 3D hall and search data use nothing else.
3. **Hold and pay.** At the moment "Book" saves a sample ticket on the phone. A real one needs a server that holds the seats for some minutes, a Sri Lankan payment provider, and a ticket number that the entrance can check. The place for it is `finish()` in [`booking.tsx`](../src/components/booking/booking.tsx).
4. **Films.** `node tools/film.mjs <slug> <poster> <still>` makes the pictures and suggests a colour, [`src/data/films.ts`](../src/data/films.ts) has the texts, and `node tools/stills.mjs <slug>` shows the film in the hall. Ask the distributor for the posters: the ones in the repository come from TMDB.
5. **Switch it on.** Set `NEXT_PUBLIC_SITE_URL` to the address of the site and `NEXT_PUBLIC_LIVE=1`. Then the "Preview" notes disappear, the times are open for search engines as events, and the timetable is in the sitemap.
6. **Tell Google.** Add the site to Search Console, send `/sitemap.xml`, and put the address into the Google Business profile of the cinema.
