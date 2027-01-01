/** Ways to get what was ordered, in the words of the admin, of the site and of the ticket. */
export const SERVING = {
  counter: {
    label: "They pick it up at the counter",
    text: "Pick it up at the counter. No need to wait in line to pay.",
    ticket: "At the counter, with this code.",
  },
  seat: {
    label: "We bring it to their seat",
    text: "We bring it to your seat. No need to wait in line.",
    ticket: "We bring it to your seat.",
  },
};

/** What visitors read about it: the words of the cinema, or ours. */
export const servingText = ({ text, way }: Site["food"]) => text || SERVING[way].text;

/** Everything about the site that the owner can change without touching code. */
export interface Site {
  name: {
    /** "Cinema 3D". Header, ticket, title of the browser. */
    name: string;
    /** Sentence below the sign in the footer. */
    line: string;
    /** Pictures, as addresses on this site. Empty: the ones of this project. */
    logo: string;
    icon: string;
  };
  search: {
    title: string;
    description: string;
    /** Shown when somebody sends a link, 1200 x 630. */
    picture: string;
  };
  contact: {
    phone: string;
    email: string;
    hours: string;
    /** One network per line: "Facebook https://…" */
    social: string;
  };
  home: {
    /** A short message above everything, for holidays or a broken projector. */
    notice: string;
    nowTitle: string;
    nowText: string;
    hallTitle: string;
    hallText: string;
    foodTitle: string;
    foodText: string;
    soonTitle: string;
    soonText: string;
    visitTitle: string;
    visitText: string;
  };
  pages: {
    /** Questions and answers: a line with the question, lines with the answer, an empty line. */
    questions: string;
    privacy: string;
    terms: string;
  };
  food: {
    /** Not every cinema sells something to eat. Switched off, nobody hears about it. */
    on: boolean;
    /** What this cinema calls it. */
    name: string;
    /** How it gets to the visitors. */
    way: keyof typeof SERVING;
    /** Above the menu when people book. */
    title: string;
    /** Below the title. Empty: what fits to the way. */
    text: string;
  };
  sales: {
    /** Visitors may reserve seats on the site and pay when they come. */
    counter: boolean;
    /** Reserved seats that nobody has paid are free again so many minutes before the film. */
    release: number;
    /** Stands below the button, for example how to get money back. */
    rules: string;
  };
  state: {
    /** Times and sold seats are made up, and every page says so. */
    sample: boolean;
  };
}

