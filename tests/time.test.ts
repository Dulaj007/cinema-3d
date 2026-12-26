import { describe, expect, it } from "vitest";
import {
  addDays,
  clock,
  dayAt,
  dayName,
  isDay,
  length,
  moment,
  monthDay,
  weekday,
} from "@/lib/time";

const from = "2026-12-20";

describe("time", () => {
  it("is the time in Nawalapitiya, wherever the phone thinks it is", () => {
    expect(new Date(moment("2026-12-26", "19:30")).toISOString()).toBe(
      "2026-12-26T14:00:00.000Z",
    );
    expect(dayAt(Date.parse("2026-12-26T18:29:59Z"))).toBe("2026-12-26");
    expect(dayAt(Date.parse("2026-12-26T18:30:00Z"))).toBe("2026-12-27");
  });

  it("reads like people talk", () => {
    expect(["00:05", "10:30", "12:00", "19:45"].map(clock)).toEqual([
      "12:05 AM",
      "10:30 AM",
      "12:00 PM",
      "7:45 PM",
    ]);
    expect([
      dayName(from, from),
      dayName(addDays(from, 1), from),
      dayName("2027-01-02", from),
    ]).toEqual(["Today", "Tomorrow", "Sat 2 Jan"]);
    expect([
      monthDay("2027-01-01"),
      weekday("2027-01-01"),
      length(197),
      length(120),
    ]).toEqual(["1 January", "Friday", "3h 17m", "2h"]);
    expect([isDay("2026-02-28"), isDay("2026-02-30"), isDay("tomorrow")]).toEqual([
      true,
      false,
      false,
    ]);
  });
});
