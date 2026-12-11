import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    eventCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    venue: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      required: true,
      enum: ["concert", "conference", "sports", "theatre", "other"],
      lowercase: true
    },
    date: { type: Date, required: true },
    ticketPrice: { type: Number, required: true, min: 0 },
    seatsAvailable: { type: Number, required: true, min: 0, validate: Number.isInteger },
    description: { type: String, trim: true, maxlength: 2000, default: "" }
  },
  { timestamps: true }
);

eventSchema.index({ date: 1 });
eventSchema.index({ name: "text", venue: "text", category: "text" });

export const Event = mongoose.model("Event", eventSchema);
