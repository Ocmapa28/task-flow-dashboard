import { Router } from "express";
import crypto from "crypto";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/payments/plan", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const user = db.prepare("SELECT plan FROM users WHERE id=?").get(uid) as any;
  res.json({ plan: user?.plan ?? "free" });
});

router.post("/payments/create-order", requireAuth, async (req, res) => {
  const uid = req.session.userId!;
  const keyId = process.env["RAZORPAY_KEY_ID"];
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];

  if (!keyId || !keySecret) {
    res.status(500).json({ error: "Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to environment variables." });
    return;
  }

  const { plan = "monthly" } = req.body as { plan: string };
  const amount = plan === "yearly" ? 79900 : 9900; // paise

  try {
    const Razorpay = (await import("razorpay")).default;
    const rz = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await rz.orders.create({
      amount,
      currency: "INR",
      receipt: `ff_${uid}_${Date.now()}`,
      notes: { userId: String(uid), plan },
    });
    res.json({ orderId: order.id, amount, keyId, plan });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to create order" });
  }
});

router.post("/payments/verify", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body as any;
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];

  if (!keySecret) { res.status(500).json({ error: "Razorpay not configured" }); return; }
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    res.status(400).json({ error: "Missing payment fields" }); return;
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expected = crypto.createHmac("sha256", keySecret).update(body).digest("hex");

  if (expected !== razorpay_signature) {
    res.status(400).json({ error: "Payment verification failed. Invalid signature." }); return;
  }

  db.prepare("UPDATE users SET plan='pro' WHERE id=?").run(uid);
  const user = db.prepare("SELECT id, name, email, plan, created_at FROM users WHERE id=?").get(uid) as any;
  res.json({ success: true, user });
});

// Razorpay webhook (for server-side confirmation)
router.post("/payments/webhook", (req, res) => {
  const keySecret = process.env["RAZORPAY_WEBHOOK_SECRET"] || process.env["RAZORPAY_KEY_SECRET"];
  if (!keySecret) { res.status(200).json({ ok: true }); return; }

  const signature = req.headers["x-razorpay-signature"] as string;
  const body = JSON.stringify(req.body);
  const expected = crypto.createHmac("sha256", keySecret).update(body).digest("hex");

  if (signature !== expected) { res.status(400).json({ error: "Invalid webhook signature" }); return; }

  const event = req.body;
  if (event.event === "payment.captured") {
    const notes = event.payload?.payment?.entity?.notes;
    const userId = notes?.userId ? parseInt(notes.userId) : null;
    if (userId) db.prepare("UPDATE users SET plan='pro' WHERE id=?").run(userId);
  }

  res.json({ ok: true });
});

export default router;
