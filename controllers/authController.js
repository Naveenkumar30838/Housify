const { queryDatabase } = require("../config/database");
const crypto = require("crypto");
const { promisify } = require("util");
const scrypt = promisify(crypto.scrypt);
const { v4: uuidv4 } = require("uuid");

const hashPassword = async (password, salt = crypto.randomBytes(16).toString("hex")) => {
  const hash = await scrypt(password, salt, 32, { N: 131072, maxmem: 256 * 1024 * 1024 });
  return ["scrypt", salt, hash.toString("hex")].join("$");
};

const startSession = (req, res, user) => {
  const cart = req.session.cart;
  req.session.regenerate((err) => {
    if (err) return res.status(500).send("Error starting session");
    req.session.userId = user.USER_ID;
    req.session.name = user.NAME;
    req.session.email = user.EMAIL;
    req.session.cart = cart;
    res.redirect("/");
  });
};

const authController = {
  // GET /signup
  getSignup: (req, res) => {
    res.render("signup.ejs", { user: req.user });
  },

  // GET /login
  getLogin: (req, res) => {
    res.render("login.ejs", { user: req.user });
  },

  // POST /login
  postLogin: async (req, res) => {
    try {
      const { email, password } = req.body || {};
      if (typeof email !== "string" || typeof password !== "string" || !password) {
        return res.status(400).send("Email and password required");
      }
      const query = "SELECT USER_ID, NAME, EMAIL, PASSWORD FROM USER WHERE EMAIL = ?";
      const [user] = await queryDatabase(query, [email]);
      const hashed = user && /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(user.PASSWORD);
      if (user && !hashed && user.PASSWORD.length > 50) {
        return res.render("alert.ejs", { url: "/login", message: "Invalid user" });
      }
      const candidate = hashed ? await hashPassword(password, user.PASSWORD.split("$")[1]) : password;

      if (!user || Buffer.byteLength(candidate) !== Buffer.byteLength(user.PASSWORD) ||
          !crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(user.PASSWORD))) {
        return res.render("alert.ejs", { url: "/login", message: "Invalid user" });
      }

      if (!hashed) {
        await queryDatabase("UPDATE USER SET PASSWORD = ? WHERE USER_ID = ?", [
          await hashPassword(password), user.USER_ID,
        ]);
      }
      startSession(req, res, user);
    } catch (error) {
      console.error("Error in postLogin:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // POST /signup
  postSignup: async (req, res) => {
    try {
      const { name, email, password, phone, income } = req.body || {};
      if (typeof name !== "string" || !name || typeof email !== "string" || !email || typeof password !== "string" || !password) {
        return res.status(400).send("Name, email and password required");
      }

      const query = `SELECT count(USER_ID) FROM USER WHERE EMAIL=?`;
      const resp = await queryDatabase(query, [email]);

      if (resp[0]["count(USER_ID)"] > 0) {
        // user Already Exists
        res.status(400).send("Email Already in Use");
      } else {
        // SAVE User, create express session and save the session in Mongo
        const userId = uuidv4();
        const formattedIncome = income ? parseFloat(income) : null;

        const insertQuery = `
          INSERT INTO USER (USER_ID, NAME, EMAIL, PASSWORD, PHONE, INCOME)
          VALUES (?, ?, ?, ?, ?, ?)
        `;
        await queryDatabase(insertQuery, [
          userId,
          name,
          email,
          await hashPassword(password),
          phone || null,
          formattedIncome,
        ]);

        startSession(req, res, { USER_ID: userId, NAME: name, EMAIL: email });
      }
    } catch (error) {
      console.error("Error in postSignup:", error);
      res.status(500).send("Internal Server Error");
    }
  },

  // GET /logout
  logout: async (req, res) => {
    try {
      req.session.destroy((err) => {
        if (err) {
          res.send("Error in logout");
        } else {
          res.redirect("/");
        }
      });
    } catch (error) {
      console.error("Error in logout:", error);
      res.status(500).send("Internal Server Error");
    }
  },
};

module.exports = authController;
