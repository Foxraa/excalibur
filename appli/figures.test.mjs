// Lancer avec : npm test
import test from "node:test";
import assert from "node:assert/strict";
import "./public/figures.js";

const { normaliser, decrire, controler, svg } = globalThis.FIGURES;
const fig = f => { const r = normaliser(f); assert.ok(r.figure, r.refus); return r.figure; };
// Triangle rectangle en A, angle obtus en D sur le quadrilatère.
const TRI = { points: { A: [0, 0], B: [6, 0], C: [0, 4] }, polygones: ["ABC"], angles: ["BAC"] };
const CARRE = { points: { A: [0, 0], B: [4, 0], C: [4, 4], D: [0, 4] }, polygones: ["ABCD"] };
const ANGLES = { points: { A: [0, 0], B: [5, 0], C: [4, 3], D: [-3, 3] }, segments: ["AB", "AC", "AD"] };
const q = (question, extra) => ({ type: "qcm", question, ...extra });

test("une figure mal décrite est refusée avec une raison", () => {
  assert.ok(normaliser({ points: { A: [0, 0] }, segments: [] }).refus);
  assert.ok(normaliser({ points: { A: [0, 0], B: [1, 1] } }).refus, "rien n'est tracé");
  assert.ok(normaliser({ points: { A: [0, 0], B: [1, 1] }, segments: ["AC"] }).refus, "point inconnu");
  assert.ok(normaliser({ points: { AB: [0, 0], C: [1, 1] }, segments: ["ABC"] }).refus);
  assert.ok(normaliser({ points: { A: [0, 0], B: [2, 0], C: [4, 0] }, polygones: ["ABC"] }).refus, "aplati");
  assert.ok(normaliser({ points: { A: [0, 0], B: [4, 4], C: [4, 0], D: [0, 4] }, polygones: ["ABCD"] }).refus, "côtés croisés");
  assert.ok(normaliser({ points: { A: [0, 0], B: [4, 0], C: [0, 3] }, segments: ["AB"], angles: ["BAC"] }).refus, "côté non tracé");
  assert.ok(normaliser('{"points":{"A":[0,0],"B":[3,0]},"segments":["AB"]}').figure, "le JSON en texte est lu");
});

test("la description donne les mesures calculées", () => {
  const d = decrire(fig(TRI));
  assert.match(d, /triangle ABC : rectangle en A/);
  assert.match(d, /angle BAC = 90° \(droit, marqué par un petit carré\)/);
  assert.match(decrire(fig(CARRE)), /quadrilatère ABCD : carré/);
});

test("« le carré ABCD » ou « le triangle rectangle ABC » : la figure doit l'être", () => {
  const rect = fig({ points: { A: [0, 0], B: [6, 0], C: [6, 3], D: [0, 3] }, polygones: ["ABCD"] });
  assert.ok(controler(q("Sur la figure, combien d'angles droits a le carré ABCD ?", { figure: rect, choix: ["4", "2"], bonne: 0 })));
  assert.equal(controler(q("Sur la figure, combien d'angles droits a le rectangle ABCD ?", { figure: rect, choix: ["4", "2"], bonne: 0 })), null);
  assert.equal(controler(q("Le triangle ABC est rectangle en A. Quelle est la longueur du côté [AB] ?", { figure: fig(TRI), choix: ["6", "4"], bonne: 0 })), null);
  assert.ok(controler(q("Le triangle ABC est rectangle en B. Quel est son plus grand côté ?", { figure: fig(TRI), choix: ["[AC]", "[BC]"], bonne: 1 })));
});

test("vrai/faux : la réponse prévue est celle que montre la figure", () => {
  const f = fig(TRI);
  assert.equal(controler({ type: "vf", question: "Sur la figure, l'angle BAC est droit.", bonne: true, figure: f }), null);
  assert.ok(controler({ type: "vf", question: "Sur la figure, l'angle BAC est droit.", bonne: false, figure: f }));
  assert.equal(controler({ type: "vf", question: "Sur la figure, l'angle ABC n'est pas droit.", bonne: true, figure: f }), null);
  assert.ok(controler({ type: "vf", question: "Le triangle ABC est isocèle.", bonne: true, figure: f }));
  const g = fig({ points: { A: [0, 0], B: [5, 0], C: [0, 3], D: [5, 3] }, segments: ["AB", "CD", "AC"] });
  assert.equal(controler({ type: "vf", question: "Les droites (AB) et (CD) sont parallèles.", bonne: true, figure: g }), null);
  assert.equal(controler({ type: "vf", question: "(AB) est perpendiculaire à (AC).", bonne: true, figure: g }), null);
  assert.ok(controler({ type: "vf", question: "(AB) est perpendiculaire à (CD).", bonne: true, figure: g }));
});

