const mongoose = require("mongoose");
const { Schema } = mongoose;

// Short-lived cache of a computed delivery distance/fee for one (product,
// dropoff point) pair — see utils/deliveryQuoteCache.js. Exists purely so a
// buyer who calls /deliveries/estimate and then checks out shortly after
// gets charged the exact number they were quoted, rather than each call
// independently recomputing distance (and possibly landing on a different
// source — Google vs the Haversine fallback — if Google's API happens to be
// up for one call and down for the other).
const DeliveryQuoteSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  // Rounded to ~11m precision (4 decimal places) so GPS drift between two
  // calls from the same real-world spot still counts as the same quote.
  dropoffLat: { type: Number, required: true },
  dropoffLng: { type: Number, required: true },
  distanceKm: { type: Number, required: true },
  durationMinutes: { type: Number, required: true },
  source: { type: String, required: true },
  // TTL index — Mongo automatically deletes a quote 15 minutes after it was
  // created, so stale pricing (e.g. a vendor moved their pickup point) can
  // never linger indefinitely.
  createdAt: { type: Date, default: Date.now, expires: 900 },
});

DeliveryQuoteSchema.index({ product: 1, dropoffLat: 1, dropoffLng: 1, createdAt: -1 });

const DeliveryQuoteModel = mongoose.models.DeliveryQuote || mongoose.model("DeliveryQuote", DeliveryQuoteSchema);
module.exports = DeliveryQuoteModel;
