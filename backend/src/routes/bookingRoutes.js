import { Router } from "express";
import { cancelMyBooking, getMyBookings } from "../controllers/bookingController.js";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/me", asyncHandler(getMyBookings));
router.post("/:id/cancel", asyncHandler(cancelMyBooking));

export default router;
