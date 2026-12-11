import { describe, expect, it } from "vitest";
import {
  assertCanBook,
  assertCanCancel,
  assertValidTicketCount
} from "../src/services/bookingRules.js";

describe("booking rules", () => {
  it.each([0, -1, 1.5, "2", NaN])(
    "rejects invalid ticket count %s",
    (tickets) => {
      expect(() => assertValidTicketCount(tickets)).toThrow(
        "Tickets must be a whole number of at least 1"
      );
    }
  );

  it("accepts a positive whole number of tickets", () => {
    expect(assertValidTicketCount(3)).toBe(3);
  });

  it("rejects bookings for past or sold-out events", () => {
    const now = new Date("2026-01-01T10:00:00.000Z");
    expect(() =>
      assertCanBook({ date: "2026-01-01T09:00:00.000Z", seatsAvailable: 4 }, 2, now)
    ).toThrow("This event has already started");
    expect(() =>
      assertCanBook({ date: "2026-01-01T12:00:00.000Z", seatsAvailable: 1 }, 2, now)
    ).toThrow("Not enough seats available");
  });

  it("does not allow cancellation after an event starts", () => {
    expect(() =>
      assertCanCancel(
        { date: "2026-01-01T09:00:00.000Z" },
        new Date("2026-01-01T10:00:00.000Z")
      )
    ).toThrow("Bookings can only be cancelled before the event starts");
  });
});
