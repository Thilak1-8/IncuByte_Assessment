import { Booking } from "../models/Booking.js";
import { bookEvent, cancelBooking } from "../services/bookingService.js";

export async function createBooking(req, res) {
  const booking = await bookEvent({
    eventId: req.params.id,
    userId: req.user.id,
    tickets: req.body.tickets
  });
  return res.status(201).json({ booking });
}

export async function getMyBookings(req, res) {
  const bookings = await Booking.find({ user: req.user.id })
    .populate("event")
    .sort({ bookedAt: -1 });
  return res.json({ bookings });
}

export async function cancelMyBooking(req, res) {
  const booking = await cancelBooking({
    bookingId: req.params.id,
    userId: req.user.id
  });
  return res.json({ booking });
}
