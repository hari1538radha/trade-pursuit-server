import mongoose from 'mongoose';

/**
 * Who used the app and what they opened: one row per person per day (their local day).
 * visits = app opened after 30+ minutes away; signIns = password sign-ins;
 * features = how often each page/action was used; hours = visits+features by local hour.
 * Rows delete themselves after 90 days.
 */
const activitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    visits: Number,
    signIns: Number,
    features: { type: Map, of: Number }, // page or action → count
    hours: { type: Map, of: Number }, // local hour "0".."23" → count
    expireAt: { type: Date, required: true },
  },
  { timestamps: true }
);
activitySchema.index({ user: 1, day: 1 }, { unique: true });
activitySchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });
activitySchema.index({ day: 1 });

export const Activity = mongoose.model('Activity', activitySchema);
