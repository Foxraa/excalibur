# Excalibur — version locale

L'appli tourne sur ce PC. L'IA est au choix : Ollama sur ce PC, ou Claude ou Mistral avec une clé API, et la lecture des photos peut passer par Mistral OCR. Avec Ollama, rien ne part sur internet. Les données sont dans `data/cartable.duckdb`.

## Première installation (une seule fois)

Au premier lancement, **Installer Excalibur.bat** installe Node.js s'il manque (avec winget ; Windows demande d'accepter l'installation), puis demande quelle IA utiliser : Ollama sur ce PC, Claude ou Mistral. Avec Ollama, s'il n'est pas encore installé, le cartable s'ouvre et une fenêtre par-dessus la page demande s'il faut l'installer (oui / non) : avec « Oui », il installe Ollama et télécharge le modèle (`gemma4:e4b`, plusieurs Go) en montrant l'avancement ; avec « Non », le cartable marche sans IA et la question revient au lancement suivant. Avec Claude ou Mistral, il n'installe rien de plus.

Un cartable vide s'ouvre sur un accueil en cinq étapes : le code parent, puis le prénom et la zone de vacances, l'IA, les récompenses, et enfin un écran qui explique les étoiles à l'enfant. Les onglets n'apparaissent qu'à la fin. Si la page est rechargée en cours de route, l'accueil reprend après le code parent.

## Lancer le cartable

Double-cliquer sur l'icône **Excalibur** (une épée), sur le bureau ou dans le menu Démarrer. Le cartable s'ouvre dans sa propre fenêtre, sans barre d'adresse ni onglets, comme une appli : mode « appli » (`--app`) du navigateur par défaut s'il s'agit de Chrome ou d'Edge, sinon d'Edge, présent sur tout Windows 10 et 11. Cette fenêtre affiche tout de suite « Le cartable s'ouvre… » pendant que le cartable démarre en arrière-plan, sans fenêtre noire (Ollama compris si l'IA tourne sur ce PC), puis bascule sur http://localhost:3000. Si le cartable tourne déjà, l'icône ouvre juste une fenêtre. Le .bat ouvre lui aussi le cartable dans ce genre de fenêtre (`lanceur.ps1 -Ouvrir`).

L'icône est créée par **Installer Excalibur.bat**, puis remise à jour à chaque lancement (si le dossier a bougé, relancer `Installer Excalibur.bat` une fois). Tant que l'installation n'est pas finie (Node.js, choix de l'IA, modules), l'icône ouvre l'installation dans une fenêtre, pour répondre aux questions. `Installer Excalibur.bat` sert aussi au dépannage : le cartable tourne alors dans sa fenêtre, qui montre ce qui se passe, et la fermer l'arrête. Après 90 secondes d'attente, la page « Le cartable s'ouvre… » le conseille.

Pour arrêter ou redémarrer : espace parents, page **Réglages**, carte « Le cartable sur ce PC ». **Redémarrer** relit `.env` et redémarre Ollama si besoin ; la page se recharge toute seule. Lancé par `Installer Excalibur.bat`, on peut aussi fermer sa fenêtre. Le plus simple reste de fermer la fenêtre du cartable : le serveur s'arrête tout seul 15 secondes après (le temps de recharger une page ne compte pas). Lancé à la main (`npm start`), il ne s'arrête pas tout seul.

