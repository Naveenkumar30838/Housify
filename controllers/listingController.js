const { queryDatabase } = require("../config/database");
const { v4: uuidv4 } = require("uuid");

const listingController = {
  // GET /listing/new
  getNewListing: async (req, res) => {
    try {
      res.render("newListing.ejs");
    } catch (error) {
      console.error("Error in getNewListing:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // GET /listing/:id
  getListingById: async (req, res) => {
    try {
      const { id } = req.params;

      // query to get listing and owner details using join query
      const listingDetailsQuery =
        "SELECT LISTING.USER_ID ,LISTING.ID, LISTING.NAME ,LISTING.IMAGE_URL, LISTING.DESCRIPTION , LISTING.STREET , LISTING.CITY , LISTING.STATE, LISTING.PINCODE , LISTING.PRICEPERMONTH , LISTING.DISCOUNT , LISTING.SIZE , LISTING.RATING,LISTING.AVAILABILITY , USER.NAME AS OWNERNAME, USER.EMAIL , USER.PHONE , USER.INCOME FROM LISTING INNER JOIN USER ON LISTING.USER_ID = USER.USER_ID WHERE LISTING.ID = ?";
      const listingDetails = (await queryDatabase(listingDetailsQuery, [id]))[0];

      if (!listingDetails) {
        return res.status(404).send("Listing not found");
      }

      // fetch reviews for this listing
      const reviewsQuery = `SELECT R.ID, R.RATING, R.COMMENT, R.CREATED_AT, U.NAME AS REVIEWER_NAME, U.USER_ID AS REVIEWER_ID
                            FROM REVIEW R INNER JOIN USER U ON U.USER_ID = R.USER_ID
                            WHERE R.LISTING_ID = ? ORDER BY R.CREATED_AT DESC`;
      const reviews = await queryDatabase(reviewsQuery, [id]);

      // Has current user booked this listing? (eligible to review)
      let canReview = false;
      if (req.user && req.user.USER_ID) {
        const bookingCheck = await queryDatabase(
          "SELECT 1 FROM BOOKING WHERE USER_ID = ? AND LISTING_ID = ? LIMIT 1",
          [req.user.USER_ID, id]
        );
        canReview = bookingCheck.length > 0;
      }

      // CHECKING IF THE GIVEN LISTING IS IN THE BOOKING TABLE
      if (listingDetails.AVAILABILITY == 0) {
        // BOOKED
        const bookingUserDetailsQuery =
          "SELECT U.USER_ID, U.NAME FROM USER U JOIN BOOKING B ON U.USER_ID = B.USER_ID WHERE B.LISTING_ID = ? ORDER BY B.START_DATE DESC LIMIT 1";
        const bookingUser = (await queryDatabase(bookingUserDetailsQuery, [id]))[0];
        res.render("listings", { user: req.user, listing: listingDetails, bookingUser, reviews, canReview });
      } else {
        res.render("listings", { user: req.user, listing: listingDetails, reviews, canReview });
      }
    } catch (error) {
      console.error("Error in getListingById:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // POST /listing
  createListing: async (req, res) => {
    try {
      if (req.user.USER_ID == undefined) {
        res.redirect("/login");
        return;
      }

      const {
        name,
        description,
        street,
        city,
        state,
        pincode,
        pricePerMonth,
        discount,
        size,
      } = req.body;
      
      // Use the Cloudinary image URL from req.file.path
      if (!req.file) return res.status(400).send("Image required");
      const Image_URL = req.file.path;  // <-- this is the Cloudinary URL
      const id = uuidv4();
      
      const dataInsertQuery = `INSERT INTO LISTING (IMAGE_URL , ID , USER_ID , NAME , DESCRIPTION , STREET , CITY , STATE , PINCODE ,PRICEPERMONTH,DISCOUNT , SIZE ,RATING ) VALUES 
                                (? , ? , ? , ? , ? , ? , ? , ? , ? ,? , ? ,? ,?)`;
      
      await queryDatabase(dataInsertQuery, [
        Image_URL,
        id,
        req.user.USER_ID,
        name,
        description,
        street,
        city,
        state,
        pincode,
        pricePerMonth,
        discount || 0,
        size,
        1,
      ]);
      
      res.redirect(`/listing/${id}`);
    } catch (error) {
      console.error("Error in createListing:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // GET /listing/:id/edit
  getEditListing: async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId;

      if (!userId) {
        return res.redirect("/login");
      }

      // Get listing details
      const listingDetailsQuery =
        "SELECT * FROM LISTING WHERE ID = ?";
      const listingDetails = (await queryDatabase(listingDetailsQuery, [id]))[0];

      if (!listingDetails) {
        return res.status(404).send("Listing not found");
      }

      // Check if user owns this listing
      if (listingDetails.USER_ID !== userId) {
        return res.status(403).send("You can only edit your own listings");
      }

      res.render("editListing.ejs", { listing: listingDetails, user: req.user });
    } catch (error) {
      console.error("Error in getEditListing:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // PUT /listing/:id
  updateListing: async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId;

      if (!userId) {
        return res.redirect("/login");
      }

      // Verify ownership
      const listingQuery = "SELECT USER_ID FROM LISTING WHERE ID = ?";
      const listing = (await queryDatabase(listingQuery, [id]))[0];

      if (!listing) {
        return res.status(404).send("Listing not found");
      }

      if (listing.USER_ID !== userId) {
        return res.status(403).send("You can only edit your own listings");
      }

      const {
        name,
        description,
        street,
        city,
        state,
        pincode,
        pricePerMonth,
        discount,
        size,
        availability
      } = req.body;

      // Update listing
      const updateQuery = `UPDATE LISTING SET 
        NAME = ?, 
        DESCRIPTION = ?, 
        STREET = ?, 
        CITY = ?, 
        STATE = ?, 
        PINCODE = ?, 
        PRICEPERMONTH = ?, 
        DISCOUNT = ?, 
        SIZE = ?, 
        AVAILABILITY = IF(EXISTS (SELECT 1 FROM BOOKING WHERE LISTING_ID = LISTING.ID), FALSE, ?)
        WHERE ID = ?`;

      await queryDatabase(updateQuery, [
        name,
        description,
        street,
        city,
        state,
        pincode,
        pricePerMonth,
        discount || 0,
        size,
        availability === 'true' ? 1 : 0,
        id
      ]);

      res.redirect(`/listing/${id}`);
    } catch (error) {
      console.error("Error in updateListing:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // DELETE /listing/:id
  deleteListing: async (req, res) => {
    try {
      const { id } = req.params;
      const result = await queryDatabase(
        "DELETE FROM LISTING WHERE ID = ? AND USER_ID = ? AND NOT EXISTS (SELECT 1 FROM BOOKING WHERE LISTING_ID = ?)",
        [id, req.session.userId, id]
      );
      if (!result.affectedRows) {
        return res.status(403).send("You can only delete your own unbooked listings");
      }
      res.render("alert.ejs", {
        message: "Listing deleted successfully",
        url: `/dashboard/${req.session.userId}`,
      });
    } catch (error) {
      console.error("Error in deleteListing:", error);
      res.status(500).send("Internal Server Error");
    }
  },
};

module.exports = listingController;
