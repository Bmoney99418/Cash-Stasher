import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SERPAPI_KEY = process.env.SERPAPI_KEY;
const SEARCH_TIMEOUT_MS = 15_000;

app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "https:", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"]
    }
  }
}));
app.use(express.static("public", { maxAge: "1h", etag: true }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false }));

const cleanText = (value, max = 300) => String(value ?? "").replace(/[<>]/g, "").trim().slice(0, max);

function parseShipping(deliveryText = "") {
  const raw = cleanText(deliveryText, 300);
  const s = raw.toLowerCase();
  if (!s) return { amount: null, label: "Shipping not listed" };
  if (/free (delivery|shipping)/.test(s) && !/(on \$|over \$|orders? over|orders? of)/.test(s)) {
    return { amount: 0, label: "Free shipping" };
  }
  const match = s.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
  if (match && /(delivery|shipping|ship)/.test(s) && !/(free delivery on|free shipping on)/.test(s)) {
    const amount = Number(match[1]);
    return { amount, label: `Shipping $${amount.toFixed(2)}` };
  }
  return { amount: null, label: raw || "Shipping not listed" };
}

function normalizeOffer(item, index) {
  const price = Number(item.extracted_price);
  if (!Number.isFinite(price) || price < 0) return null;
  const ship = parseShipping(item.delivery);
  const total = ship.amount === null ? null : Math.round((price + ship.amount) * 100) / 100;
  return {
    id: `${cleanText(item.product_id || "offer", 80)}-${index}`,
    title: cleanText(item.title || "Product listing", 240),
    merchant: cleanText(item.source || "Retailer not specified", 100),
    price,
    shipping: ship.amount,
    shippingLabel: ship.label,
    total,
    totalLabel: total === null ? "Total not confirmed" : `$${total.toFixed(2)}`,
    condition: cleanText(item.second_hand_condition || "Not specified", 80),
    rating: Number.isFinite(Number(item.rating)) ? Number(item.rating) : null,
    reviews: Number.isFinite(Number(item.reviews)) ? Number(item.reviews) : null,
    image: typeof item.thumbnail === "string" && item.thumbnail.startsWith("https://") ? item.thumbnail : null,
    url: typeof item.product_link === "string" && item.product_link.startsWith("https://") ? item.product_link : null,
    note: total === null ? "Shipping was not confirmed. Check checkout before deciding which offer is cheapest." : ""
  };
}

app.get("/api/health", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ ok: true, providerConfigured: Boolean(SERPAPI_KEY), provider: "Google Shopping via SerpApi" });
});

app.get("/api/search", async (req, res) => {
  const q = cleanText(req.query.q, 160);
  const condition = ["new", "used", "any"].includes(req.query.condition) ? req.query.condition : "new";
  const budgetRaw = req.query.budget;
  const budget = budgetRaw === undefined || budgetRaw === "" ? null : Number(budgetRaw);

  if (!q) return res.status(400).json({ error: "Enter a product to search for." });
  if (budget !== null && (!Number.isFinite(budget) || budget < 0 || budget > 1_000_000)) {
    return res.status(400).json({ error: "Enter a valid budget between $0 and $1,000,000." });
  }
  if (!SERPAPI_KEY) {
    return res.status(503).json({ error: "Live search is not configured. Add SERPAPI_KEY in the server's private environment settings." });
  }

  const searchQuery = condition === "new" ? `${q} new` : condition === "used" ? `${q} used refurbished` : q;
  const params = new URLSearchParams({ engine: "google_shopping", q: searchQuery, gl: "us", hl: "en", api_key: SERPAPI_KEY });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);

  try {
    const response = await fetch(`https://serpapi.com/search.json?${params}`, { signal: controller.signal });
    const data = await response.json();
    if (!response.ok || data.error) {
      return res.status(502).json({ error: cleanText(data.error || "The shopping provider could not complete the search.", 240) });
    }

    let offers = (Array.isArray(data.shopping_results) ? data.shopping_results : [])
      .map(normalizeOffer).filter(Boolean);

    if (condition === "new") offers = offers.filter(o => !/used|refurbished|pre-owned|open box/i.test(o.condition));
    if (condition === "used") offers = offers.filter(o => /used|refurbished|pre-owned|open box/i.test(o.condition));

    if (budget !== null) {
      // Unknown shipping is shown only when the item price itself is within budget;
      // the interface clearly warns that the final total may exceed the budget.
      offers = offers.filter(o => (o.total ?? o.price) <= budget);
    }

    offers.sort((a, b) => {
      if (a.total !== null && b.total !== null) return a.total - b.total;
      if (a.total !== null) return -1;
      if (b.total !== null) return 1;
      return a.price - b.price;
    });

    res.set("Cache-Control", "no-store");
    res.json({
      query: searchQuery,
      searchedAt: new Date().toISOString(),
      provider: "Google Shopping via SerpApi",
      count: offers.length,
      offers,
      disclaimer: "Prices and stock can change. Listings with unknown shipping are ranked after offers with a known total. Confirm the final checkout total, seller, condition and return policy."
    });
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    res.status(timedOut ? 504 : 502).json({ error: timedOut ? "The product search timed out. Please try again." : "Product search is temporarily unavailable. Please try again." });
  } finally {
    clearTimeout(timeout);
  }
});

app.get("*", (_req, res) => res.sendFile(new URL("./public/index.html", import.meta.url).pathname));

app.listen(PORT, "0.0.0.0", () => console.log(`Cash Stasher is running on port ${PORT}`));
