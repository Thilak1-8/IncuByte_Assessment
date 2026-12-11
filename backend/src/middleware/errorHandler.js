import mongoose from "mongoose";
import { AppError } from "../utils/AppError.js";

export function errorHandler(error, _req, res, _next) {
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || "value";
    const message = field === "eventCode"
      ? "An event with this event code already exists"
      : field === "email"
        ? "An account with this email already exists"
        : `A record with this ${field} already exists`;
    return res.status(409).json({ error: message });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const message = Object.values(error.errors).map((item) => item.message).join(", ");
    return res.status(400).json({ error: message });
  }

  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid ${error.path}` });
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  console.error(error);
  return res.status(500).json({ error: "An unexpected server error occurred" });
}
