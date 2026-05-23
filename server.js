const session = require("express-session");
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use(session({
  secret: "lanki-secret-key",
  resave: false,
  saveUninitialized: false
}));

/* ===================== DATA PATHS ===================== */

const productsPath = "./data/products.json";
const categoriesPath = "./data/categories.json";

/* ===================== ENSURE FILES ===================== */

if (!fs.existsSync("./data")) {
  fs.mkdirSync("./data");
}

if (!fs.existsSync(productsPath)) {
  fs.writeFileSync(productsPath, "[]");
}

if (!fs.existsSync(categoriesPath)) {
  fs.writeFileSync(
    categoriesPath,
    JSON.stringify(
      {
        home: [],
        style: []
      },
      null,
      2
    )
  );
}

if (!fs.existsSync("./public/uploads")) {
  fs.mkdirSync("./public/uploads", { recursive: true });
}

/* ===================== MULTER ===================== */

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "public/uploads"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname))
});

const upload = multer({ storage });

/* ===================== HELPERS ===================== */

function getProducts() {
  return JSON.parse(fs.readFileSync(productsPath));
}

function saveProducts(data) {
  fs.writeFileSync(productsPath, JSON.stringify(data, null, 2));
}

function getCategories() {
  return JSON.parse(fs.readFileSync(categoriesPath));
}

function saveCategories(data) {
  fs.writeFileSync(categoriesPath, JSON.stringify(data, null, 2));
}

/* ===================== PRODUCTS ===================== */

// GET ALL PRODUCTS
app.get("/products", (req, res) => {
  res.json(getProducts());
});

// ADD PRODUCT
app.post("/admin/add-product", upload.single("image"), (req, res) => {
  try {
    const {
      name,
      description,
      collection,
      category,
      currency
    } = req.body;

    const variants = JSON.parse(req.body.variants || "[]");

    if (!req.file) {
      return res.status(400).send("Resim gerekli");
    }

    const products = getProducts();

    const youtubeVideoId = req.body.youtubeVideoId;

    const newProduct = {
  id: Date.now(),
  name,
  description,
  collection,
  category,
  currency,
  image: "/uploads/" + req.file.filename,
  variants,
  clicks: 0,
  youtubeVideoId: youtubeVideoId || ""
};

    products.push(newProduct);
    saveProducts(products);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).send("Server error");
  }
});

// DELETE PRODUCT
app.delete("/admin/delete-product/:id", (req, res) => {
  const id = parseInt(req.params.id);
  let products = getProducts();

  const product = products.find(p => p.id === id);
  if (!product) return res.status(404).send("Bulunamadı");

  const imagePath = "./public" + product.image;
  if (fs.existsSync(imagePath)) {
    fs.unlinkSync(imagePath);
  }

  products = products.filter(p => p.id !== id);
  saveProducts(products);

  res.json({ success: true });
});

/* ===================== CATEGORIES ===================== */

// GET ALL
app.get("/categories", (req, res) => {
  res.json(getCategories());
});

// ADD CATEGORY
app.post("/admin/add-category", (req, res) => {
  const { collection, name } = req.body;

  if (!collection || !name) {
    return res.status(400).send("Eksik bilgi");
  }

  const categories = getCategories();

  categories[collection].push(name);
  saveCategories(categories);

  res.json({ success: true });
});

// DELETE CATEGORY
app.delete("/admin/delete-category", (req, res) => {
  const { collection, name } = req.body;

  const categories = getCategories();

  categories[collection] = categories[collection].filter(
    c => c !== name
  );

  saveCategories(categories);

  res.json({ success: true });
});

/* ===================== STOCK UPDATE ===================== */

app.post("/update-stock", (req, res) => {
  try {
    const { productId, variantIndex, change } = req.body;

    const products = getProducts();
    const product = products.find(p => p.id == productId);

    if (!product) return res.status(404).send("Ürün bulunamadı");

    const variant = product.variants[variantIndex];
    if (!variant) return res.status(404).send("Varyant bulunamadı");

    variant.stock = parseInt(variant.stock) + parseInt(change);

    if (variant.stock < 0) variant.stock = 0;

    saveProducts(products);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).send("Stock update error");
  }
});

/* ===================== PRODUCT CLICK ===================== */

app.post("/product-click/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const products = getProducts();

    const product = products.find(p => p.id === id);
    if (!product) return res.status(404).send("Ürün bulunamadı");

    if (!product.clicks) product.clicks = 0;
    product.clicks += 1;

    saveProducts(products);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).send("Click error");
  }
});

/* ===================== ADMIN LOGIN ===================== */

const ADMIN_USER = process.env.ADMIN_USER;
const ADMIN_PASS = process.env.ADMIN_PASS;

app.post("/admin-login", (req, res) => {
  const { username, password } = req.body;

  if (username === ADMIN_USER && password === ADMIN_PASS) {
    req.session.isAdmin = true;
    return res.json({ success: true });
  }

  res.status(401).json({ success: false });
});

/* ===================== ADMIN PROTECTION ===================== */

app.get("/admin.html", (req, res) => {
  if (!req.session.isAdmin) {
    return res.redirect("/login.html");
  }

  res.sendFile(path.join(__dirname, "admin/admin.html"));
});

/* ===================== START ===================== */

/* ===================== START ===================== */

app.listen(PORT, () => {
  console.log("Server running: http://localhost:" + PORT);
});
