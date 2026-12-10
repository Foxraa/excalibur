// Lancer avec : npm test
import test from "node:test";
import assert from "node:assert/strict";
import "./public/evaluations.js";

const { normNote, preuvesNote, texteCriteres, preuvesLecon, ajouterEvaluation, evaluationsLecons, controleLecon, palmaresNotes } = globalThis;

test("une note chiffrée reste telle quelle", () => {
  const n = normNote({ intitule: "Fractions", valeur: "15", sur: 20, date: "2026-11-02" });
  assert.equal(n.valeur, 15);
  assert.equal(n.sur, 20);
  assert.equal(n.date, "2026-11-02");
  assert.deepEqual(n.criteres, []);
});

test("des niveaux de 1 à 4 deviennent une note sur 4, la moyenne au quart de point", () => {
  const n = normNote({ intitule: "Dictée bilan", valeur: 17, sur: 20, criteres: [
    { nom: "Accord GN", valeur: 2 }, { nom: "Accord S/V", valeur: 3 }, { nom: "Homophones", valeur: 4 }, { nom: "Lexique", valeur: 1 }] });
  assert.equal(n.sur, 4);
  assert.equal(n.valeur, 2.5);
  assert.equal(n.criteres.length, 4);
  assert.equal(texteCriteres(n), "Accord GN 2 · Accord S/V 3 · Homophones 4 · Lexique 1");
});

test("un critère impossible est écarté, et sans rien de valable il n'y a pas de note", () => {
  assert.equal(normNote({ criteres: [{ nom: "Lexique", valeur: 7 }, { nom: "GN", valeur: 3 }] }).valeur, 3);
  assert.equal(normNote({ intitule: "Évaluation", valeur: null, sur: null }), null);
  assert.equal(normNote({ criteres: [{ nom: "GN", valeur: "rien" }] }), null);
  assert.equal(normNote({ valeur: 3, sur: 4, date: "le 3 octobre" }).date, null);
});

test("chaque critère compte pour ses propres objectifs", () => {
  const n = normNote({ criteres: [{ nom: "Accord GN", valeur: 2, competences: ["f-7-4"] }, { nom: "Lexique", valeur: 4, competences: ["f-4-6"] }] });
  assert.deepEqual(preuvesNote(n), [{ id: "f-7-4", ok: 0.5 }, { id: "f-4-6", ok: 1 }]);
  assert.deepEqual(preuvesNote({ valeur: 15, sur: 20, competences: ["m-1-1"] }), [{ id: "m-1-1", ok: 0.75 }]);
});

test("les objectifs passent par le filtre donné", () => {
  const n = normNote({ valeur: 3, sur: 4, competences: ["bon", "faux"] }, c => c.filter(x => x === "bon"));
  assert.deepEqual(n.competences, ["bon"]);
});

test("les évaluations gardées sur une leçon comptent critère par critère pour le suivi", () => {
  const l = { titre: "Dictées bilan", date: "2026-09-07", evaluations: [
    { intitule: "Dictée bilan n°1", date: "2026-09-11", criteres: [{ nom: "Lexique", valeur: 1, sur: 4, competences: ["f-4-6"] }, { nom: "Anglais", valeur: 3, sur: 4, competences: [] }] }] };
  assert.deepEqual(preuvesLecon(l), [{ id: "f-4-6", ok: 0.25, date: "2026-09-11", intitule: "Dictée bilan n°1", nom: "Lexique", valeur: 1, sur: 4 }]);
  assert.deepEqual(preuvesLecon({ titre: "Sans évaluation" }), []);
});

test("une évaluation rangée deux fois n'est gardée qu'une fois, dans l'ordre des dates", () => {
  const a = { intitule: "Bilan n°2", date: "2026-09-18", criteres: [] }, b = { intitule: "Bilan n°1", date: "2026-09-11", criteres: [] };
  const l = ajouterEvaluation(ajouterEvaluation([a], b), { ...a, criteres: [{ nom: "GN", valeur: 3 }] });
  assert.deepEqual(l.map(e => e.intitule), ["Bilan n°1", "Bilan n°2"]);
  assert.equal(l[1].criteres.length, 1);
});

