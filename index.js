const express = require("express");
const path = require("path");
const methodOverride = require("method-override");
const session = require("express-session");
const MongoStore = require("connect-mongo");
require("dotenv").config();

const app = express();

const setupRoutes = require("./routes/index");

// ------- MiddleWares --------------
// setting for the views directory and serving static files
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static("public"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
// setting the middlewares to accept post requests
app.use(express.json());
app.use(express.urlencoded({extended: false}));
// to override post and get Request
app.use(methodOverride("_method"));
app.use((req, res, next) => {
  res.locals.cityKeyword = req.query.cityKeyword || "";
  res.locals.selectedCity = req.query.city || "";
  res.locals.baseUrl = `${req.protocol}://${req.get("host")}`;
  next();
});

// Store sessions in MongoDB when configured
app.use(
  session({
    secret: process.env.SESSION_SECRET || require("crypto").randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    store: process.env.MONGO_URL
      ? MongoStore.create({ mongoUrl: process.env.MONGO_URL })
      : undefined,
    cookie: { maxAge: 60 * 60 * 1000, sameSite: "lax" },
  })
);

// Setup routes
setupRoutes(app);

// ================= PRODUCT CATALOG INTEGRATION =================
// Load product routes
const productRoutes = require('./productRoutes');
productRoutes(app);

// Start the server using the PORT from .env file
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
