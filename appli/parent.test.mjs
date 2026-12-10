// Lancer avec : npm test
import test from "node:test";
import assert from "node:assert/strict";
import { creerSessions, autorise, fileUneParUne, delaiEchec } from "./parent.mjs";

const MIN = 60e3;
const horloge = () => { let t = 1000; return { maintenant: () => t, avance: ms => { t += ms; } }; };
const recompenses = { r1: { titre: "Glace", cout: 30 } };
const base = { pinDefini: true, parent: false, recompenses, existant: null };
const a = o => autorise({ ...base, ...o });

test("une session ouverte est valide", () => {
  const s = creerSessions();
  const j = s.ouvrir();
  assert.match(j, /^[0-9a-f]{64}$/);
  assert.equal(s.valide(j), true);
});
test("la session expire après 15 minutes sans usage", () => {
  const h = horloge();
  const s = creerSessions({ maintenant: h.maintenant });
  const j = s.ouvrir();
  h.avance(15 * MIN + 1);
  assert.equal(s.valide(j), false);
});
test("chaque usage prolonge la session", () => {
  const h = horloge();
  const s = creerSessions({ maintenant: h.maintenant });
  const j = s.ouvrir();
  h.avance(14 * MIN);
  assert.equal(s.valide(j), true);
  h.avance(14 * MIN);
  assert.equal(s.valide(j), true);
});
test("fermer invalide la session", () => {
  const s = creerSessions();
  const j = s.ouvrir();
  s.fermer(j);
  assert.equal(s.valide(j), false);
});
test("jeton vide, absent ou inconnu : refusé", () => {
  const s = creerSessions();
  assert.equal(s.valide(""), false);
  assert.equal(s.valide(undefined), false);
  assert.equal(s.valide("inconnu"), false);
});

test("sans code parent défini, tout est permis", () => {
  assert.equal(a({ pinDefini: false, col: "recompenses", id: "r1", data: { titre: "x", cout: 1 } }), null);
  assert.equal(a({ pinDefini: false, col: "config", id: "pin", data: {} }), null);
});
test("récompenses, config/main et programme demandent le parent", () => {
  assert.equal(a({ col: "recompenses", id: "r1", data: { titre: "x", cout: 1 } }), "parent");
  assert.equal(a({ col: "recompenses", id: "r1", suppression: true }), "parent");
  assert.equal(a({ col: "config", id: "main", data: {} }), "parent");
  assert.equal(a({ col: "programme", id: "x", data: {} }), "parent");
  assert.equal(a({ col: "recompenses", id: "r1", data: { titre: "x", cout: 1 }, parent: true }), null);
});
test("les signalements de questions sont réservés au parent", () => {
  assert.equal(a({ col: "signalements", id: "q1-0", data: { motif: "mal-posee" } }), "parent");
  assert.equal(a({ col: "signalements", id: "q1-0", suppression: true }), "parent");
  assert.equal(a({ col: "signalements", id: "q1-0", data: { motif: "mal-posee" }, parent: true }), null);
});
test("config/pin est refusé même avec le jeton", () => {
  assert.equal(a({ col: "config", id: "pin", data: {}, parent: true }), "parent");
});

test("achats : une demande de récompense au bon prix passe sans jeton", () => {
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "r1", cout: 30, statut: "demandé" } }), null);
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "r1", cout: "30", statut: "demandé" } }), null);
});
test("achats : un cadeau de palier passe sans jeton", () => {
  assert.equal(a({ col: "achats", id: "a2", data: { cout: 0, palier: 10, statut: "demandé" } }), null);
});
test("achats : mauvais prix, statut, existant ou suppression demandent le parent", () => {
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "r1", cout: 5, statut: "demandé" } }), "parent");
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "zz", cout: 30, statut: "demandé" } }), "parent");
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "r1", cout: 30, statut: "validé" } }), "parent");
  assert.equal(a({ col: "achats", id: "a1", data: { cout: 0, statut: "demandé" } }), "parent");
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "r1", cout: 30, statut: "demandé" }, existant: { statut: "demandé" } }), "parent");
  assert.equal(a({ col: "achats", id: "a1", suppression: true }), "parent");
});
test("achats : avec le jeton, on valide", () => {
  assert.equal(a({ col: "achats", id: "a1", data: { recompenseId: "r1", cout: 30, statut: "validé" }, existant: { statut: "demandé" }, parent: true }), null);
});

test("quiz : score au-dessus du total refusé", () => {
  assert.equal(a({ col: "quiz", id: "q", data: { score: 13, total: 12 } }), "invalide");
});
test("quiz : plafond d'étoiles", () => {
  assert.equal(a({ col: "quiz", id: "q", data: { score: 12, total: 12, etoiles: 38 } }), null);
  assert.equal(a({ col: "quiz", id: "q", data: { score: 12, total: 12, etoiles: 39 } }), "invalide");
  assert.equal(a({ col: "quiz", id: "q", data: { score: 12, total: 12, etoiles: 39 }, parent: true }), "invalide");
});
test("quiz en cours sans total ni étoiles : pas de contrôle", () => {
  assert.equal(a({ col: "quiz", id: "q", data: { questions: [], termine: false } }), null);
  assert.equal(a({ col: "quiz", id: "q", data: { score: 3, termine: false } }), null);
});
test("une suppression n'est pas soumise aux contrôles de bon sens", () => {
  assert.equal(a({ col: "quiz", id: "q", suppression: true }), null);
  assert.equal(a({ col: "notes", id: "n", suppression: true }), null);
});

