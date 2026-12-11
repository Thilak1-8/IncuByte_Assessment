import { Router } from "express";
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent
} from "../controllers/eventController.js";
import { createBooking } from "../controllers/bookingController.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();
router.get("/search", asyncHandler(searchEvents));
router.get("/", asyncHandler(listEvents));
router.post("/", requireAuth, requireAdmin, asyncHandler(createEvent));
router.put("/:id", requireAuth, requireAdmin, asyncHandler(updateEvent));
router.delete("/:id", requireAuth, requireAdmin, asyncHandler(deleteEvent));
router.post("/:id/book", requireAuth, asyncHandler(createBooking));
router.post("/:id/add-seats", requireAuth, requireAdmin, asyncHandler(addSeats));

export default router;