test("QCM : un seul choix juste d'après la figure", () => {
  const f = fig(ANGLES);
  // BAC ≈ 37° (aigu), BAD = 135° (obtus)
  assert.equal(controler(q("Sur la figure, quelle est la nature de l'angle BAD ?", { figure: f, choix: ["Aigu", "Droit", "Obtus"], bonne: 2 })), null);
  assert.match(controler(q("Sur la figure, quelle est la nature de l'angle BAD ?", { figure: f, choix: ["Aigu", "Droit", "Obtus"], bonne: 0 })), /« Obtus »/);
  assert.equal(controler(q("Sur la figure, quel angle est obtus ?", { figure: f, choix: ["L'angle BAC", "L'angle BAD"], bonne: 1 })), null);
  assert.ok(controler(q("Sur la figure, quel angle est aigu ?", { figure: f, choix: ["L'angle BAC", "L'angle BAD"], bonne: 1 })));
  // Un carré est aussi un rectangle et un losange : la question a plusieurs bonnes réponses.
  assert.match(controler(q("Quelle est la nature du quadrilatère ABCD ?", { figure: fig(CARRE), choix: ["Un carré", "Un rectangle", "Un trapèze"], bonne: 0 })), /deux choix/);
  // Réponse courte
  assert.ok(controler({ type: "courte", question: "Sur la figure, quelle est la nature de l'angle BAC ?", reponses: ["obtus"], figure: f }));
  assert.equal(controler({ type: "courte", question: "Sur la figure, quelle est la nature de l'angle BAC ?", reponses: ["aigu"], figure: f }), null);
});

test("un angle presque droit ne se juge pas à l'œil", () => {
  const f = fig({ points: { A: [0, 0], B: [5, 0], C: [0.6, 4] }, segments: ["AB", "AC"] });
  assert.match(controler({ type: "vf", question: "L'angle BAC est droit.", bonne: false, figure: f }), /à l'œil/);
  assert.ok(controler({ type: "vf", question: "Sur la figure, rien.", bonne: true, figure: fig({ ...ANGLES, angles: ["BAC"] }) }) === null);
  const marque = fig({ points: { A: [0, 0], B: [5, 0], C: [0.6, 4] }, segments: ["AB", "AC"], angles: ["BAC"] });
  assert.match(controler({ type: "vf", question: "Sur la figure, [AB] mesure 5 cm.", bonne: true, figure: marque }), /prend pour un angle droit/);
});

test("points cités, codage et longueurs écrites doivent coller à la figure", () => {
  const f = fig(TRI);
  assert.match(controler(q("Sur la figure, quel est le sommet de l'angle droit du triangle ABD ?", { figure: f, choix: ["A", "B"], bonne: 0 })), /point D/);
  assert.match(controler(q("Sur la figure, comment s'appelle le point A ?", { figure: f, choix: ["Le sommet", "Le côté"], bonne: 0 })) ?? "ok", /ok/);
  assert.ok(normaliser({ ...TRI, memeLongueur: ["AB", "AC"] }).figure);
  assert.match(controler(q("Quel côté est le plus long ?", { figure: fig({ ...TRI, memeLongueur: ["AB", "AC"] }), choix: ["[BC]", "[AB]"], bonne: 0 })), /codage/);
  assert.equal(controler(q("Sur la figure, AB = 6 cm et AC = 4 cm. Combien mesure le périmètre ?", { figure: f, choix: ["17,2 cm", "10 cm"], bonne: 0 })), null);
  assert.match(controler(q("Sur la figure, AB = 6 cm et AC = 8 cm. Combien mesure le périmètre ?", { figure: f, choix: ["24 cm", "14 cm"], bonne: 0 })), /proportions/);
});

test("le dessin est un SVG avec chaque point nommé", () => {
  const s = svg(fig({ ...TRI, droites: ["BC"], cercles: [{ centre: "A", rayon: 2 }], memeLongueur: [["AB", "AC"]], quadrillage: true }));
  assert.match(s, /^<svg class="geo"/);
  for (const n of ["A", "B", "C"]) assert.match(s, new RegExp(`>${n}</text>`));
  assert.match(s, /<polygon /);
  assert.match(s, /<circle /);
  assert.match(s, /class="m"/, "angle droit marqué");
});
