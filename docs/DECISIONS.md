# Decisions

The decisions of the first version are in the history of this file. These are the ones that count now.

## Content

1. **Only facts.** What the site says about the cinema has a source in [FACTS.md](FACTS.md). Opening hours and refund rules were not found, so they are missing instead of invented.
2. **It is a preview and says so.** The cinema has not ordered this site. There is a note on every page, the booking and the ticket say "sample", nothing is sent to a server, and single shows and the timetable are not in search results. `NEXT_PUBLIC_LIVE=1` turns that off.
3. **Films of the season, chosen for the look.** They come from the programme of the chain. Which of them run at which time is a sample.

## Phones first

4. **Two seats are chosen already.** Most people come in pairs and want the middle. Whoever agrees only taps "Continue".
5. **A tap means "here, all of us".** A finger covers three seats on a phone. The tap finds the closest seat, puts the group around it, and the touched seat is always part of it. With too little room the button says how many are missing.
6. **View, map and price fit on one screen** of 390 x 740, so nobody scrolls to see what a tap did.
7. **Bottom bar instead of a menu button.** Five places, all visible.
8. **No accounts.** Tickets are kept on the phone. For a cinema with one hall a phone number is enough.

## The hall

9. **Own renderer.** One room, one seat repeated 182 times, one lamp: the screen. A general 3D library is many times larger than what this needs.
10. **Picture first.** Every view starts as a photograph of the same scene, and phones without 3D keep it.
11. **Advice from angles.** "Best view" is calculated from the size of the screen and the way the head turns ([HALL.md](HALL.md)). It is not decoration, and it is the same number that finds the best free seats.

## Technology

12. **Pages are built ahead** and refreshed every ten minutes. The clock of the phone hides shows that have started. A page that is older than half an hour is swapped for a new one while somebody reads it, because the first visitor after a quiet night gets the version from yesterday.
13. **Times are written by hand** with the fixed offset of Sri Lanka (+5:30). A phone in another country shows the time of the cinema.
14. **Few packages.** Next.js, React and icons. Slides, sheets, tickets, QR code and calendar are small enough to write.
15. **Colours come from the pictures.** `tools/film.mjs` finds the strongest colours of poster and still, and a test makes sure that text in them can be read.
