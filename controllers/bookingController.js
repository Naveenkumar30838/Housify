const { connection } = require("../config/database");
const { v4: uuidv4 } = require("uuid");

const bookingController = {
  // POST /book/:id
  bookListing: async (req, res) => {
    let db;
    try {
      const { id } = req.params;
      const userId = req.session.userId;
      db = await connection.getConnection();
      await db.beginTransaction();

      const [listings] = await db.execute(
        "SELECT USER_ID, AVAILABILITY FROM LISTING WHERE ID = ? FOR UPDATE",
        [id]
      );
      const listing = listings[0];
      if (!listing) {
        await db.rollback();
        return res.status(404).send("Listing not found");
      }

      const [bookings] = await db.execute(
        "SELECT 1 FROM BOOKING WHERE LISTING_ID = ? LIMIT 1", [id]
      );
      if (listing.USER_ID === userId || !listing.AVAILABILITY || bookings.length) {
        await db.rollback();
        return res.render("alert.ejs", {
          message: listing.USER_ID === userId ? "CAN'T BOOK OWN PROPERTY" : "Listing unavailable",
          url: `/listing/${id}`,
        });
      }

      await db.execute("UPDATE LISTING SET AVAILABILITY = FALSE WHERE ID = ?", [id]);
      await db.execute(
        "INSERT INTO BOOKING (ID, USER_ID, LISTING_ID, START_DATE, END_DATE) VALUES (?, ?, ?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 DAY))",
        [uuidv4(), userId, id]
      );
      await db.commit();

      res.render("alert.ejs", {
        message: "Booking Made Successfully",
        url: `/dashboard/${userId}`,
      });
    } catch (error) {
      if (db) await db.rollback();
      console.error("Error in bookListing:", error);
      res.status(500).send("Internal Server Error");
    } finally {
      if (db) db.release();
    }
  },
};

module.exports = bookingController;
