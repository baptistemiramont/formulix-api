const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");
const rateLimit = require("express-rate-limit");
const { router } = require("./routers/index.js");
const { findConvertedImage, handleNotFound, handleError } = require("./middlewares/index.js");
const { RESOURCES_PATH, CACHE } = require("./utils/constants.js");

const app = express();

// Every safeguard holds unless the API is explicitly started for development
const isDevelopment = process.env.NODE_ENV === "development";

// nginx is the only proxy in front of the API: the visitor is the address it appends to X-Forwarded-For
app.set("trust proxy", 1);

const allowedOrigins = ["https://formulix.baptistemiramont.fr"];

const limiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 200,
	standardHeaders: true,
	legacyHeaders: false,
});

app.use(helmet({
	// The app shows the drivers' and teams' images from its own origin, on the same site as the API
	crossOriginResourcePolicy: { policy: "same-site" }
}));

// Another origin gets no CORS header: the browser keeps the answer from it
app.use(cors({ origin: isDevelopment || allowedOrigins }));

const IMAGES_PATH = path.join(__dirname, "assets/images");

// Before the limiter: a page loads dozens of images, they must not use up the visitor's quota
app.use("/assets/images", findConvertedImage(IMAGES_PATH), express.static(IMAGES_PATH, { maxAge: CACHE.IMAGES_MAX_AGE }));

if (!isDevelopment) {
	app.use(limiter);
}

app.use(RESOURCES_PATH.ENDPOINTS_ROOT, router);

app.use(handleNotFound);
app.use(handleError);

module.exports = { app };