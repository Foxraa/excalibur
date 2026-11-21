// Une évaluation notée par compétence (niveaux de 1 à 4), scannée avec « Ajouter une photo » :
// elle doit arriver dans « Mes notes », rapporter ses étoiles une seule fois et compter pour le suivi.
// Lancer avec : npm run test:parcours
import { test, expect } from "@playwright/test";
import { simulerIA } from "./ia-simulee.mjs";

const CODE = "4826";
// Une vraie petite image PNG (2 × 2 pixels) : la page la redimensionne avant de l'envoyer.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");

test("une évaluation scannée va dans « Mes notes »", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-18T18:30:00"));
  const ia = await simulerIA(page);
  const erreurs = [];
  page.on("pageerror", e => erreurs.push(e.message));
  const etoiles = async () => Number((await page.locator("#wallet").innerText()).match(/\d+/)[0]);
  const evaluations = async () => Object.values((await (await page.request.get("/api/db")).json()).lecons || {}).flatMap(l => l.evaluations || []);

  await page.goto("/");
  // Lancé avec le parcours, le cartable jetable est déjà ouvert : l'accueil n'est fait que s'il s'affiche.
  await page.waitForSelector("text=/Étape 1 sur 5|Bonjour Léo/");
  if (await page.getByText("Étape 1 sur 5").count()) await test.step("un cartable neuf", async () => {
    await page.getByLabel("Code parent").fill(CODE);
    await page.getByLabel("Le même code, encore une fois").fill(CODE);
    await page.getByRole("button", { name: "Créer le code" }).click();
    await expect(page.getByText("Étape 2 sur 5")).toBeVisible();
    await page.getByLabel("Prénom de l'enfant").fill("Léo");
    await page.getByLabel("C'est…").selectOption("Un garçon");
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Étape 3 sur 5")).toBeVisible();
    await page.getByRole("button", { name: "Régler plus tard" }).click();
    await expect(page.getByText("Étape 4 sur 5")).toBeVisible();
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByText("Étape 5 sur 5")).toBeVisible();
    await page.getByRole("button", { name: "C'est parti !" }).click();
    await expect(page.getByRole("heading", { name: /Bonjour Léo/ })).toBeVisible();
  });

  const scanner = async nom => {
    await page.locator("#fab").click();
    await page.locator("#photo-in").setInputFiles({ name: nom, mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: "Lire mes photos" }).click();
    await expect(page.getByText("Ajouter l'évaluation dans « Mes notes »")).toBeVisible();
    await expect(page.getByText(/Accord dans le GN 4 · Accord sujet-verbe 4 · Homophones 3 · Lexique 1/)).toBeVisible();
  };

  await test.step("le scan reconnaît l'évaluation et la range", async () => {
    const avant = await etoiles();
    await scanner("dictee.png");
    await page.getByRole("button", { name: "Ranger dans mon cartable" }).click();
    // +5 pour la leçon rangée, +5 pour l'évaluation.
    await expect.poll(etoiles).toBe(avant + 10);
    await expect.poll(async () => (await evaluations()).map(e => [e.intitule, e.date, e.criteres.length])).toEqual([["Dictée bilan n°8", "2026-11-16", 4]]);
  });

  await test.step("elle apparaît dans « Mes notes »", async () => {
    await page.getByRole("button", { name: "Mon trésor", exact: true }).click();
    await page.getByRole("button", { name: "📊 Mes notes" }).click();
    const sec = page.locator("section", { has: page.getByRole("heading", { name: "Mes évaluations par compétence" }) });
    await expect(sec).toContainText("Dictée bilan n°8");
    await expect(sec).toContainText("Lexique 1/4");
  });

  await test.step("scannée une deuxième fois : pas de doublon, pas d'étoiles en plus pour elle", async () => {
    const avant = await etoiles();
    await scanner("dictee-bis.png");
    // La leçon est peut-être reconnue comme déjà rangée : on ne coche que l'évaluation.
    const lecon = page.getByRole("checkbox", { name: /Ranger la leçon/ });
    if (await lecon.count()) await lecon.uncheck();
    await page.getByRole("button", { name: "Ranger dans mon cartable" }).click();
    await expect(page.getByText("Rangé : l'évaluation dans « Mes notes ».", { exact: true })).toBeVisible();
    expect(await evaluations()).toHaveLength(1);
    expect(await etoiles()).toBe(avant);
  });

  expect(erreurs).toEqual([]);
  expect(ia.inconnus).toEqual([]);
});
