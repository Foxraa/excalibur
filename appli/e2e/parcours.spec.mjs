// Le parcours d'un cartable neuf, joué dans Edge : accueil, page du jour, quiz, trésor, espace parents.
// Lancer avec : npm run test:parcours
import { test, expect } from "@playwright/test";
import { simulerIA } from "./ia-simulee.mjs";

// Code de test, valable seulement pour le cartable jetable de ce test.
const CODE = "4826";

test("parcours d'un cartable neuf", async ({ page }) => {
  // Un mercredi soir de classe : la mission et la routine ne dépendent pas du jour où le test tourne.
  await page.clock.setFixedTime(new Date("2026-11-18T18:30:00"));
  const ia = await simulerIA(page);
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const etoiles = async () => Number((await page.locator("#wallet").innerText()).match(/\d+/)[0]);
  const lire = async (col, id) => (await (await page.request.get("/api/db")).json())[col]?.[id];

  await page.goto("/");

  await test.step("accueil d'un cartable neuf", async () => {
    await expect(page.getByText("Étape 1 sur 5")).toBeVisible();
    await page.getByLabel("Code parent").fill(CODE);
    await page.getByLabel("Le même code, encore une fois").fill(CODE);
    await page.getByRole("button", { name: "Créer le code" }).click();

    await expect(page.getByText("Étape 2 sur 5")).toBeVisible();
    await page.getByLabel("Prénom de l'enfant").fill("Léo");
    await page.getByLabel("C'est…").selectOption("Un garçon");
    await page.getByRole("button", { name: "Continuer" }).click();

    await expect(page.getByText("Étape 3 sur 5")).toBeVisible();
    await page.getByRole("button", { name: "Régler plus tard" }).click();

    // Une petite récompense en plus des suggestions, pour pouvoir la demander avec les étoiles du test.
    await expect(page.getByText("Étape 4 sur 5")).toBeVisible();
    await page.getByLabel("Une autre récompense").fill("Une image");
    await page.getByLabel("Prix en étoiles", { exact: true }).fill("10");
    await page.getByRole("button", { name: "Continuer" }).click();

    await expect(page.getByText("Étape 5 sur 5")).toBeVisible();
    await page.getByRole("button", { name: "C'est parti !" }).click();
    await expect(page.getByRole("heading", { name: /Bonjour Léo/ })).toBeVisible();
    expect(await etoiles()).toBe(0);
  });

  await test.step("un quiz depuis la mission du jour", async () => {
    await expect(page.getByText("Ma mission du jour")).toBeVisible();
    await page.getByRole("button", { name: "Ouvrir la leçon" }).click();
    await page.getByRole("button", { name: "Facile (6 questions)" }).click();
    await page.locator('[data-act="quiz-go"]').first().click();
    // Cinq bonnes réponses, puis une fausse.
    for (let i = 0; i < 6; i++) {
      await page.getByRole("button", { name: i < 5 ? "Vrai" : "Faux", exact: true }).click();
      await page.locator('[data-act="suivant"]').click();
    }
    await expect(page.getByText("5/6")).toBeVisible();
    await expect(page.getByText("+5 étoiles", { exact: true })).toBeVisible();
    await expect.poll(etoiles).toBe(5);
  });

  await test.step("la mission accomplie et le code du héros", async () => {
    await page.getByRole("button", { name: "Retour à aujourd'hui" }).click();
    await expect(page.getByText("Mission accomplie !")).toBeVisible();
    // Une fois la mission faite, les défis éclair s'ouvrent d'eux-mêmes.
    await expect(page.locator("#defis-jour")).toHaveAttribute("open", "");
    for (const nom of ["Agenda", "Devoirs", "Leçon", "Cartable"]) await page.locator(".pastille", { hasText: nom }).click();
    await expect(page.locator(".code-bande")).toContainText("4/4");
    await expect.poll(etoiles).toBe(10);
  });

  await test.step("demander une récompense", async () => {
    await page.getByRole("button", { name: "Mon trésor", exact: true }).click();
    const ligne = page.locator(".reward, .item", { hasText: "Une image" }).first();
    await ligne.getByRole("button", { name: "Je la demande" }).click();
    await expect(page.getByText("En attente des parents")).toBeVisible();
  });

  await test.step("sans le code, le serveur refuse les écritures des parents", async () => {
    const refus = await page.request.put("/api/db/config/main", { data: { prenom: "Pirate" } });
    expect(refus.status()).toBe(403);
    const achat = Object.values((await (await page.request.get("/api/db")).json()).achats)[0];
    expect(achat.statut).toBe("demandé");
  });

  await test.step("l'espace parents : valider la demande et régler la zone", async () => {
    await page.getByRole("button", { name: "🔒 Espace parents" }).click();
    await page.getByPlaceholder("Code parent").fill(CODE);
    await page.getByRole("button", { name: "Ouvrir" }).click();

    await expect(page.getByRole("heading", { name: "À valider" })).toBeVisible();
    await expect(page.getByText("Une image")).toBeVisible();
    await page.getByRole("button", { name: "Accorder" }).click();
    await expect(page.getByText("Aucune demande en attente.")).toBeVisible();
    await expect.poll(async () => Object.values((await (await page.request.get("/api/db")).json()).achats)[0].statut).toBe("validé");

    await page.getByRole("button", { name: "⚙️ Réglages" }).click();
    await page.getByLabel("Zone de vacances").selectOption("C");
    await expect.poll(async () => (await lire("config", "main")).zone).toBe("C");

    await page.getByRole("button", { name: "Fermer" }).click();
    await expect(page.getByPlaceholder("Code parent")).toBeVisible();
  });

  await test.step("clore une leçon du programme avec un quiz", async () => {
    const clotures = async () => Object.values((await (await page.request.get("/api/db")).json()).quiz).filter(q => q.cloture).length;
    const jouer = async bonnes => {
      await page.locator('[data-act="quiz-go"]').first().click();
      for (let i = 0; i < 8; i++) {
        await page.getByRole("button", { name: i < bonnes ? "Vrai" : "Faux", exact: true }).click();
        await page.locator('[data-act="suivant"]').click();
      }
      await expect(page.getByText(`${bonnes}/8`)).toBeVisible();
    };
    await page.getByRole("button", { name: "Apprendre", exact: true }).click();
    await page.getByRole("button", { name: /Mon année/ }).first().click();
    await page.locator('[data-act="cours"]').first().click();
    const titre = await page.locator("article.fiche h2").first().innerText();
    await page.getByRole("button", { name: "Clore la leçon" }).click();
    const depart = await etoiles();
    // 6 sur 8 ne suffit pas : la leçon reste ouverte et on peut réessayer.
    await jouer(6);
    await expect(page.getByText(/Pas encore close/)).toBeVisible();
    expect(await clotures()).toBe(0);
    await expect.poll(etoiles).toBe(depart + 1);
    await page.getByRole("button", { name: "Réessayer de clore" }).click();
    await jouer(7);
    await expect(page.getByText("Leçon close ✓")).toBeVisible();
    await expect.poll(clotures).toBe(1);
    await expect.poll(etoiles).toBe(depart + 6);
    await page.getByRole("button", { name: "Relire la leçon" }).click();
    await expect(page.locator("article.fiche h2").first()).toHaveText(titre);
    await expect(page.getByText("leçon close ✓", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Clore la leçon" })).toHaveCount(0);

    // Depuis la liste de « Mon année » aussi ; les leçons du cahier, elles, ne se closent pas.
    await page.getByRole("button", { name: "Apprendre", exact: true }).click();
    await page.getByRole("button", { name: /Mon année/ }).first().click();
    await page.locator('[data-act="cours"] [data-act="quiz-cloture"][data-id^="ref:francais/"]').first().click();
    await jouer(8);
    await expect.poll(clotures).toBe(2);
    await expect.poll(etoiles).toBe(depart + 11);
    await page.request.put("/api/db/lecons/cahier-test", { data: { titre: "Les accords du cahier", matiere: "francais", date: "2026-11-16",
      resume: "Le verbe s'accorde avec son sujet.", cours: {}, exercices: [], pointsFaibles: [], competences: [], createdAt: 1 } });
    await page.request.put("/api/db/lecons/cahier-lie", { data: { titre: "Les types de phrases (cahier)", matiere: "francais", date: "2026-11-16",
      resume: "", cours: {}, exercices: [], pointsFaibles: [], competences: ["francais-5-1", "francais-5-2", "francais-5-3"], createdAt: 3 } });
    await page.reload();
    await page.getByRole("button", { name: "Apprendre", exact: true }).click();
    await page.locator('[data-act="matiere"][data-v="francais"]').first().click();
    const ligne = page.locator('[data-act="lecon"][data-id="cahier-test"]');
    await expect(ligne).toContainText("à réviser");
    await expect(ligne.getByRole("button", { name: /^Clore/ })).toHaveCount(0);
    await ligne.click();
    await expect(page.getByRole("button", { name: "Normal (8 questions)" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Clore la leçon" })).toHaveCount(0);
  });

  await test.step("un parent clôt une leçon sans quiz, puis la rouvre", async () => {
    const quiz = async () => Object.values((await (await page.request.get("/api/db")).json()).quiz).filter(q => q.cloture);
    const closes = async () => (await quiz()).filter(q => q.valide).length;
    const avant = await etoiles();
    await page.getByRole("button", { name: "Mon trésor", exact: true }).click();
    await page.getByRole("button", { name: "🔒 Espace parents" }).click();
    await page.getByPlaceholder("Code parent").fill(CODE);
    await page.getByRole("button", { name: "Ouvrir" }).click();
    await page.getByRole("button", { name: "📚 Leçons" }).click();
    await page.locator("#clore-francais > summary").click();
    const clore = page.locator('#clore-francais [data-act="lecon-clore"]').last(), id = await clore.getAttribute("data-id");
    await clore.click();
    await expect.poll(closes).toBe(1);
    const rouvrir = page.locator(`[data-act="lecon-rouvrir"][data-id="${id}"]`);
    await expect(rouvrir).toBeVisible(); // la liste reste dépliée
    expect(await etoiles()).toBe(avant);
    await rouvrir.click();
    await expect.poll(closes).toBe(0);
    await expect(page.locator(`[data-act="lecon-clore"][data-id="${id}"]`)).toBeVisible();

    // Une leçon du cahier suit sa leçon du programme : close avec elle, rouverte avec elle.
    const gram1 = '[data-id^="ref:francais/GRAM1_"]', cahier = page.locator('[data-act="lecon"][data-id="cahier-lie"]');
    const voirCahier = async () => {
      await page.getByRole("button", { name: "Apprendre", exact: true }).click();
      await page.locator('[data-act="matiere"][data-v="francais"]').first().click();
    };
    const voirParents = async () => {
      await page.getByRole("button", { name: "Mon trésor", exact: true }).click();
      await page.getByRole("button", { name: "🔒 Espace parents" }).click();
    };
    await voirCahier();
    await expect(cahier).toContainText("à réviser");
    await voirParents();
    await page.locator(`[data-act="lecon-clore"]${gram1}`).click();
    await voirCahier();
    await expect(cahier).toContainText("leçon close ✓");
    await expect(cahier).not.toContainText("à réviser");
    await voirParents();
    await page.locator(`[data-act="lecon-rouvrir"]${gram1}`).click();
    await voirCahier();
    await expect(cahier).toContainText("à réviser");
    await voirParents();

    // Une leçon close par l'enfant se rouvre aussi : son quiz et ses étoiles restent.
    const faite = (await quiz())[0].leconIds[0], mat = (await quiz())[0].matiere;
    if (mat !== "francais") await page.locator(`#clore-${mat} > summary`).click();
    await page.locator(`[data-act="lecon-rouvrir"][data-id="${faite}"]`).click();
    await expect.poll(async () => (await quiz()).length).toBe(1);
    expect(await etoiles()).toBe(avant);
  });

  expect(erreurs).toEqual([]);
  expect(ia.inconnus).toEqual([]);
});
