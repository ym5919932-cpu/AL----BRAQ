require("dotenv").config();
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "applications.json");

if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET) {
  console.error("يرجى إعداد ADMIN_PASSWORD و SESSION_SECRET في ملف .env");
  process.exit(1);
}
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", "utf8");

function readApps() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { return []; }
}
function writeApps(items) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), "utf8");
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.admin === true) return next();
  return res.status(401).json({ error: "يلزم تسجيل دخول الإدارة." });
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "30kb" }));
app.use(session({
  name: "burq.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const applicationLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

app.post("/api/applications", applicationLimiter, async (req, res) => {
  const { name, age, discord, country, experience, reason } = req.body || {};
  if (![name, age, discord, country, reason].every(v => typeof v === "string" && v.trim())) {
    return res.status(400).json({ error: "يرجى تعبئة جميع الحقول المطلوبة." });
  }
  if (name.trim().length > 70 || discord.trim().length > 80 || country.trim().length > 60 ||
      reason.trim().length > 1000 || (experience || "").length > 1000) {
    return res.status(400).json({ error: "بعض الحقول أطول من المسموح." });
  }
  const numericAge = Number(age);
  if (!Number.isInteger(numericAge) || numericAge < 10 || numericAge > 99) {
    return res.status(400).json({ error: "العمر غير صحيح." });
  }
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name: name.trim(), age: numericAge, discord: discord.trim(),
    country: country.trim(), experience: String(experience || "").trim(),
    reason: reason.trim(), status: "قيد المراجعة",
    createdAt: new Date().toISOString()
  };
  const apps = readApps();
  apps.unshift(item);
  writeApps(apps);

  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (webhook) {
    try {
      const payload = {
        username: "بوابة دولة برق",
        embeds: [{
          title: "📨 طلب تقديم جديد",
          color: 0x55BDEB,
          fields: [
            { name: "الاسم", value: item.name, inline: true },
            { name: "العمر", value: String(item.age), inline: true },
            { name: "الدولة", value: item.country, inline: true },
            { name: "ديسكورد", value: item.discord, inline: true },
            { name: "الخبرات", value: item.experience || "لم يذكر" },
            { name: "سبب التقديم", value: item.reason }
          ],
          timestamp: item.createdAt,
          footer: { text: "نظام تقديم دولة برق" }
        }]
      };
      const r = await fetch(webhook, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!r.ok) console.error("Discord webhook returned:", r.status);
    } catch (e) { console.error("Webhook error:", e.message); }
  }
  res.json({ ok: true, message: "تم إرسال طلبك بنجاح. بالتوفيق!" });
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const password = req.body && req.body.password;
  if (typeof password !== "string" || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "كلمة المرور غير صحيحة." });
  }
  req.session.admin = true;
  res.json({ ok: true });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});
app.get("/api/admin/me", (req, res) => res.json({ loggedIn: !!(req.session && req.session.admin) }));
app.get("/api/admin/applications", requireAdmin, (req, res) => res.json(readApps()));
app.patch("/api/admin/applications/:id", requireAdmin, (req, res) => {
  const allowed = ["قيد المراجعة", "مقبول", "مرفوض"];
  const status = req.body && req.body.status;
  if (!allowed.includes(status)) return res.status(400).json({ error: "حالة غير صالحة." });
  const apps = readApps();
  const found = apps.find(x => x.id === req.params.id);
  if (!found) return res.status(404).json({ error: "الطلب غير موجود." });
  found.status = status;
  writeApps(apps);
  res.json({ ok: true });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`Burq State website running: http://localhost:${PORT}`));
