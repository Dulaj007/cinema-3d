# Decisions

The decisions of the first versions are in the history of this file. These are the ones that count now.

## The product

1. **One site is one owner.** An owner can have many cinemas on a site. Another owner gets a site of their own, with a database of its own. Nobody has to trust that two businesses are kept apart inside one database.
2. **Everything a cinema changes is in the admin panel**, and nothing in the code names a cinema. The samples are data as well, and go away with one button.
3. **Secrets are not in the panel.** Keys are settings of the server. The panel only says whether something is connected, so a stolen admin password does not open the PayHere account.
4. **The demo says that it is one.** There is a note on every page, tickets say "sample", and single shows are not in search results until real times are in.
5. **No ticket prices on the front page.** They are where somebody chooses a seat.

## Money

6. **The server counts.** The phone sends seats, food and a code, never an amount. What a seat costs is decided when the order is made, and stays.
7. **A seat belongs to one order.** The database refuses a second one, so it does not matter how many servers run or how fast two people tap.
8. **Only PayHere says that something is paid**, with a signed message from server to server. What the browser says on the way back is a greeting. A payment for an order that is over goes to the admin, who pays it back.
9. **Whole rupees.** Cinemas do not use cents, and whole numbers do not round.

## People

10. **Booking needs no account.** A name and a number are enough. A profile is for people who want their tickets on every phone.
11. **Yes and no weigh the same.** Two equal buttons, and nothing is counted before a yes. The number of a visitor is random and never meets a name.
12. **Own numbers instead of a big service.** Five steps per film answer the question of a cinema: where do they stop?
13. **Cancelling at the cinema, not on the site.** The rules for money back differ from cinema to cinema, so a person decides.

## Phones first

14. **Two seats are chosen already.** Most people come in pairs and want the middle. Whoever agrees only taps "Continue".
15. **A tap means "here, all of us".** A finger covers three seats on a phone. The tap finds the closest seat, puts the group around it, and the touched seat is always part of it. With too little room the button says how many are missing.
16. **View, map and price fit on one screen** of 390 x 740, so nobody scrolls to see what a tap did.
17. **Bottom bar instead of a menu button.** Five places, all visible. Booking is a window over the page and not a place, so nobody loses where they were.

## The hall

18. **Own renderer.** One room, one seat repeated some hundred times, one lamp: the screen. A general 3D library is many times larger than what this needs.
19. **Picture first.** Every view starts as a photograph of the same scene, and phones without 3D keep it.
20. **Advice from angles.** "Best view" is calculated from the size of the screen and the way the head turns ([HALL.md](HALL.md)). It is not decoration, and it is the same number that finds the best free seats.

## Technology

21. **Pages are built ahead** and refreshed every ten minutes, and right after a change in the admin panel. The clock of the phone hides shows that have started. A page that is older than half an hour is swapped for a new one while somebody reads it, because the first visitor after a quiet night gets the version from yesterday.
22. **Times are written by hand** with the fixed offset of Sri Lanka (+5:30). A phone in another country shows the time of the cinema.
23. **Few packages.** Next.js, React, a way to the database, pictures and icons. Slides, sheets, tickets, charts and calendar are small enough to write.
24. **Film data only from places that are made for programs.** IMDb does not allow programs to read its pages, so the number in a link is looked up at TMDB or Wikidata.
