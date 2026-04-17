import rateLimit from "express-rate-limit";

/**
 * Strict limiter for authentication endpoints (login, register).
 * 10 attempts per 15 minutes per IP.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts from this IP, please try again in 15 minutes." },
  skip: () => process.env.NODE_ENV === "test",
});

/**
 * General API limiter applied to all /api routes.
 * 200 requests per minute per IP.
 */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please slow down." },
  skip: () => process.env.NODE_ENV === "test",
});

/**
 * Tight limiter for admin endpoints.
 * 30 requests per 15 minutes per IP.
 */
export const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many admin requests from this IP." },
  skip: () => process.env.NODE_ENV === "test",
});

/**
 * Limiter for Stripe checkout / billing actions.
 * 20 attempts per 15 minutes per IP.
 */
export const billingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many billing requests, please try again later." },
  skip: () => process.env.NODE_ENV === "test",
});