test("« Mes notes » liste les évaluations de toutes les leçons, la plus récente d'abord", () => {
  const L = [
    { id: "a", titre: "Dictées bilan", matiere: "francais", date: "2026-09-07", evaluations: [{ intitule: "Bilan n°1", date: "2026-09-11", criteres: [{ nom: "GN", valeur: 2, sur: 4 }] }] },
    { id: "b", titre: "Anglais", matiere: "anglais", date: "2026-10-01", evaluations: [{ intitule: "Colours", date: "2026-10-05", criteres: [] }] },
    { id: "c", titre: "Sans évaluation" }];
  const e = evaluationsLecons(L);
  assert.deepEqual(e.map(x => [x.intitule, x.matiere, x.leconId]), [["Colours", "anglais", "b"], ["Bilan n°1", "francais", "a"]]);
  assert.equal(e[1].criteres[0].valeur, 2);
  assert.equal(e[1].valeur, 2);
  assert.equal(e[1].sur, 4);
  assert.deepEqual(evaluationsLecons(undefined), []);
});

test("un contrôle passé marque la leçon faite, sauf vrai souci sur ses objectifs", () => {
  const ctl = (date, preuves) => ({ intitule: "Contrôle " + date, date, preuves });
  const obj = ["fr-gn", "fr-sv"];
  assert.deepEqual(controleLecon(obj, [ctl("2026-11-10", [{ id: "fr-gn", ok: .5 }, { id: "ma-x", ok: .25 }])]),
    { intitule: "Contrôle 2026-11-10", date: "2026-11-10" }, "niveau 2 suffit ; un objectif d'une autre leçon ne compte pas");
  assert.equal(controleLecon(obj, [ctl("2026-11-10", [{ id: "fr-sv", ok: .25 }])]), null, "niveau 1 : vrai souci");
  assert.equal(controleLecon(obj, [ctl("2026-11-10", [{ id: "ma-x", ok: 1 }])]), null, "contrôle sur un autre sujet");
  assert.equal(controleLecon(obj, [ctl("2026-11-10", [{ id: "fr-gn", ok: 1 }])], "2026-11-16"), null, "contrôle avant la leçon");
  assert.equal(controleLecon(obj, [ctl("2026-11-10", [{ id: "fr-gn", ok: 1 }]), ctl("2026-11-20", [{ id: "fr-gn", ok: .4 }])]), null,
    "le plus récent compte");
  assert.equal(controleLecon(obj, [ctl("2026-11-20", [{ id: "fr-gn", ok: .4 }]), ctl("2026-11-24", [{ id: "fr-gn", ok: .75 }])]).date, "2026-11-24");
});

const n4 = (valeur, date, matiere = "francais", sur = 4, createdAt = 0) => ({ valeur, sur, date, matiere, createdAt });

test("palmaresNotes : cinq 4 sur 4 d'affilée, et la série reste gagnée après une note plus basse", () => {
  const cinq = [1, 2, 3, 4, 5].map(j => n4(4, `2026-12-0${j}`));
  assert.equal(palmaresNotes(cinq.slice(0, 4)).serie, 4);
  assert.equal(palmaresNotes(cinq).serie, 5);
  assert.equal(palmaresNotes([...cinq, n4(2, "2026-12-09")]).serie, 5);
});

test("palmaresNotes : un 3 au milieu coupe la série, quel que soit l'ordre de saisie", () => {
  const p = palmaresNotes([n4(4, "2026-12-04"), n4(4, "2026-12-01"), n4(3, "2026-12-03"), n4(4, "2026-12-02"), n4(4, "2026-12-05")]);
  assert.deepEqual([p.serie, p.total], [2, 4]);
  // Le même jour, c'est l'ordre d'ajout qui compte.
  assert.equal(palmaresNotes([n4(4, "2026-12-01", "maths", 4, 3), n4(3, "2026-12-01", "maths", 4, 1), n4(4, "2026-12-01", "maths", 4, 2)]).serie, 2);
});

test("palmaresNotes : matières et remontée dans la même matière", () => {
  const p = l => palmaresNotes(l);
  assert.equal(p([n4(4, "2026-12-01"), n4(4, "2026-12-02", "maths"), n4(20, "2026-12-03", "histoire", 20)]).matieres, 3);
  assert.equal(p([n4(2, "2026-12-01"), n4(4, "2026-12-02")]).remontee, true);
  assert.equal(p([n4(2, "2026-12-01"), n4(4, "2026-12-02", "maths")]).remontee, false);
  assert.equal(p([n4(4, "2026-12-01"), n4(1, "2026-12-02")]).remontee, false);
  assert.deepEqual(p([]), { serie: 0, total: 0, matieres: 0, remontee: false });
});
