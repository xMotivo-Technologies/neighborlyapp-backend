const { computeRouteDistance } = require("./googleRoutes");
const { findCachedQuote, saveQuote } = require("./deliveryQuoteCache");

const EARTH_RADIUS_KM = 6371;
const BASE_DELIVERY_FEE = 300;
const PER_KM_RATE = 100;
const AVG_SPEED_KMH = 25;
const PREP_MINUTES = 10;

const toRad = (deg) => (deg * Math.PI) / 180;

// coord1/coord2 shape: { lat, lng }
const haversineDistanceKm = (coord1, coord2) => {
  const dLat = toRad(coord2.lat - coord1.lat);
  const dLng = toRad(coord2.lng - coord1.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coord1.lat)) * Math.cos(toRad(coord2.lat)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

const estimateDeliveryFee = (distanceKm) => Math.round(BASE_DELIVERY_FEE + distanceKm * PER_KM_RATE);

const estimateDurationMinutes = (distanceKm) =>
  Math.round((distanceKm / AVG_SPEED_KMH) * 60 + PREP_MINUTES);

// Real driving distance/duration via Google's Routes API when available —
// falls back to the straight-line Haversine estimate (and its flat-speed
// duration) on any failure, so a Google-side outage, missing API key, or
// quota hit never breaks checkout. It just makes that one request's price
// briefly less precise instead.
//
// coord shape: { lat, lng }
const getDeliveryDistance = async (coord1, coord2) => {
  try {
    const { distanceKm, durationMinutes } = await computeRouteDistance(coord1, coord2);
    return { distanceKm, durationMinutes, source: "google" };
  } catch (error) {
    console.error("Google Routes distance lookup failed, falling back to straight-line estimate:", error.message);
    const distanceKm = haversineDistanceKm(coord1, coord2);
    return { distanceKm, durationMinutes: estimateDurationMinutes(distanceKm), source: "haversine" };
  }
};

// Same as getDeliveryDistance, but checks for a recent quote for this exact
// (product, dropoff) pair first — see utils/deliveryQuoteCache.js. This is
// what keeps a preview price and the actual checkout charge consistent: if
// a buyer called /deliveries/estimate a minute ago for this product and
// this dropoff point, checkout reuses that exact number instead of rolling
// the dice again on whether Google's API happens to be up right now.
//
// coord shape: { lat, lng }
const getQuotedDeliveryDistance = async (productId, pickup, dropoff) => {
  const cached = await findCachedQuote(productId, dropoff);
  if (cached) {
    return { distanceKm: cached.distanceKm, durationMinutes: cached.durationMinutes, source: cached.source };
  }

  const result = await getDeliveryDistance(pickup, dropoff);
  saveQuote(productId, dropoff, result);
  return result;
};

module.exports = {
  haversineDistanceKm,
  estimateDeliveryFee,
  estimateDurationMinutes,
  getDeliveryDistance,
  getQuotedDeliveryDistance,
};