test("notes : valeurs incohérentes refusées", () => {
  assert.equal(a({ col: "notes", id: "n", data: { valeur: 21, sur: 20 } }), "invalide");
  assert.equal(a({ col: "notes", id: "n", data: { valeur: 5, sur: 0 } }), "invalide");
  assert.equal(a({ col: "notes", id: "n", data: { valeur: -1, sur: 20 } }), "invalide");
  assert.equal(a({ col: "notes", id: "n", data: { valeur: 20, sur: 20 } }), null);
});

test("les autres collections restent libres", () => {
  assert.equal(a({ col: "config", id: "badges", data: {} }), null);
  assert.equal(a({ col: "config", id: "etoile-jour", data: {} }), null);
  assert.equal(a({ col: "config", id: "vac-2026", data: {} }), null);
  assert.equal(a({ col: "devoirs", id: "d", data: {} }), null);
  assert.equal(a({ col: "lecons", id: "l", data: {} }), null);
  assert.equal(a({ col: "routine", id: "r", data: {} }), null);
});

test("fileUneParUne : les tâches ne se chevauchent pas", async () => {
  const run = fileUneParUne();
  let actives = 0, max = 0;
  const tache = v => async () => {
    actives++; max = Math.max(max, actives);
    await new Promise(r => setTimeout(r, 10));
    actives--;
    return v;
  };
  const res = await Promise.all([run(tache(1)), run(tache(2)), run(tache(3))]);
  assert.deepEqual(res, [1, 2, 3]);
  assert.equal(max, 1);
});
test("fileUneParUne : une tâche qui échoue ne bloque pas la suivante", async () => {
  const run = fileUneParUne();
  const p1 = run(async () => { throw new Error("raté"); });
  const p2 = run(async () => "ok");
  await assert.rejects(p1, /raté/);
  assert.equal(await p2, "ok");
});

test("cadeau de niveau : coût 0 avec palier, récompense du catalogue", () => {
  const cadeau = { recompenseId: "r1", titre: "Cadeau du niveau 5 : Glace", cout: 0, palier: 5, statut: "demandé", date: "2026-11-08", createdAt: 1 };
  assert.equal(a({ col: "achats", id: "x", data: cadeau }), null);
  assert.equal(a({ col: "achats", id: "x", data: { ...cadeau, palier: 0 } }), "parent");
  assert.equal(a({ col: "achats", id: "x", data: { ...cadeau, recompenseId: "inconnue" } }), "parent");
  assert.equal(a({ col: "achats", id: "x", data: { recompenseId: "inconnue", cout: 30, statut: "demandé" } }), "parent");
});
test("anciens quiz : réécrits sans changer score/total/etoiles, ils passent", () => {
  const vieux = { score: 8, total: 8, etoiles: 35 };
  assert.equal(a({ col: "quiz", id: "q", existant: vieux, data: { ...vieux, competences: ["x"] } }), null);
  assert.equal(a({ col: "quiz", id: "q", existant: vieux, data: { ...vieux, etoiles: 36 } }), "invalide");
  assert.equal(a({ col: "quiz", id: "q", existant: null, data: vieux }), "invalide");
});
test("anciennes notes : réécrites sans changer valeur/sur, elles passent", () => {
  const vieille = { valeur: 25, sur: 20 };
  assert.equal(a({ col: "notes", id: "n", existant: vieille, data: { ...vieille, matiere: "maths" } }), null);
  assert.equal(a({ col: "notes", id: "n", existant: vieille, data: { valeur: 26, sur: 20 } }), "invalide");
});
test("delaiEchec : double à chaque échec, plafonné à une minute", () => {
  assert.equal(delaiEchec(1), 1000);
  assert.equal(delaiEchec(2), 2000);
  assert.equal(delaiEchec(7), 60000);
  assert.equal(delaiEchec(10), 60000);
});

test("l'enfant peut changer seulement son monde et le clair / sombre dans config/main", () => {
  const existant = { id: "main", prenom: "Léo", skin: "manga", theme: "auto" };
  assert.equal(a({ col: "config", id: "main", existant, data: { ...existant, skin: "galaxie" } }), null);
  assert.equal(a({ col: "config", id: "main", existant, data: { ...existant, skin: "galaxie", prenom: "Zoé" } }), "parent");
  assert.equal(a({ col: "config", id: "main", existant, data: { ...existant, skin: "<script>" } }), "parent");
  assert.equal(a({ col: "config", id: "main", data: { skin: "galaxie" } }), "parent");
  assert.equal(a({ col: "config", id: "main", existant, data: { ...existant, theme: "sombre" } }), null);
  assert.equal(a({ col: "config", id: "main", existant, data: { ...existant, theme: 3 } }), "parent");
});

test("une leçon close sans quiz : seulement avec le code parent", () => {
  const close = { leconIds: ["l"], score: 0, total: 0, etoiles: 0, termine: false, valide: true, cloture: true };
  assert.equal(a({ col: "quiz", id: "q", data: close }), "parent");
  assert.equal(a({ col: "quiz", id: "q", existant: close, data: { ...close, valide: false } }), "parent");
  assert.equal(a({ col: "quiz", id: "q", existant: close, suppression: true }), "parent");
  assert.equal(a({ col: "quiz", id: "q", data: close, parent: true }), null);
  assert.equal(a({ col: "quiz", id: "q", existant: close, suppression: true, parent: true }), null);
  // Le quiz de clôture de l'enfant, lui, reste libre.
  assert.equal(a({ col: "quiz", id: "q", data: { score: 7, total: 8, etoiles: 12, termine: true, cloture: true } }), null);
});
