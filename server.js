const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
app.use(cors());
app.use(express.json());

const SECRET_KEY = "rahasia_oximeter";

// ==================
// KONEKSI DATABASE
// ==================
mongoose.connect(
  "mongodb+srv://OximeterDigital:Ramadino27@cluster0.9qfdffd.mongodb.net/?appName=Cluster0"
)
.then(() => console.log("Database terhubung"))
.catch(err => console.log(err));

// ==================
// SCHEMA USER
// ==================
const UserSchema = new mongoose.Schema({
  username: String,
  password: String,
  deviceId: String   // ID alat ESP32
});

const User = mongoose.model("User", UserSchema);

// ==================
// SCHEMA SENSOR
// ==================
const SensorSchema = new mongoose.Schema({
  deviceId: String,
  spo2: Number,
  bpm: Number,
  timestamp: { type: Date, default: Date.now }
});

const Sensor = mongoose.model("Sensor", SensorSchema);

// ==================
// MIDDLEWARE AUTH (DASHBOARD)
// ==================
function auth(req, res, next) {
  const token = req.headers.authorization;
  if (!token) return res.status(401).send("Token tidak ada");

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.deviceId = decoded.deviceId;
    next();
  } catch {
    res.status(401).send("Token tidak valid");
  }
}

// ==================
// TEST API
// ==================
app.get("/", (req, res) => {
  res.send("API Oximeter Jalan");
});

// ==================
// REGISTER USER
// ==================
app.post("/api/register", async (req, res) => {
  const { username, password, deviceId } = req.body;

  const hash = await bcrypt.hash(password, 10);

  await User.create({
    username,
    password: hash,
    deviceId
  });

  res.send("User berhasil dibuat");
});

// ==================
// LOGIN USER
// ==================
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;

  const user = await User.findOne({ username });
  if (!user) return res.status(401).send("User tidak ditemukan");

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).send("Password salah");

  const token = jwt.sign(
    {
      userId: user._id,
      deviceId: user.deviceId
    },
    SECRET_KEY,
    { expiresIn: "1d" }
  );

  res.json({ token });
});

// ==================
// SIMPAN DATA SENSOR (ESP32)
// ==================
app.post("/api/data", async (req, res) => {
  const { deviceId, spo2, bpm } = req.body;

  await Sensor.create({
    deviceId,
    spo2,
    bpm
  });

  res.send("Data tersimpan");
});

// ==================
// AMBIL DATA SENSOR (DASHBOARD)
// ==================
app.get("/api/data", auth, async (req, res) => {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const data = await Sensor.find({
    deviceId: req.deviceId,
    timestamp: { $gte: yesterday }
  }).sort({ timestamp: 1 });

  res.json(data);
});

// ==================
app.listen(3000, () => {
  console.log("Server jalan di http://localhost:3000");
});

// endpoint khusus ESP32 (tanpa token)
app.post("/api/esp/data", async (req, res) => {
    try {
      await Sensor.create(req.body);
      res.json({ status: "ok" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  