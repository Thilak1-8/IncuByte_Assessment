import mongoose from "mongoose";
import { Booking } from "../models/Booking.js";
import { Event } from "../models/Event.js";
import { AppError } from "../utils/AppError.js";
import { assertCanBook, assertCanCancel, assertValidTicketCount } from "./bookingRules.js";

export async function bookEvent({ eventId, userId, tickets, now = new Date() }) {
  assertValidTicketCount(tickets);
  const session = await mongoose.startSession();
  let booking;

  try {
    await session.withTransaction(async () => {
      const currentEvent = await Event.findById(eventId).session(session);
      if (!currentEvent) throw new AppError("Event not found", 404);
      assertCanBook(currentEvent, tickets, now);

      const event = await Event.findOneAndUpdate(
        { _id: eventId, date: { $gt: now }, seatsAvailable: { $gte: tickets } },
        { $inc: { seatsAvailable: -tickets } },
        { returnDocument: "after", session }
      );

      if (!event) {
        throw new AppError("Not enough seats available", 409);
      }

      [booking] = await Booking.create(
        [{
          user: userId,
          event: event._id,
          tickets,
          totalPrice: event.ticketPrice * tickets,
          bookedAt: now
        }],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  return booking.populate("event");
}

export async function cancelBooking({ bookingId, userId, now = new Date() }) {
  const session = await mongoose.startSession();
  let cancelledBooking;

  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findById(bookingId).session(session);
      if (!booking) throw new AppError("Booking not found", 404);
      if (booking.user.toString() !== userId.toString()) {
        throw new AppError("You can only cancel your own bookings", 403);
      }
      if (booking.status !== "confirmed") {
        throw new AppError("This booking has already been cancelled", 409);
      }

      const event = await Event.findById(booking.event).session(session);
      if (!event) throw new AppError("Event not found", 404);
      assertCanCancel(event, now);

      booking.status = "cancelled";
      await booking.save({ session });
      event.seatsAvailable += booking.tickets;
      await event.save({ session });
      cancelledBooking = booking;
    });
  } finally {
    await session.endSession();
  }

  return cancelledBooking.populate("event");
}
