// Lancer avec : npm test
import test from "node:test";
import assert from "node:assert/strict";
import "./public/doublons.js";

const { etatFiche, dejaRangee } = globalThis;
const ex = (enonce, reponseEleve = "") => ({ enonce, reponseEleve });

test("une fiche sans réponse écrite est vierge, même si l'IA a mis « rien »", () => {
  assert.equal(etatFiche([ex("3/4 + 1/4"), ex("2/3 + 1/3", "(rien)"), ex("1/2 + 1/2", "non fait")]).etat, "vierge");
});

test("une fiche à moitié remplie, puis complète", () => {
  assert.deepEqual(etatFiche([ex("3/4 + 1/4", "1"), ex("2/3 + 1/3")]), { total: 2, faites: 1, etat: "partielle" });
  assert.equal(etatFiche([ex("Vrai ou faux ?", "non"), ex("2/3 + 1/3", "1")]).etat, "complete");
});

test("une simple leçon n'a pas d'état de fiche", () => {
  assert.equal(etatFiche([]), null);
});

test("la même photo est reconnue, même pour une leçon rangée avant les empreintes", () => {
  const lecons = [{ id: "a", matiere: "maths", titre: "Fractions", thumbs: ["data:mini"] }, { id: "b", matiere: "maths", titre: "Angles", empreintes: ["sha1"] }];
  assert.deepEqual(dejaRangee(null, ["sha1"], lecons), { lecon: lecons[1], par: "photo" });
  assert.deepEqual(dejaRangee(null, ["x", "data:mini"], lecons), { lecon: lecons[0], par: "photo" });
  assert.equal(dejaRangee(null, ["autre"], lecons), null);
});

test("la même fiche reprise en photo est reconnue par ses énoncés", () => {
  const avant = { id: "a", matiere: "maths", titre: "Fractions", exercices: [ex("Calcule 3/4 + 1/4"), ex("Calcule 2/3 + 1/3"), ex("Range les fractions")] };
  const nouvelle = { matiere: "maths", titre: "Exercices sur les fractions", exercices: [ex("Calcule 3/4 + 1/4", "1"), ex("Calcule 2/3 + 1/3", "1"), ex("Range les fractions", "1/2 < 3/4")] };
  assert.equal(dejaRangee(nouvelle, [], [avant]).lecon, avant);
});

test("une évaluation déjà rangée, relue avec un autre titre, est reconnue par son texte", () => {
  const texte = "Les hommes préhistoriques sont nomades. Ils se déplacent souvent pour suivre le gibier. Parfois ils s'installent dans de grandes grottes et en décorent les parois. On parle donc d'art pariétal. Les artistes dessinent et peignent surtout des animaux. On peut voir des lions, des chevaux et des rhinocéros sur les murs.";
  const avant = { id: "a", matiere: "francais", titre: "Dictée bilan : les accords", transcription: "Arthur – 02/10/26 – Dictée bilan n°4\n" + texte.replace("nomades", "nomade") + "\nEn marge : accord GN 3, lexique 3." };
  const relue = { matiere: "francais", titre: "L'art pariétal de la préhistoire", transcription: texte };
  assert.equal(dejaRangee(relue, [], [avant]).lecon, avant);
  const autre = { matiere: "francais", titre: "Dictée bilan n°7", transcription: "L'Odyssée raconte le retour chez lui du héros Ulysse. Il met dix ans à revenir dans son île d'Ithaque après la guerre de Troie. Il veut retrouver son épouse Pénélope qu'il délivre des prétendants et son fils Télémaque. Pendant son périlleux voyage sur mer Ulysse rencontre de nombreux personnages mythologiques." };
  assert.equal(dejaRangee(autre, [], [avant]), null);
});

test("deux fiches différentes sur la même notion ne sont pas confondues", () => {
  const avant = { id: "a", matiere: "maths", titre: "Fractions", exercices: [ex("Calcule 3/4 + 1/4"), ex("Calcule 2/3 + 1/3")] };
  const autre = { matiere: "maths", titre: "Fractions", exercices: [ex("Colorie la moitié du carré"), ex("Écris trois quarts en chiffres")] };
  assert.equal(dejaRangee(autre, [], [avant]), null);
  assert.equal(dejaRangee({ ...avant, matiere: "francais", id: undefined }, [], [avant]), null);
});

test("une leçon sans exercices est reconnue par son titre", () => {
  const avant = { id: "a", matiere: "francais", titre: "Le passé composé avec être" };
  assert.equal(dejaRangee({ matiere: "francais", titre: "Le passé composé avec être" }, [], [avant]).lecon, avant);
  assert.equal(dejaRangee({ matiere: "francais", titre: "Le passé composé avec avoir" }, [], [avant]), null);
});

const { trouverDebut, fusionnerSuite } = globalThis;

test("la suite d'une leçon retrouve son début par le titre ou les notions", () => {
  const debut = { id: "a", matiere: "maths", titre: "Les fractions décimales", notions: ["dixièmes", "centièmes"], date: "2026-11-18" };
  const autres = [{ id: "b", matiere: "francais", titre: "Les fractions décimales", date: "2026-11-18" }, { id: "c", matiere: "maths", titre: "Les angles", date: "2026-11-20" }];
  assert.equal(trouverDebut({ matiere: "maths", titre: "Fractions décimales (suite)", date: "2026-11-20" }, [debut, ...autres]), debut);
  // Pas un début rangé après la page.
  assert.equal(trouverDebut({ matiere: "maths", titre: "Fractions décimales", date: "2026-11-10" }, [debut]), null);
});

test("sans titre commun, le début est la dernière leçon de la matière des 3 jours d'avant", () => {
  const vieille = { id: "a", matiere: "maths", titre: "Les angles", date: "2026-11-01" };
  const recente = { id: "b", matiere: "maths", titre: "Le périmètre", date: "2026-11-19" };
  assert.equal(trouverDebut({ matiere: "maths", titre: "Calculer une aire", date: "2026-11-20" }, [vieille, recente]), recente);
  assert.equal(trouverDebut({ matiere: "maths", titre: "Calculer une aire", date: "2026-11-20" }, [vieille]), null);
});

test("la suite s'ajoute à la fin de la leçon sans rien perdre", () => {
  const avant = { id: "a", titre: "Fractions", notions: ["dixièmes"], transcription: "Page 1", exercices: [ex("1) 3/10")], cours: { intro: "Début", sections: [{ titre: "Les dixièmes" }], aRetenir: ["1/10 = 0,1"] }, questions: [{ q: 1 }] };
  const page = { notions: ["dixièmes", "centièmes"], transcription: "Page 2", exercices: [ex("2) 5/100")], cours: { intro: "Autre", sections: [{ titre: "Les dixièmes" }, { titre: "Les centièmes" }], aRetenir: ["1/100 = 0,01"] } };
  const f = fusionnerSuite(avant, page);
  assert.match(f.transcription, /^Page 1[\s\S]*Page 2$/);
  assert.equal(f.exercices.length, 2);
  assert.deepEqual(f.notions, ["dixièmes", "centièmes"]);
  assert.equal(f.cours.intro, "Début");
  assert.deepEqual(f.cours.sections.map(s => s.titre), ["Les dixièmes", "Les centièmes"]);
  assert.deepEqual(f.cours.aRetenir, ["1/10 = 0,1", "1/100 = 0,01"]);
  assert.deepEqual(f.questions, [{ q: 1 }]);
});
