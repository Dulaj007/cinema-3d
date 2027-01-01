import { describe, expect, it } from "vitest";
import { clash, daysBetween, plan, readTime, readTimes } from "@/lib/planner";
import { moment } from "@/lib/time";

describe("times as people write them", () => {
  it.each([
    ["19:30", "19:30"],
    ["7.30 pm", "19:30"],
    ["7:30PM", "19:30"],
    ["10am", "10:00"],
    ["12 am", "00:00"],
    ["12:15 p.m.", "12:15"],
    ["9", "09:00"],
  ])("%s", (text, time) => expect(readTime(text)).toBe(time));
  it.each(["", "25:00", "7:75", "13 pm", "soon", "0 am", "7:3"])("not %s", (text) =>
    expect(readTime(text)).toBe(""),
  );
  it("reads a list, in order and without doubles", () => {
    expect(readTimes("7 pm, 10:30; 19:00, later")).toEqual({
      times: ["10:30", "19:00"],
      wrong: ["later"],
    });
  });
});

describe("planning a hall", () => {
  const day = "2027-01-08";
  const at = (time: string, minutes: number, title = "Film", on = day) => ({
    starts: moment(on, time),
    ends: moment(on, time) + minutes * 60_000,
    title,
  });
  const base = {
    minutes: 120,
    cleaning: 20,
    title: "New",
    now: moment("2027-01-07", "12:00"),
  };

  it("leaves time to clean between two films", () => {
    const busy = [at("14:00", 120)];
    expect(clash(at("16:19", 90), busy, 20)).toBeDefined();
    expect(clash(at("16:20", 90), busy, 20)).toBeUndefined();
    expect(clash(at("12:10", 90), busy, 20)).toBeUndefined();
    expect(clash(at("12:11", 90), busy, 20)).toBeDefined();
  });

  it("adds what fits and says what is in the way", () => {
    const { fits, left } = plan({
      ...base,
      days: [day, "2027-01-09"],
      times: ["10:30", "15:00"],
      busy: [at("14:00", 120, "Old")],
    });
    expect(fits).toHaveLength(3);
    expect(left).toEqual(["08.01. 3:00 PM: Old is on from 2:00 PM to 4:00 PM"]);
  });

  it("does not put two new times on top of each other", () => {
    const { fits, left } = plan({
      ...base,
      days: [day],
      times: ["18:00", "19:00", "20:20"],
      busy: [],
    });
    expect(fits).toHaveLength(2);
    expect(left[0]).toContain("New is on");
  });

  it("knows films that end after midnight, and never plans the past", () => {
    const late = [at("23:00", 150, "Late", "2027-01-07")];
    const after = plan({ ...base, days: [day], times: ["00:30"], busy: late });
    expect(after.left[0]).toContain("the day before");
    const over = plan({ ...base, days: ["2027-01-06"], times: ["19:00"], busy: [] });
    expect(over.left[0]).toContain("already over");
  });

  it("finds weekdays", () => {
    // 2027-01-08 is a Friday.
    expect(daysBetween(day, "2027-01-17", [6, 0])).toEqual([
      "2027-01-09",
      "2027-01-10",
      "2027-01-16",
      "2027-01-17",
    ]);
    expect(daysBetween(day, "2027-01-01", [5])).toEqual([]);
    expect(daysBetween(day, "2030-01-01", [0, 1, 2, 3, 4, 5, 6])).toHaveLength(120);
  });
});
