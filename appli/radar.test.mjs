// Lancer avec : npm test
import test from "node:test";
import assert from "node:assert/strict";
import "./public/radar.js";

const { axesRadar, radarSVG } = globalThis;

test("le radar rapporte ce qui est su à ce qui a été vu en classe", () => {
  // 10 objectifs : 2 sus, 2 en bonne voie, 1 à retravailler, 1 vu, 4 pas encore vus → 3 sus sur 6 vus.
  assert.deepEqual(axesRadar({ acquis: 2, progres: 2, fragile: 1, vu: 1, avenir: 4, total: 10 }), { vus: 6, total: 10, maitrise: 0.5 });
});

test("moins de 3 objectifs vus : trop tôt pour donner un pourcentage", () => {
  assert.equal(axesRadar({ acquis: 1, avenir: 4, total: 5 }).maitrise, null);
  assert.equal(axesRadar({ acquis: 3, avenir: 2, total: 5 }).maitrise, 1);
});

test("une matière pas encore commencée n'a pas de maîtrise", () => {
  assert.deepEqual(axesRadar({ avenir: 5, total: 5 }), { vus: 0, total: 5, maitrise: null });
});

const SIX = ["Français", "Maths", "Histoire", "Géographie", "Sciences", "EMC"];

test("le radar dessine un axe par matière, avec son pourcentage et sa ligne", () => {
  const axes = SIX.map((nom, i) => ({ nom, c: "#123456", maitrise: i / 10, sous: `${i} vus sur 20` }));
  const svg = radarSVG(axes);
  assert.equal((svg.match(/class="rd-nom"/g) || []).length, 6);
  assert.match(svg, /Maths <tspan class="rd-val">10 %/);
  assert.match(svg, /3 vus sur 20/);
  assert.equal((svg.match(/<circle/g) || []).length, 6);
});

test("une matière pas commencée reste au centre, sans point ni pourcentage", () => {
  const axes = SIX.map((nom, i) => ({ nom, maitrise: i ? 0.5 : null }));
  const svg = radarSVG(axes);
  assert.equal((svg.match(/<circle/g) || []).length, 5);
  assert.match(svg, /Français : pas encore de pourcentage/);
});

test("moins de trois matières : pas de radar", () => {
  assert.equal(radarSVG([{ nom: "A", maitrise: 1 }, { nom: "B", maitrise: 1 }]), "");
});

test("les noms sont échappés", () => {
  const axes = [{ nom: "<b>", maitrise: 1 }, { nom: "B", maitrise: 1 }, { nom: "C", maitrise: 1 }];
  assert.ok(!radarSVG(axes).includes("<b>"));
});
