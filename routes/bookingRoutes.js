const express = require("express");
const router = express.Router();
const bookingController = require("../controllers/bookingController");
const { checkAuth } = require("../middleware/auth");

// Booking routes
router.post("/:id", checkAuth, bookingController.bookListing);

module.exports = router;
