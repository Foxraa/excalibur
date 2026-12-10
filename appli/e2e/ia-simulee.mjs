// IA simulée pour le test du parcours : le navigateur ne parle jamais au serveur pour /api/sample.
// Elle répond au même format que le serveur (NDJSON : un morceau de texte, puis « done »),
// avec des questions Vrai/Faux fixes dont la bonne réponse est toujours « Vrai ».
let numero = 0;
const inconnus = [];

function reponseIA(prompt) {
  if (prompt.includes('{"questions":[')) {
    numero++;
    return { questions: [{ type: "vf", question: `Le nombre ${numero} vient avant le nombre ${numero + 1}.`, bonne: true,
      explication: "On compte dans l'ordre : chaque nombre vient avant le suivant.", indice: "Compte dans l'ordre.", difficulte: 1 }] };
  }
  if (prompt.includes('"liens"')) return { liens: [] };
  // Relecture d'une question avant de la montrer (questions.js) : elle est juste et claire.
  if (prompt.startsWith("Tu relis une question de quiz")) return { raisonnement: "La question est juste.", exacte: true, autreJuste: "", reponsesFausses: [], comprehensible: true, niveauCM1: true };
  // Lecture d'une photo : une dictée bilan notée par compétence, de 1 à 4.
  if (prompt.includes('Étape 1. Dans "genre"')) return {
    lisible: true, genre: "evaluation", description: "Ta dictée bilan n°8, corrigée par la maîtresse.",
    lecons: [{ photos: [1], date: "2026-11-16", titre: "Dictée bilan n°8 : les accords", matiere: "francais", resume: "Les accords dans la phrase.",
      cours: { sections: [{ titre: "Accorder", contenu: "Le verbe s'accorde avec son sujet." }] }, exercices: [], pointsFaibles: [] }],
    devoirs: [], infos: [],
    notes: [{ intitule: "Dictée bilan n°8", matiere: "francais", date: "2026-11-16", criteres: [
      { nom: "Accord dans le GN", valeur: 4, competences: ["francais-7-4"] }, { nom: "Accord sujet-verbe", valeur: 4, competences: ["francais-7-6"] },
      { nom: "Homophones", valeur: 3, competences: [] }, { nom: "Lexique", valeur: 1, competences: ["francais-4-6"] }], commentaire: "", competences: [] }],
  };
  if (prompt.includes('"correct"')) return { correct: true, commentaire: "Bien vu." };
  inconnus.push(prompt.slice(0, 160));
  return {};
}

export async function simulerIA(page) {
  await page.route("**/api/sample", async route => {
    const { prompt = "" } = route.request().postDataJSON() || {};
    const texte = JSON.stringify(reponseIA(prompt));
    await route.fulfill({ status: 200, contentType: "application/x-ndjson",
      body: JSON.stringify({ t: "text", text: texte }) + "\n" + JSON.stringify({ t: "done" }) + "\n" });
  });
  return { inconnus };
}
