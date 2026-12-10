// Lancer avec : npm test
import test from "node:test";
import assert from "node:assert/strict";
import "./public/cahier.js";

const { leconsLiees, clotureCahier } = globalThis;
const P = [
  { id: "gram1", matiere: "francais", objectifs: ["francais-5-1", "francais-5-2", "francais-5-3"] },
  { id: "conj7", matiere: "francais", objectifs: ["francais-5-1", "francais-8-9"] },
  { id: "orth1", matiere: "francais", objectifs: ["francais-7-6"] },
  { id: "orth4", matiere: "francais", objectifs: ["francais-4-6"] },
  { id: "h1", matiere: "histoire", objectifs: ["histoire-1-1"] },
];
const ids = l => leconsLiees(l, P).map(c => c.id);
const phrases = { matiere: "francais", date: "2026-09-07", competences: ["francais-5-1", "francais-5-2", "francais-2-1"] };
const dictee = { matiere: "francais", date: "2026-09-07", competences: ["francais-7-6", "francais-4-6"] };
const closes = d => c => d[c.id] || null;

test("la leçon qui partage le plus d'objectifs est la principale ; à égalité, toutes", () => {
  assert.deepEqual(ids(phrases), ["gram1"]);
  assert.deepEqual(ids(dictee), ["orth1", "orth4"]);
});
test("un lien trop faible ou dans une autre matière ne compte pas", () => {
  assert.deepEqual(ids({ matiere: "histoire", competences: ["histoire-1-1", "histoire-1-2", "histoire-1-3"] }), []);
  assert.deepEqual(ids({ matiere: "histoire", competences: ["histoire-1-1", "francais-5-1", "francais-5-2"] }), ["h1"]);
  assert.deepEqual(ids({ matiere: "anglais", competences: ["francais-5-1"] }), []);
  assert.deepEqual(ids({ matiere: "francais" }), []);
});
test("la leçon du cahier se clôt quand toutes ses leçons liées sont closes", () => {
  assert.equal(clotureCahier(phrases, P, closes({ gram1: "2026-12-10" })).date, "2026-12-10");
  assert.equal(clotureCahier(phrases, P, closes({ conj7: "2026-12-10" })), null);
  assert.equal(clotureCahier(dictee, P, closes({ orth1: "2026-12-10" })), null);
  assert.equal(clotureCahier(dictee, P, closes({ orth1: "2026-12-10", orth4: "2026-11-02" })).date, "2026-12-10");
});
test("une leçon du cahier faite après la clôture reste ouverte", () => {
  assert.equal(clotureCahier({ ...phrases, date: "2026-12-14" }, P, closes({ gram1: "2026-12-10" })), null);
  assert.ok(clotureCahier({ ...phrases, date: "2026-12-10" }, P, closes({ gram1: "2026-12-10" })));
});