Fichiers : `lanceur.ps1` (le seul lanceur : l'icône, `-Installer`, `-Serveur` qui fait tourner le serveur et le relance sur le code 43, `-Ouvrir`), `Installer Excalibur.bat` (une ligne, car Windows n'exécute pas un `.ps1` au double-clic), `demarrage.html` (la page d'attente, recopiée dans le dossier temporaire avec le bon port), `public/images/excalibur.ico`.

Sur un petit PC, Ollama est lent : une question de quiz prend 30 à 40 secondes, la lecture d'une photo plusieurs minutes. Sans IA, tout fonctionne sauf la lecture des photos, les quiz et les explications.

## Choisir l'IA

Les choix se font dans l'**espace parents**, page **Réglages IA**, carte « Intelligence artificielle », avec les clés API juste en dessous. L'IA se choisit aussi à l'accueil d'un cartable neuf. Le bouton **Tester** essaie le réglage sans le garder ; **Enregistrer** l'applique tout de suite, sans relancer.

- **IA du cartable** :
  - **Ollama** : sur ce PC, gratuit, rien ne sort de la maison. Si Ollama n'était pas encore installé, redémarrer le cartable (bouton **Redémarrer** des Réglages) : la page propose alors de l'installer.
  - **Claude** : payant selon les jetons utilisés. Plus rapide et plus fiable, surtout pour lire les photos. Les photos, les leçons et le prénom sont alors envoyés à Anthropic.
  - **Mistral** : le modèle Mistral Small (`mistral-small-latest`, autre modèle possible avec `MISTRAL_MODEL=` dans `.env`). Payant selon les jetons, nettement moins cher que Claude (environ 0,15 $ par million de jetons lus et 0,60 $ par million écrits fin 2026, à vérifier sur mistral.ai). Il voit les photos. Chaque appel est noté dans `data/consommation.log`. Les photos, les leçons et le prénom sont alors envoyés à Mistral AI. Pas encore essayé sur de vrais devoirs : à comparer avec Ollama et Claude.
- **Lecture des photos** (leçons, exercices, agenda) :
  - **L'IA du cartable** (Ollama, Claude ou Mistral) regarde les photos elle-même. C'est le réglage de départ.
  - **Mistral OCR** : un logiciel spécialisé recopie d'abord le texte des photos, puis l'IA du cartable reçoit ce texte à la place des images. C'est payé à la photo (environ 4 $ pour 1 000 photos fin 2026), et chaque lecture est notée dans `data/consommation.log`. Les photos sont envoyées à Mistral AI. Les couleurs ne passent pas : l'IA ne voit plus les corrections de la maîtresse au stylo rouge ou vert.

### Clés API

Les clés se règlent à part, dans la carte « Clés API », en haut de la page Réglages IA. Claude, Mistral et Mistral OCR restent grisés tant que leur clé n'est pas enregistrée ; sans aucune clé, le cartable tourne avec Ollama (même si `.env` demande Claude ou Mistral). Les clés : **Anthropic** (pour Claude, créée sur [platform.claude.com](https://platform.claude.com)) et **Mistral** (pour l'IA Mistral et pour la lecture des photos, une seule clé pour les deux, créée sur [console.mistral.ai](https://console.mistral.ai)). Une clé n'est enregistrée que si elle marche. **Oublier la clé** la retire ; si elle servait, l'IA repasse sur Ollama, et la lecture des photos sur l'IA du cartable.

Les choix (`IA`, `OCR=mistral`) et les clés (`ANTHROPIC_API_KEY`, `MISTRAL_API_KEY`) sont gardés dans `.env`. Les clés ne reviennent jamais au navigateur et ne sont pas copiées sur une clé USB.

Ollama sur un autre ordinateur de la maison n'est plus proposé, ni dans l'espace parents ni par le lanceur. Une ligne `OLLAMA_URL=` ajoutée à la main dans `.env` reste prise en compte (et le lanceur n'installe alors pas Ollama), mais enregistrer « Ollama » dans l'espace parents la retire.

## Les quatre onglets

- **Aujourd'hui** (ou **Mes vacances** pendant les vacances) : une seule mission du jour. C'est d'abord un devoir qui presse (en retard, pour aujourd'hui ou pour demain ; le mercredi, ceux de jeudi et de vendredi aussi ; le samedi et le dimanche, ceux de lundi et de mardi aussi). Les jours de classe sans devoir, c'est un défi éclair pour réviser les bases : les tables le lundi, l'orthographe le jeudi. Aux tables, chaque calcul a une limite de temps, qui dépend de la période de l'année et de la difficulté du calcul (la grille est dans `public/tables.js`). Ensuite vient une leçon à réviser, un point à retravailler ou la leçon de la semaine. Le mardi et le vendredi soir sont des soirées de pause : sans devoir qui presse, la mission est « Soirée tranquille », et l'enfant peut en demander une quand même. Une soirée de pause sans travail ne casse pas la série de jours. On trouve aussi le « code du chevalier » (son nom suit l'habillage), c'est-à-dire la routine du soir : pas de ligne cartable le mardi, le vendredi et le samedi, pas de ligne devoirs le mardi et le vendredi, et les étoiles se gagnent en cochant les lignes du jour. L'astuce d'organisation, juste en dessous, suit le même rythme : celle du repos les soirées de pause, jamais celle du cartable les soirs sans cartable.
- **Apprendre** :
  - *Mes leçons* : ce qu'il a fait en classe, rangé par matière. Le bouton « 📷 Ajouter une photo », en bas à droite, transforme une photo du cahier en fiche reliée aux objectifs du programme.
  - *Mon année* : les 88 leçons du dossier `programme_cm1`, semaine par semaine selon `programme_cm1/10_Progression_annuelle.md`. Pour déplacer une leçon, déplacer sa ligne dans ce fichier, puis recharger la page. Sur la page d'une leçon, « Clore la leçon » lance un quiz de 8 questions : avec 7 bonnes réponses ou plus, la leçon est marquée « leçon close ✓ ». Les leçons du cahier n'ont pas de bouton : elles se closent toutes seules avec la leçon du programme qui partage le plus d'objectifs avec elles (`cahier.js`), et ne reviennent alors plus en révision. Un parent peut clore une leçon du programme sans quiz, ou la rouvrir : espace parents, page **Leçons**.
- **Devoirs** : « Scanner mon agenda » relève les devoirs sur une photo de l'agenda, et on vérifie la liste avant de l'ajouter. Pour un contrôle, les révisions J-3, J-2 et J-1 se planifient toutes seules.
- **Mon trésor** :
  - *Mes étoiles* : les récompenses et les badges ;
  - *Mes épées* : une épée par jour travaillé, avec un commentaire sur la tendance (l'objet suit le monde : poissons, boucliers, baguettes…) ;
  - *Mes notes* ;
  - *Mon monde* : l'enfant choisit seul son habillage, et le clair ou le sombre ;
  - *Espace parents* (avec un code) : valider les récompenses, et le **programme officiel de CM1** avec ce qui est su, en bonne voie ou à retravailler.

## Les habillages

Dans « Mon trésor › Mon monde », l'enfant choisit parmi douze mondes (dans l'ordre où ils s'ouvrent) :

- **Excalibur · chevaliers** (par défaut) : couronne, bouclier et épée, niveaux de Page à Légende de Camelot ;
- **Pêche à la ligne · rivière** : rivière le jour, lac sous la lune le soir, vaguelettes sous l'en-tête, hibou en bob vert avec sa canne à pêche, un poisson comme objet du jour, niveaux de Têtard de la mare à Légende de la grande rivière ;
- **Mythologie · Olympe** : marbre et soleil le jour, ciel étoilé sur la mer Égée le soir, frise grecque sous l'en-tête, temple en logo, hibou couronné de laurier avec toge et lance, un bouclier rond comme objet du jour, niveaux de Petit berger d'Ithaque à Légende de l'Olympe (Cyclope, Sirènes, Odyssée…) ;
- **OM · Vélodrome** : bleu ciel et blanc le jour, match de nuit sous les projecteurs le soir, rayures bleues et blanches sous l'en-tête, hibou supporter à l'écharpe rayée avec son ballon (il agite un drapeau en attendant), un ballon comme objet du jour, niveaux de Ramasseur de balles à Légende du Vélodrome. Le dessin est original : ni écusson ni joueur réel ;
- **Batman & Joker · Gotham** : la ville la nuit, chauve-souris devant les titres, hibou masqué à la cape, un batarang comme objet du jour, niveaux de Petite chauve-souris à Légende de Gotham ;
- **Pokémon · dresseur** : herbe tachetée, bande rouge et blanche sous l'en-tête, une capsule comme objet du jour, niveaux d'Œuf mystère à Légende des créatures ;
- **Fée · magie** : pastels et étincelles, baguette étoilée, hibou couronné de fleurs avec des ailes, niveaux de Petite graine à Légende enchantée ;
- **Préhisto · dinosaures** : sable et dalles de pierre, petit dinosaure, hibou des cavernes avec sa massue, niveaux d'Œuf de dino à Légende de la préhistoire. L'IA rappelle si besoin que les humains n'ont pas connu les dinosaures ;
- **Galaxie · sabres laser** : fond semé d'étoiles, rayon laser sous l'en-tête, un sabre laser comme objet du jour, niveaux de Poussière d'étoile à Légende de la galaxie ;
- **Manga · héros** : planche de BD (trame de points, traits noirs épais, bulles), torii et shuriken, hibou au bandeau et au katana, niveaux de Débutant à Légende du dojo ;
- **Mario & Luigi · royaume champignon** : ciel semé de pièces, rangée de briques sous l'en-tête, blocs « ? », un champignon comme objet du jour, niveaux de Petite pièce à Légende du royaume champignon ;
- **Harry Potter · sorciers** : parchemin le jour, nuit du château le soir, rayures d'écharpe sous l'en-tête, une écharpe comme objet du jour, niveaux de Petit curieux à Légende de l'école de magie.

Le skin change les couleurs et les formes, le logo et l'icône de l'onglet, les hiboux, le nom des niveaux et des badges, les encouragements et le ton de l'IA. Les étoiles, les niveaux atteints et les données restent les mêmes. Il y a 50 niveaux dans chaque skin : le premier coûte 150 étoiles, chaque suivant 40 de plus (54 390 étoiles au total pour le niveau 50). Atteindre le niveau N rapporte N étoiles, qui comptent pour les récompenses mais pas pour monter de niveau. Tous les 10 niveaux, l'enfant choisit une récompense offerte, que les parents valident comme les autres ; si elle est refusée, il peut en choisir une autre. Les couleurs des onglets ne changent pas, pour que l'enfant se repère toujours.

Les mondes s'ouvrent un par un avec les étoiles gagnées depuis le début (dépenser au trésor ne referme rien) : Excalibur d'emblée, puis Pêche à la ligne à 250 étoiles, Mythologie à 1 000 étoiles, OM à 1 500 étoiles, Batman & Joker à 2 000 étoiles et un nouveau tous les 1 500 étoiles, de 3 000 (Pokémon) à 12 000 (Harry Potter). Au rythme de novembre 2026 (environ 420 étoiles par semaine), le dernier s'ouvre en six mois environ. Les seuils sont en haut de `public/mondes.js` (objet `SEUILS_MONDES`). Un monde pas encore ouvert apparaît avec un cadenas, et la page indique combien d'étoiles il reste avant le suivant. Le monde déjà choisi reste utilisable, même s'il n'est pas encore ouvert.

Chaque habillage existe en clair et en sombre. Dans les réglages, « Couleurs » propose *Comme l'ordinateur* (par défaut, suit le mode clair ou sombre de Windows), *Clair* ou *Sombre*. Le choix vaut pour tous les habillages.

## Les étoiles

+1 par bonne réponse, +5 par chose finie, ×2 sans faute, +4 pour 10 ou 11 sur 12 au défi des tables. On gagne moitié moins pour un quiz Facile, les tables de 2, 5 ou 10, ou un quiz déjà réussi dans la semaine (le quart si déjà réussi deux fois). Le quiz pour clore une leçon rapporte 5 étoiles s'il est réussi, 1 sinon, quel que soit le score.

## Les couleurs de l'épée

L'épée du jour va du rouge au bleu, puis au diamant, et ne redescend jamais dans la journée. Rouge : moins de 3 réponses, ou quiz bâclés. Orange : moins de 50 % de bonnes réponses. Jaune : moins de 70 %, ou moins de 15 minutes de travail. Vert : le reste. Bleu : au moins 85 % sur un vrai quiz (leçon nouvelle ou pas réussie récemment). Diamant : bleu, et au moins 5 quiz à 100 % dans la journée (les défis ne comptent pas). Les défis et les quiz Faciles ne comptent pas comme vrais quiz. Dans « Mes épées », le jour même n'apparaît qu'à partir de 18 h. Tous les seuils sont en haut de `public/epee.js` (objet `SEUILS`).

## Le code parent

Il est gardé haché par le serveur. On ne peut donc pas le lire dans la page, même avec les outils du navigateur. Code oublié : supprimer la ligne `config / pin` de la base, puis en créer un nouveau.

Le bon code ouvre une session de 15 minutes, comptées depuis la dernière action. Le serveur la reconnaît à un jeton que la page garde en mémoire. Elle se ferme quand on quitte l'espace parents, au bout de 15 minutes sans rien faire, ou si le serveur redémarre : la page redemande alors le code. Tant que la session est ouverte, rien d'autre n'est demandé.

Sans session, le serveur refuse ce qui relève des parents : les récompenses, la validation des demandes, la clôture d'une leçon sans quiz, les réglages, le programme, et le réglage de l'IA. Les données de l'enfant (leçons, quiz, notes) restent libres. Tant qu'aucun code n'existe, tout est permis.

## Les calculs des quiz

L'IA donne l'opération de chaque question de calcul, et le cartable refait le calcul lui-même. Si l'IA s'est trompée dans son corrigé, la bonne réponse est rétablie, ou la question est écartée.

## Depuis un autre appareil de la maison (même wifi)

Ajouter `HOST=0.0.0.0` dans `.env`, relancer, puis ouvrir `http://<nom-ou-IP-du-PC>:3000` sur l'autre appareil.
Windows demandera d'autoriser Node.js : cocher seulement les réseaux privés.
L'espace parents, onglet Réglages, bloc « Depuis un autre appareil », rappelle ces étapes et affiche les adresses à taper.

## Sur une clé USB (autre PC, sans rien installer)

Fermer le cartable, brancher une clé en **exFAT ou NTFS** (le modèle fait 5,5 Go, trop gros pour FAT32) avec au moins 10 Go libres, puis double-cliquer sur `cle-usb\Preparer la cle USB.bat`. La clé reçoit un dossier `Excalibur` avec le cartable, les leçons, Node, Ollama et gemma. Sur l'autre PC (Windows 64 bits), double-cliquer sur `Excalibur\Demarrer Excalibur.bat`. L'Ollama de la clé utilise le port 11435 et ses propres fichiers, donc il ne gêne pas un Ollama déjà installé. Les données du cartable sont copiées, mais ensuite les deux cartables vivent chacun de leur côté. Pour une clé avec un cartable vide, lancer `preparer-cle.ps1 -SansDonnees`.

## Sauvegarde

Tout est dans `data/cartable.duckdb`. Le serveur y recopie chaque modification au bout de 3 secondes, ainsi qu'au démarrage et à la fermeture. Si un fichier `cartable.duckdb.wal` traîne à côté, c'est seulement que la dernière modification a moins de 3 secondes : il sera vidé au prochain lancement. Pour une copie à la main, fermer le cartable, puis copier `data/cartable.duckdb`. Le dossier est dans OneDrive, donc il est déjà sauvegardé.

## Mettre à jour

Le plus simple : espace parents, onglet Mise à jour. Sinon, arrêter le cartable, puis clic droit sur **mise-a-jour.ps1** et « Exécuter avec PowerShell ». Il télécharge la dernière version de la branche `main` sur GitHub et remplace le code, sans toucher à `data`, à `.env` ni aux photos. La base est d'abord recopiée dans `data/cartable.avant-mise-a-jour.duckdb`, et une progression annuelle retouchée à la main est gardée dans `programme_cm1/10_Progression_annuelle.avant-mise-a-jour.md`. Si la liste des modules a changé, `node_modules` est supprimé, et le lanceur les réinstalle au démarrage suivant. La version installée est notée dans `.version`. Un fichier supprimé d'une version à l'autre reste sur le disque, sans gêner, sauf les anciens `Demarrer le cartable.bat` et `Mettre a jour le cartable.bat`, que la mise à jour retire.

Dans une copie suivie par git (le PC où l'on développe), le fichier refuse et renvoie vers `git pull`. Les nouveautés n'arrivent chez les autres qu'une fois fusionnées dans `main` et poussées sur GitHub.

## Repartir de zéro

Arrêter le cartable, puis double-cliquer sur **Reinitialiser le cartable.bat** et taper `OUI`. Rien n'est effacé : le dossier `data` est renommé en `data-avant-reinitialisation-<date>`, et le cartable démarre vide au lancement suivant, sur l'accueil (code parent, prénom, récompenses, étoiles). Pour revenir en arrière, supprimer le nouveau dossier `data` et redonner son nom `data` à l'ancien.

## Tester le cartable

- `npm test` vérifie les règles (étoiles, épée, tables, questions, session parent…) en quelques secondes.
- `npm run test:parcours` joue un cartable neuf de bout en bout dans Edge : accueil, quiz depuis la mission, code du héros, demande de récompense, refus sans code parent, espace parents. Le serveur de test tourne sur le port 3100 avec un dossier de données jetable, et l'IA est simulée : la vraie base n'est jamais touchée, et ni Ollama ni Claude ne sont appelés. Pour utiliser Chrome à la place d'Edge : `E2E_NAVIGATEUR=chrome`.

Le code est suivi par git. Les données, les photos et le fichier `.env` n'y sont pas.

Sources du programme : français et maths, BO n°16 du 17 avril 2025 ; histoire-géographie, BO n°22 du 28 mai 2026. Pour les sciences et l'EMC, la liste est indicative, car le programme officiel n'est pas découpé par année.
