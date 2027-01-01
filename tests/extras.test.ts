import { describe, expect, it } from "vitest";
import {
  against,
  codeOf,
  cutName,
  cutOf,
  foodLines,
  foodNames,
  kindsOf,
  menuOf,
  priced,
  rulesOf,
  type Food,
  type Offer,
} from "@/lib/extras";
import { lineName, type Line } from "@/lib/seats";
import { rupees } from "@/lib/site";

const food = (id: string, price: number, more: Partial<Food> = {}): Food => ({
  id,
  name: id,
  text: "",
  kind: "",
  price,
  picture: "",
  cinemas: [],
  asked: true,
  ...more,
});
const offer = (more: Partial<Offer> = {}): Offer => ({
  id: "one",
  title: "One",
  text: "",
  picture: "",
  code: "",
  cut: "percent",
  value: 20,
  target: "tickets",
  cinemas: [],
  first: "",
  last: "",
  weekdays: [],
  least: 1,
  ...more,
});
const MENU = [food("Popcorn", 650), food("Cola", 350), food("Rolls", 480)];
const TICKETS: Line[] = [{ label: "Adults", count: 2, amount: 1600 }];
/** A Tuesday. */
const visit = { cinema: "kandy", day: "2027-01-05", people: 2 };

describe("food", () => {
  it("is on the bill when it is on the menu", () => {
    const lines = foodLines({ Cola: 2, Popcorn: 1, Gold: 1, Rolls: 0 }, MENU);
    expect(lines.map(({ label, count, amount }) => [label, count, amount])).toEqual([
      ["Popcorn", 1, 650],
      ["Cola", 2, 700],
    ]);
    expect(foodNames([...TICKETS, ...lines])).toBe("1 Popcorn, 2 Cola");
  });

  it("belongs to some cinemas or to all", () => {
    const menu = [food("a", 1), food("b", 1, { cinemas: ["kandy"] })];
    expect(menuOf(menu, "kandy")).toHaveLength(2);
    expect(menuOf(menu, "galle").map(({ id }) => id)).toEqual(["a"]);
  });

  it("stands below its heading", () => {
    const menu = ["Hot", "Cold", "Hot"].map((kind, i) => food(String(i), 1, { kind }));
    expect(kindsOf(menu).map(({ kind, foods }) => [kind, foods.length])).toEqual([
      ["Hot", 2],
      ["Cold", 1],
    ]);
  });
});

describe("an offer", () => {
  it("counts only when and where it should", () => {
    expect(against(offer({ weekdays: [2] }), visit)).toBe("");
    expect(against(offer({ weekdays: [1, 5] }), visit)).toContain("Mondays and Fridays");
    expect(against(offer({ first: "2027-01-06" }), visit)).toContain("6 January");
    expect(against(offer({ last: "2027-01-04" }), visit)).toContain("over");
    expect(against(offer({ first: visit.day, last: visit.day }), visit)).toBe("");
    expect(against(offer({ least: 4 }), visit)).toContain("4 people");
    expect(against(offer({ cinemas: ["galle"] }), visit)).toContain("another cinema");
  });

  it("never takes off more than something costs", () => {
    const lines = [...TICKETS, ...foodLines({ Cola: 1 }, MENU)];
    expect(cutOf(offer(), lines)).toBe(320);
    expect(cutOf(offer({ target: "all" }), lines)).toBe(390);
    expect(cutOf(offer({ cut: "amount", value: 500, target: "food" }), lines)).toBe(350);
    expect(cutOf(offer({ value: 300 }), lines)).toBe(1600);
    expect(cutOf(offer({ cut: "none" }), lines)).toBe(0);
  });

  it("is the one that saves most, and no other", () => {
    const small = offer({ id: "small", value: 10 });
    const large = offer({ id: "large", title: "Large", value: 50, target: "food" });
    const lines = foodLines({ Popcorn: 1 }, MENU);
    const bill = priced(TICKETS, lines, [small, large], visit);
    expect(bill.offer?.id).toBe("large");
    expect(bill.total).toBe(1600 + 325);
    expect(bill.lines.at(-1)).toMatchObject({ label: "Large", amount: -325 });
    expect(priced(TICKETS, [], [small, large], visit).offer?.id).toBe("small");
    expect(priced(TICKETS, lines, [], visit)).toEqual({
      lines: [...TICKETS, ...lines],
      total: 2250,
    });
    // The sum of the lines is what has to be paid.
    expect(bill.lines.reduce((sum, { amount }) => sum + amount, 0)).toBe(bill.total);
  });

  it("explains itself", () => {
    expect(cutName(offer())).toBe("20% off tickets");
    expect(cutName(offer({ cut: "amount", value: 1500, target: "all" }))).toBe(
      "Rs. 1,500 off",
    );
    expect(cutName(offer({ cut: "none" }))).toBe("");
    expect(
      rulesOf(
        offer({ weekdays: [0, 1], least: 4, first: "2027-01-01", last: "2027-02-01" }),
        "2027-01-05",
      ),
    ).toEqual(["Mondays and Sundays", "Until 1 February", "4 people or more"]);
    expect(rulesOf(offer({ first: "2027-02-01", last: "2027-02-14" }))).toEqual([
      "1 February to 14 February",
    ]);
  });

  it("has a code that forgives how somebody types it", () => {
    expect(codeOf(" hello-10 ")).toBe("HELLO10");
    expect(codeOf("😀")).toBe("");
  });

  it("reads well on a bill", () => {
    expect(lineName(TICKETS[0])).toBe("2 adults");
    expect(lineName({ label: "Ceylon tea", count: 1, amount: 400, kind: "food" })).toBe(
      "1 Ceylon tea",
    );
    expect(lineName({ label: "One", count: 1, amount: -5, kind: "offer" })).toBe("One");
    expect(rupees(-1320)).toBe("−Rs. 1,320");
  });
});