export const DEFAULTS: Site = {
  name: {
    name: "Cinema 3D",
    line: "See the screen from your seat before you book it.",
    logo: "",
    icon: "",
  },
  search: {
    title: "Cinema 3D: films, times and seats in 3D",
    description:
      "What is on, and when. Look at the screen from your seat in 3D, pick your places on your phone and bring your ticket with you.",
    picture: "",
  },
  contact: {
    phone: "",
    email: "",
    hours: "",
    social: "",
  },
  home: {
    notice: "",
    nowTitle: "Grab your seats.",
    nowText: "Pick a day, tap a time, choose where you sit.",
    hallTitle: "See your seat first.",
    hallText:
      "Every hall is here in its real size. Before you book you see the screen the way you will on the night.",
    foodTitle: "Get the popcorn.",
    foodText: "",
    soonTitle: "Save the date.",
    soonText: "",
    visitTitle: "Find us.",
    visitText: "The map takes you to the door.",
  },
  pages: {
    questions: `Which seats are the best?
The middle of the rows behind the centre of the hall. The screen fills a good part of your view there and you do not have to look up. Tap “Best” on the seat map and it finds free ones next to each other.

What is a couple box?
Two seats behind low walls of your own, at the back of the hall and higher than all other rows. A box is always sold as a whole.

Where is my ticket?
On the phone that you booked with, under “My tickets”. Show the code at the entrance.

Do I need an account?
No. If you sign in with Google, your tickets and saved films are on all your phones.

Can I change or cancel?
Please call the cinema. We need the code of your ticket.

I cannot use stairs. Can I come?
Please call the cinema before you come and ask about the way up.`,
    privacy: `This site has no advertising, and no other company counts what you do here.

## Cookies and the memory of your browser
Some things have to be kept so that the site works: your tickets, the films that you save, your cinema, and whether you are signed in.
If you say yes, we also count which films you open and how far you get when you book: time, seats, payment, ticket. For that your browser keeps a random number. It is not connected with your name, your profile or your tickets. We look at sums only, and everything is deleted after 13 months at the latest. Say no, and nothing is counted. You can change your answer at the bottom of every page under “Cookies”, and then what was counted of you is deleted.

## Your tickets
When you book, we keep the film, the seats, the snacks, the price, your name, your phone number and your email address, so that the cinema can find your ticket and reach you when something changes. After two years only the seats, the snacks and the price are left. A copy of the ticket is saved on your phone, and you can remove it there under “My tickets”.

## Your profile
You only need one if you want to. When you sign in with Google, they tell us your name, your email address and the address of your picture, and nothing else. We keep these with your tickets and the films that you save, so that they are on all your phones. You can delete your profile at any time at the bottom of its page. Without signing in, all of that stays on your phone.

## Payments
Cards and wallets are handled by PayHere. Your card number goes straight to them, and we never see it. They tell us whether the payment has worked.

## The server
Like every website, the server that sends you these pages sees your internet address for a short time.

## Trailers
A trailer comes from YouTube. Nothing is loaded from there before you tap the button. After that the rules of YouTube apply, and it can set cookies of its own.

## Links
Google Maps, WhatsApp, IMDb, YouTube and the social networks have rules of their own. They learn about you only when you tap their link.`,
    terms: `## The hall in 3D
The model follows the real hall as closely as its plan allows. Colours, light and the people in front of you will differ.

## Films and pictures
Titles, posters and stills belong to their studios and distributors. Some of the pictures and facts come from The Movie Database (TMDB). This product uses the TMDB API but is not endorsed or certified by TMDB.`,
  },
  food: {
    on: true,
    name: "Snacks & drinks",
    way: "counter",
    title: "Something to eat or drink?",
    text: "",
  },
  sales: {
    counter: true,
    release: 30,
    rules: "",
  },
  state: { sample: true },
};

/** Fills in whatever the database does not know yet. */
export function complete(stored: Partial<Record<keyof Site, object>>): Site {
  return Object.fromEntries(
    Object.entries(DEFAULTS).map(([key, value]) => [
      key,
      { ...value, ...stored[key as keyof Site] },
    ]),
  ) as unknown as Site;
}

export interface Link {
  name: string;
  href: string;
}

/** "Facebook https://…" on every line becomes a list of links. */
export const links = (text: string): Link[] =>
  text.split("\n").flatMap((line) => {
    const [, name, href] = line.trim().match(/^(.+?)[\s:]+(https:\/\/\S+)$/) ?? [];
    return name ? [{ name, href }] : [];
  });

/** Questions and answers, divided by empty lines. */
export const questions = (text: string): { question: string; answer: string }[] =>
  text
    .split(/\n\s*\n/)
    .map((part) => part.trim().split("\n"))
    .filter(([question, ...answer]) => question && answer.length)
    .map(([question, ...answer]) => ({ question, answer: answer.join("\n") }));

/** "tel:+94704732132" from however a number is written. */
export const tel = (phone: string) =>
  `tel:${phone.replace(/[^\d+]/g, "").replace(/^0(?=\d{9}$)/, "+94")}`;

/** "Rs. 1,600". What is taken off has a minus in front. */
export const rupees = (amount: number) =>
  `${amount < 0 ? "\u2212" : ""}Rs. ${String(Math.abs(amount)).replace(/\B(?=(\d{3})+$)/g, ",")}`;
