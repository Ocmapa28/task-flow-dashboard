import { Router } from "express";
import db from "../lib/db.js";

const router = Router();

router.get("/kanban", (_req, res) => {
  const cards = db.prepare("SELECT * FROM kanban_cards ORDER BY column, position ASC").all();
  res.json(cards);
});

router.post("/kanban", (req, res) => {
  const { title, notes, column } = req.body;
  if (!title) { res.status(400).json({ error: "title required" }); return; }
  const col = column || "Idea";
  const maxPos = (db.prepare("SELECT MAX(position) as m FROM kanban_cards WHERE column = ?").get(col) as any)?.m ?? -1;
  const r = db.prepare(
    "INSERT INTO kanban_cards (title, notes, column, position) VALUES (?, ?, ?, ?)"
  ).run(title, notes || "", col, maxPos + 1);
  const card = db.prepare("SELECT * FROM kanban_cards WHERE id = ?").get(r.lastInsertRowid);
  res.status(201).json(card);
});

router.patch("/kanban/:id", (req, res) => {
  const { title, notes, column } = req.body;
  const card = db.prepare("SELECT * FROM kanban_cards WHERE id = ?").get(Number(req.params.id)) as any;
  if (!card) { res.status(404).json({ error: "not found" }); return; }
  const newCol = column ?? card.column;
  db.prepare(
    "UPDATE kanban_cards SET title = ?, notes = ?, column = ? WHERE id = ?"
  ).run(title ?? card.title, notes ?? card.notes, newCol, card.id);
  res.json(db.prepare("SELECT * FROM kanban_cards WHERE id = ?").get(card.id));
});

router.delete("/kanban/:id", (req, res) => {
  db.prepare("DELETE FROM kanban_cards WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
