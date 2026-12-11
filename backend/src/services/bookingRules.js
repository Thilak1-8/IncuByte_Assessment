import { AppError } from "../utils/AppError.js";

export function assertValidTicketCount(tickets) {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new AppError("Tickets must be a whole number of at least 1");
  }

  return tickets;
}

export function assertCanBook(event, tickets, now = new Date()) {
  assertValidTicketCount(tickets);

  if (new Date(event.date) <= now) {
    throw new AppError("This event has already started");
  }

  if (event.seatsAvailable < tickets) {
    throw new AppError("Not enough seats available", 409);
  }
}

export function assertCanCancel(event, now = new Date()) {
  if (new Date(event.date) <= now) {
    throw new AppError("Bookings can only be cancelled before the event starts");
  }
}
