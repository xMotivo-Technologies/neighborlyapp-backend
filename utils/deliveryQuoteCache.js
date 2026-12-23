const DeliveryQuoteModel = require("../models/DeliveryQuote");

const COORD_PRECISION = 4; // ~11m
const round = (n) => Math.round(n * 10 ** COORD_PRECISION) / 10 ** COORD_PRECISION;

// Most recent still-live quote for this exact (product, dropoff) pair, or
// null if there isn't one. Never throws — a cache lookup failure should
// just fall through to computing a fresh quote, not break the request.
const findCachedQuote = async (productId, dropoff) => {
  try {
    return await DeliveryQuoteModel.findOne({
      product: productId,
      dropoffLat: round(dropoff.lat),
      dropoffLng: round(dropoff.lng),
    }).sort({ createdAt: -1 });
  } catch (error) {
    console.error("Delivery quote cache lookup failed:", error);
    return null;
  }
};

// Fire-and-forget — caching a quote is an optimization, never worth delaying
// or failing the response over.
const saveQuote = (productId, dropoff, result) => {
  DeliveryQuoteModel.create({
    product: productId,
    dropoffLat: round(dropoff.lat),
    dropoffLng: round(dropoff.lng),
    distanceKm: result.distanceKm,
    durationMinutes: result.durationMinutes,
    source: result.source,
  }).catch((error) => {
    console.error("Failed to cache delivery quote:", error);
  });
};

module.exports = { findCachedQuote, saveQuote };
