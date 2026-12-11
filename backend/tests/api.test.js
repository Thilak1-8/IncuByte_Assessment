import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Event } from "../src/models/Event.js";
import { Booking } from "../src/models/Booking.js";
import { seedAdmin } from "../src/config/seedAdmin.js";

let mongo;
let app;
let adminToken;
let userToken;
let eventDate;

async function createEvent(overrides = {}) {
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      eventCode: "LIVE-001",
      name: "Midnight Sessions",
      venue: "The Grand Hall",
      category: "concert",
      date: eventDate,
      ticketPrice: 42.5,
      seatsAvailable: 4,
      ...overrides
    });
  return response;
}

beforeAll(async () => {
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
  app = createApp();
}, 120_000);

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Event.deleteMany({}), Booking.deleteMany({})]);
  eventDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await User.create({ name: "Admin", email: "admin@example.com", password: "admin-password-123", role: "admin" });
  const admin = await request(app).post("/api/auth/login").send({ email: "admin@example.com", password: "admin-password-123" });
  adminToken = admin.body.token;
  const registered = await request(app).post("/api/auth/register").send({
    name: "Taylor Guest",
    email: "guest@example.com",
    password: "password-123"
  });
  userToken = registered.body.token;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe("Event Ticket Booking API", () => {
  it("allows registering and logging in without exposing the password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "guest@example.com",
      password: "password-123"
    });
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ email: "guest@example.com", role: "user" });
    expect(response.body.user.password).toBeUndefined();
  });

  it("never allows public registration to assign the admin role", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Untrusted Admin",
      email: "untrusted@example.com",
      password: "password-123",
      role: "admin"
    });
    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("user");
  });

  it("restricts event creation to admins and rejects duplicate event codes clearly", async () => {
    const forbidden = await request(app).post("/api/events").set("Authorization", `Bearer ${userToken}`).send({});
    expect(forbidden.status).toBe(403);

    expect((await createEvent()).status).toBe(201);
    const duplicate = await createEvent({ eventCode: "live-001" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toContain("event code");
  });

  it("rejects an event update that reuses another event code", async () => {
    const first = await createEvent();
    const second = await createEvent({ eventCode: "LIVE-002", name: "Another Night" });
    const response = await request(app)
      .put(`/api/events/${second.body.event._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...second.body.event, eventCode: first.body.event.eventCode });
    expect(response.status).toBe(409);
    expect(response.body.error).toContain("event code");
  });

  it("seeds an admin from environment variables and hashes the configured password", async () => {
    process.env.ADMIN_EMAIL = "seeded-admin@example.com";
    process.env.ADMIN_PASSWORD = "seeded-admin-password";
    process.env.ADMIN_NAME = "Seeded Admin";
    try {
      await seedAdmin();
      const admin = await User.findOne({ email: process.env.ADMIN_EMAIL }).select("+password");
      expect(admin.role).toBe("admin");
      expect(await admin.comparePassword(process.env.ADMIN_PASSWORD)).toBe(true);
    } finally {
      delete process.env.ADMIN_EMAIL;
      delete process.env.ADMIN_PASSWORD;
      delete process.env.ADMIN_NAME;
    }
  });

  it("supports updating, adding seats to, listing, and deleting an event", async () => {
    const created = await createEvent();
    const updated = await request(app)
      .put(`/api/events/${created.body.event._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...created.body.event, name: "Midnight Sessions — Updated" });
    expect(updated.status).toBe(200);
    expect(updated.body.event.name).toBe("Midnight Sessions — Updated");

    const added = await request(app)
      .post(`/api/events/${created.body.event._id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 3 });
    expect(added.status).toBe(200);
    expect(added.body.event.seatsAvailable).toBe(7);
    expect((await request(app).get("/api/events")).body.events).toHaveLength(1);

    const invalidSeats = await request(app)
      .post(`/api/events/${created.body.event._id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1.5 });
    expect(invalidSeats.status).toBe(400);

    const deleted = await request(app)
      .delete(`/api/events/${created.body.event._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleted.status).toBe(204);
    expect((await request(app).get("/api/events")).body.events).toHaveLength(0);
  });

  it("books tickets atomically and snapshots their total price", async () => {
    const created = await createEvent();
    const bookingResponse = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookingResponse.status).toBe(201);
    expect(bookingResponse.body.booking).toMatchObject({ tickets: 2, totalPrice: 85, status: "confirmed" });
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(2);
  });

  it("rejects a booking larger than the available inventory without changing seats", async () => {
    const created = await createEvent({ seatsAvailable: 1 });
    const response = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(response.status).toBe(409);
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(1);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("rejects fractional ticket counts without changing seats", async () => {
    const created = await createEvent();
    const response = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1.5 });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain("whole number");
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(4);
  });

  it("does not allow bookings for events that have already started", async () => {
    const created = await createEvent({ date: new Date(Date.now() - 60_000).toISOString() });
    const response = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain("already started");
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(4);
  });

  it("searches upcoming events and excludes past events", async () => {
    await createEvent({ name: "Late Night Music", eventCode: "LIVE-002" });
    await createEvent({ name: "Old Music Night", eventCode: "LIVE-003", date: new Date(Date.now() - 60_000).toISOString() });
    const response = await request(app).get("/api/events/search?q=Music&category=concert&maxPrice=50");
    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.name)).toEqual(["Late Night Music"]);
  });

  it("applies explicit venue, date, and price-range filters", async () => {
    await createEvent({ eventCode: "LIVE-010", name: "Symphony at Pier", venue: "River Hall", ticketPrice: 50 });
    await createEvent({ eventCode: "LIVE-011", name: "Symphony at Pier", venue: "River Hall", ticketPrice: 80 });
    const response = await request(app).get("/api/events/search").query({
      name: "Symphony",
      venue: "River",
      dateFrom: new Date().toISOString(),
      dateTo: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      minPrice: 45,
      maxPrice: 55
    });
    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.ticketPrice)).toEqual([50]);

    const invalidPrice = await request(app).get("/api/events/search?minPrice=not-a-price");
    expect(invalidPrice.status).toBe(400);
  });

  it("returns only the signed-in user's bookings", async () => {
    const event = await createEvent();
    const createdBooking = await request(app)
      .post(`/api/events/${event.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const ownBookings = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`);
    expect(ownBookings.status).toBe(200);
    expect(ownBookings.body.bookings.map((booking) => booking._id)).toContain(createdBooking.body.booking._id);

    const other = await request(app).post("/api/auth/register").send({
      name: "Another Guest",
      email: "bookings@example.com",
      password: "password-123"
    });
    const otherBookings = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${other.body.token}`);
    expect(otherBookings.body.bookings).toEqual([]);
  });

  it("validates authentication input and invalid credentials", async () => {
    expect((await request(app).post("/api/auth/register").send({ name: "Missing", password: "password-123" })).status).toBe(400);
    expect((await request(app).post("/api/auth/register").send({ name: "Invalid", email: "not-an-email", password: "password-123" })).status).toBe(400);
    expect((await request(app).post("/api/auth/register").send({ name: "Short", email: "short@example.com", password: "short" })).status).toBe(400);
    expect((await request(app).post("/api/auth/login").send({ email: "guest@example.com", password: "incorrect-password" })).status).toBe(401);
  });

  it("only lets the owner cancel once, returning seats exactly once", async () => {
    const created = await createEvent();
    const booked = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const bookingId = booked.body.booking._id;

    const cancelled = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.booking.status).toBe("cancelled");
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(4);

    const duplicate = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(duplicate.status).toBe(409);
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(4);
  });

  it("does not allow another user to cancel a booking", async () => {
    const created = await createEvent();
    const booking = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const other = await request(app).post("/api/auth/register").send({
      name: "Another Guest",
      email: "other@example.com",
      password: "password-123"
    });
    const response = await request(app)
      .post(`/api/bookings/${booking.body.booking._id}/cancel`)
      .set("Authorization", `Bearer ${other.body.token}`);
    expect(response.status).toBe(403);
  });

  it("does not allow cancellation after an event starts or restore its seats", async () => {
    const created = await createEvent();
    const booking = await request(app)
      .post(`/api/events/${created.body.event._id}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 1 });
    await Event.findByIdAndUpdate(created.body.event._id, { date: new Date(Date.now() - 60_000) });

    const response = await request(app)
      .post(`/api/bookings/${booking.body.booking._id}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(response.status).toBe(400);
    expect((await Booking.findById(booking.body.booking._id)).status).toBe("confirmed");
    expect((await Event.findById(created.body.event._id)).seatsAvailable).toBe(3);
  });
});
