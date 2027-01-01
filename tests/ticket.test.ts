import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { calendar } from "@/lib/ics";
import { isMobile } from "@/lib/phone";
import { qr } from "@/lib/qr";
import { moment } from "@/lib/time";

/** Reads a code the way the phone at the entrance does. */
function scan(text: string) {
  const grid = qr(text);
  const [cell, edge] = [6, 4];
  const size = (grid.length + edge * 2) * cell;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (grid[Math.floor(y / cell) - edge]?.[Math.floor(x / cell) - edge])
        pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
  return jsQR(pixels, size, size)?.data;
}

describe("the ticket", () => {
  it("has a QR code that a scanner can read", () => {
    for (const text of [
      "C3-7KQ2X 2026-12-27 16:00",
      "SAMPLE C3-ABCDE 2027-01-01 10:30",
      "x",
      "Misty Lite, Nawalapitiya. Fifty-three characters....",
    ])
      expect(scan(text)).toBe(text);
  });

  it("makes a calendar entry in the right time zone", () => {
    const text = calendar({
      id: "C3-1",
      title: "King; the film, at Misty Lite",
      note: "Seats F11\nTicket",
      start: moment("2026-12-27", "16:00"),
      end: moment("2026-12-27", "19:27"),
      cinema: {
        name: "Misty Lite",
        address: ["3rd floor", "Nawalapitiya"],
        lat: 7.01,
        lng: 80.49,
      },
    });
    const lines = text.split("\r\n");
    expect(lines).toContain("DTSTART:20261227T103000Z");
    expect(lines).toContain("DTEND:20261227T135700Z");
    expect(lines).toContain("SUMMARY:King\\; the film\\, at Misty Lite");
    expect(lines).toContain("DESCRIPTION:Seats F11\\nTicket");
    expect(lines).toContain("LOCATION:Misty Lite\\, 3rd floor\\, Nawalapitiya");
    expect(text).not.toMatch(/[^\r]\n/);
  });

  it("accepts mobile numbers the way people write them", () => {
    for (const number of [
      "0712345678",
      "071 234 5678",
      "+94 71 234 5678",
      "0094712345678",
      "071-234-5678",
    ])
      expect(isMobile(number), number).toBe(true);
    for (const number of ["", "0112519787", "712345678", "07123", "+44 7123 456789"])
      expect(isMobile(number), number).toBe(false);
  });
});
