import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/kanban", requireAuth, (req, res) => {
  res.json(db.prepare("SELECT * FROM kanban_cards WHERE user_id=? ORDER BY column, position ASC").all(req.session.userId!));
});

router.post("/kanban", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { title, notes, column } = req.body as any;
  if (!title) { res.status(400).json({ error: "title required" }); return; }
  const col = column || "Idea";
  const maxPos = (db.prepare("SELECT MAX(position) as m FROM kanban_cards WHERE user_id=? AND column=?").get(uid, col) as any)?.m ?? -1;
  const r = db.prepare("INSERT INTO kanban_cards (user_id, title, notes, column, position) VALUES (?, ?, ?, ?, ?)").run(uid, title, notes || "", col, maxPos + 1);
  res.status(201).json(db.prepare("SELECT * FROM kanban_cards WHERE id=?").get(r.lastInsertRowid));
});

router.patch("/kanban/:id", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const card = db.prepare("SELECT * FROM kanban_cards WHERE id=? AND user_id=?").get(Number(req.params["id"]), uid) as any;
  if (!card) { res.status(404).json({ error: "not found" }); return; }
  const { title, notes, column } = req.body as any;
  db.prepare("UPDATE kanban_cards SET title=?, notes=?, column=? WHERE id=?").run(title ?? card.title, notes ?? card.notes, column ?? card.column, card.id);
  res.json(db.prepare("SELECT * FROM kanban_cards WHERE id=?").get(card.id));
});

router.delete("/kanban/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM kanban_cards WHERE id=? AND user_id=?").run(Number(req.params["id"]), req.session.userId!);
  res.json({ ok: true });
});

export default router;
