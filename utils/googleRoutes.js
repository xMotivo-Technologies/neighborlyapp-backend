const ROUTES_API_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";
const REQUEST_TIMEOUT_MS = 5000;

// Real driving distance/duration between two points via Google's Routes API.
// Throws on any failure (missing key, network error, non-200, malformed/
// empty response, timeout) — callers are expected to catch this and fall
// back to the Haversine estimate rather than let a Google-side outage or
// quota hit break checkout.
//
// coord shape: { lat, lng }
const computeRouteDistance = async (origin, destination) => {
  if (!process.env.GOOGLE_ROUTES_API_KEY) {
    throw new Error("GOOGLE_ROUTES_API_KEY is not configured");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(ROUTES_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": process.env.GOOGLE_ROUTES_API_KEY,
        // Only request the two fields we actually use — Routes API bills
        // partly based on which fields are in the mask, so keep it minimal.
        "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
        destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
        // Most riders on this platform are on motorcycles/scooters — this
        // is the closest Routes API travel mode to that reality. There's no
        // single mode that fits every rider (car/van/bicycle/on-foot also
        // exist), but one consistent default is simpler than branching on a
        // rider's vehicle type that isn't even known yet at checkout time.
        travelMode: "TWO_WHEELER",
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(`Routes API returned ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    const route = data?.routes?.[0];

    if (!route || typeof route.distanceMeters !== "number" || !route.duration) {
      throw new Error("Routes API response missing distance/duration");
    }

    // duration comes back as a string like "1376s"
    const durationSeconds = parseInt(route.duration, 10);
    if (!Number.isFinite(durationSeconds)) {
      throw new Error(`Routes API returned an unparseable duration: ${route.duration}`);
    }

    return {
      distanceKm: route.distanceMeters / 1000,
      durationMinutes: Math.round(durationSeconds / 60),
    };
  } finally {
    clearTimeout(timeout);
  }
};

module.exports = { computeRouteDistance };
