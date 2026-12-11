import { Event } from "../models/Event.js";
import { AppError } from "../utils/AppError.js";

function eventInput(body) {
  const { eventCode, name, venue, category, date, ticketPrice, seatsAvailable, description } = body;
  if (
    typeof eventCode !== "string" ||
    typeof name !== "string" ||
    typeof venue !== "string" ||
    typeof category !== "string" ||
    !eventCode.trim() ||
    !name.trim() ||
    !venue.trim() ||
    !category.trim() ||
    !date
  ) {
    throw new AppError("Event code, name, venue, category, and date are required");
  }
  if (description !== undefined && typeof description !== "string") {
    throw new AppError("Description must be text");
  }

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) throw new AppError("Enter a valid event date and time");
  if (typeof ticketPrice !== "number" || ticketPrice < 0 || !Number.isFinite(ticketPrice)) {
    throw new AppError("Ticket price must be a non-negative number");
  }
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 0) {
    throw new AppError("Seats available must be a whole number of 0 or more");
  }

  return {
    eventCode: eventCode.trim().toUpperCase(),
    name: name.trim(),
    venue: venue.trim(),
    category: category.toLowerCase(),
    date: parsedDate,
    ticketPrice,
    seatsAvailable,
    description: description?.trim() || ""
  };
}

function upcomingFilter() {
  return { date: { $gt: new Date() } };
}

export async function listEvents(_req, res) {
  const events = await Event.find(upcomingFilter()).sort({ date: 1 });
  return res.json({ events });
}

export async function searchEvents(req, res) {
  const filter = upcomingFilter();
  const { q, name, venue, category, dateFrom, dateTo, minPrice, maxPrice } = req.query;
  if (q) {
    filter.$or = String(q).split(/\s+/).filter(Boolean).flatMap((term) => [
      { name: { $regex: escapeRegex(term), $options: "i" } },
      { venue: { $regex: escapeRegex(term), $options: "i" } }
    ]);
  }
  if (name) filter.name = { $regex: escapeRegex(String(name)), $options: "i" };
  if (venue) filter.venue = { $regex: escapeRegex(String(venue)), $options: "i" };
  if (category) filter.category = String(category).toLowerCase();
  if (dateFrom || dateTo) {
    filter.date = { $gt: new Date(), ...(dateFrom && { $gte: validDate(dateFrom) }), ...(dateTo && { $lte: validDate(dateTo) }) };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    const price = {};
    if (minPrice !== undefined) price.$gte = validPrice(minPrice, "Minimum price");
    if (maxPrice !== undefined) price.$lte = validPrice(maxPrice, "Maximum price");
    filter.ticketPrice = price;
  }

  const events = await Event.find(filter).sort({ date: 1 });
  return res.json({ events });
}

function validDate(value) {
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new AppError("Enter valid date range values");
  return date;
}

function validPrice(value, label) {
  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) throw new AppError(`${label} must be a non-negative number`);
  return price;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function createEvent(req, res) {
  const event = await Event.create(eventInput(req.body));
  return res.status(201).json({ event });
}

export async function updateEvent(req, res) {
  const event = await Event.findByIdAndUpdate(req.params.id, eventInput(req.body), {
    returnDocument: "after",
    runValidators: true
  });
  if (!event) throw new AppError("Event not found", 404);
  return res.json({ event });
}

export async function deleteEvent(req, res) {
  const event = await Event.findByIdAndDelete(req.params.id);
  if (!event) throw new AppError("Event not found", 404);
  return res.status(204).end();
}

export async function addSeats(req, res) {
  const { seats } = req.body;
  if (!Number.isInteger(seats) || seats < 1) {
    throw new AppError("Seats must be a whole number of at least 1");
  }
  const event = await Event.findByIdAndUpdate(
    req.params.id,
    { $inc: { seatsAvailable: seats } },
    { returnDocument: "after", runValidators: true }
  );
  if (!event) throw new AppError("Event not found", 404);
  return res.json({ event });
}
