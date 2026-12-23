const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const jwt = require("jsonwebtoken");

const minutes = (n) => n * 60 * 1000;

const loginLimiter = rateLimit({
  windowMs: minutes(15),
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts, please try again later" },
});

const refreshLimiter = rateLimit({
  windowMs: minutes(15),
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many refresh attempts, please try again later" },
});

const registerLimiter = rateLimit({
  windowMs: minutes(60),
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many registration attempts, please try again later" },
});

const passwordResetRequestLimiter = rateLimit({
  windowMs: minutes(60),
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many password reset requests, please try again later" },
});

const deleteAccountRequestLimiter = rateLimit({
  windowMs: minutes(60),
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many account deletion requests, please try again later" },
});

// Keys by the authenticated user's id when a valid access token is present,
// otherwise falls back to IP so anonymous requests are still bounded.
const getUserOrIpKey = (req) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
      return `user:${decoded.id}`;
    } catch (err) {
      // invalid/expired token -> fall back to IP
    }
  }

  return ipKeyGenerator(req.ip);
};

const globalLimiter = rateLimit({
  windowMs: minutes(1),
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  message: { message: "Too many requests, please try again later" },
});

// POST /orders and POST /deliveries/estimate both call Google's Routes API
// (and /orders also calls Paystack) — real per-request cost. The global
// limiter alone (100/minute) is far too loose to meaningfully cap a single
// user running up third-party API spend, so these get their own tighter cap.
const routeCalculationLimiter = rateLimit({
  windowMs: minutes(15),
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getUserOrIpKey,
  message: { message: "Too many requests, please try again in a few minutes" },
});

module.exports = {
  loginLimiter,
  refreshLimiter,
  registerLimiter,
  passwordResetRequestLimiter,
  deleteAccountRequestLimiter,
  globalLimiter,
  routeCalculationLimiter,
};
