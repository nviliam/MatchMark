# MatchMark – fejlesztési ötletek

A projekttel kapcsolatos, még kidolgozásra váró ötletek gyűjtőhelye.
Ha egy ötlet konkrét fejlesztési feladattá válik, GitHub issue készülhet belőle.

Az eredeti szekciók a fejlesztés történetét is őrzik. Az aktuális állapotot az
alábbi dátumozott összefoglaló jelzi; a további termékirányt a dokumentum végén
szereplő roadmap írja le. Az elemzői nézet és az eseményrögzítés alapjai már készek.

Állapotok: **elkészült**, **részben elkészült**, **tervezett**, **ötlet**.
A kipipált részfeladatok már megvalósultak; az üres jelölők a hátralévő munkát jelzik.

**Történeti MatchMark v1 release-állapot (2026. november 7.):** a 15 fő eventet kezelő
modell, a runtime roster CRUD, a dark premium / Broadcast Review design és a
screenshotokkal támogatott How to use elkészült. A jelenlegi felületet a felhasználó
manuálisan is ellenőrizte. A korábbi szekciók tesztszámai történeti ellenőrzéseket
jelölnek; az akkori release teljes ellenőrzése 98 tesztből állt.
Azóta a kézi JSON export/import és videó-újracsatolás is elkészült (11. pont).
Az IndexedDB autosave/recovery azóta implementálva lett (Phase 4, 11.1);
a kézi JSON export továbbra is hordozható backup. A shortcutkiosztás localStorage-ban marad meg.

## Lifecycle UX – Phase C, 2026. december 7.

A `develop` munkapéldányában implementálva, még nem commitolt vagy kiadott változás.
A Phase A/B módosítások és a meglévő magyar feliratok megmaradtak.

- [x] A fő Exit natív, lokalizált Exit analysis dialogot nyit, biztonságos Cancel fókusszal.
      Három fő döntés: Export and exit / Exit without exporting / Cancel.
      A kérdés hordozható JSON backupra vonatkozik; az IndexedDB autosave külön funkció marad.
- [x] Cancel és Escape megőrzi a videót, committed adatokat, félkész EventFormot, filtert és overlayt.
      Pending create/edit esetén külön figyelmeztetés jelzi, hogy csak megerősített kilépéskor vész el.
- [x] Közös, paneltől független `exportCurrentAnalysis()` művelet a panel és Exit számára;
      ugyanaz a canonical snapshot, serializer, fájlnév és download helper. Draft nem exportálódik.
      Sikertelen letöltésindításnál a dialog és az elemzés megmarad, retry/Cancel/no-export választható.
- [x] A `useSessionRecovery.settleForExit()` megvárja a bootstrapot és a legfrissebb committed
      snapshot meglévő soros autosave műveletét; nincs második persistence mechanizmus.
      Várakozás közben Finishing local save visszajelzés, Cancel után a késői Exit befejezés érvénytelen.
- [x] Hiányzó/hibás storage vagy invalid, védett recovery esetén rövid warning és külön Exit anyway
      kockázatelfogadás kell a backup nélküli kilépéshez. Sikeres JSON export ilyenkor is enged kilépni.
- [x] Teardown előtt explicit autosave suspend, majd lifecycle cancel/token invalidálás,
      probe cleanup, pause/detach és az ownership hook által egyszeri aktív URL release.
      Stale active-video metadata/error callback nem aktiválhat és nem törölhet később adatot.
      Committed domain és canonical video metadata marad memóriában a következő final commitig;
      teardown nem ír üres, videó nélküli vagy részleges snapshotot a recoveryre.
- [x] Exit sosem clear/discard művelet. A legutóbbi sikeres recovery megmarad a landing cardon.
      Continue → Select video → common finalization csak committed adatot állít vissza,
      playback position és draft nélkül.
- [x] Megerősített Exit közvetlenül a teljes landingre visz, természetes fókusszal.
      Resume analysis, Change video köztes nézet, resumeTime, handler/ref/focus effect,
      compact picker props/CSS és a kapcsolódó i18n kulcsok eltávolítva.
- [x] A VideoPicker normál landinget mutat How to Use, Select video és Load analysis funkcióval;
      a recovery card és Phase A/B candidate flow-k megmaradtak. Új elemzésnél a roster/player
      allocator megmarad, events/event allocator csak sikeres final commitkor resetelődik.
- [x] Exit alatt event shortcuts, Quick Seek, háttér Escape és shortcut assignment capture tiltva;
      a workspace inert. Exit Review továbbra is csak Review-ból lép ki.
- [x] Session schemaVersion 1, recovery storageVersion 1, DB/store/key, validator, comparison,
      event/domain modell és localStorage language preference változatlan.
- [x] ARCHITECTURE, README és a How to Use szükséges kilépési/folytatási instrukciói frissítve.
      A régi, nem renderelt SessionRecoveryPrompt Phase D cleanupra maradt; a megosztott
      `.session-import-confirmation` CSS-t a Discard és az új Exit dialog is használja.
- Ellenőrzés: baseline **260/260**, Phase C után **281/281 teszt sikeres**;
      21 új Exit integrációs eset és átvezetett Resume regressziók.
      Lint, build, strict TypeScript és `git diff --check` sikeres.
- [ ] Manuális browser QA: natív dialog/Tab/Escape/fókusz EN/HU, JSON download siker/hiba,
      lassú/hibás IndexedDB, Cancel mentés közben, draft/edit megőrzés/eldobás,
      Exit → full landing → New / Load / recovery Continue, tényleges URL/média cleanup.
- [ ] `load-video.png` és `session.png` továbbra is elavult. Új Exit dialog screenshot és recovery
      card capture szükséges Phase D-ben. PNG nem módosult, screenshot nem generálódott.
- [ ] Phase D: teljes útmutató-/dokumentációfrissítés, megmaradt legacy cleanup és screenshotok.

## Lifecycle UX – Phase B, 2026. december 7. (történeti fázisállapot)

A `develop` munkapéldányában implementálva, még nem commitolt vagy kiadott változás.
A Phase A módosításai és az elfogadott magyar feliratok megmaradtak.

- [x] Landing-only Load analysis / Elemzés betöltése: natív JSON picker,
      meglévő read/parse/validate boundary, majd staged `source: "import"` candidate.
      Valid JSON önmagában nem alkalmaz domain state-et, nem detachol és nem ír recoveryt.
- [x] Nincs JSON confirmation, imported summary card vagy aktív Session panel import.
      Az aktív panelben autosave státusz és export maradt.
- [x] Import és recovery közös Select video → probe → compare → final commit útvonalat használ.
      Egyezésnél automatikus véglegesítés; nincs metadata táblázat vagy további Continue.
      Az unknown metadata önmagában nem mismatch; a pure comparison szabályai változatlanok.
- [x] Mismatchnél rövid warning és pontosan két döntés: Choose another video / Use this video anyway.
      Az első kap fókuszt, csak az explicit elfogadás commitol eltérő videót.
      Choose another megőrzi az elemzésjelöltet, az előző probe URL felszabadul.
- [x] A videó picker bezárása után az elemzésjelölt újrapróbálható marad;
      explicit Cancel törli, landingre tér vissza és nem változtat domain/recovery adatot.
      JSON read/schema hiba rövid lokalizált üzenetet kap; a belső structured error code megmarad.
- [x] Stale JSON A/B read, unmount, stale video callback és ismételt accept/readiness elleni védelem.
      New video előkészítés lecsatlakoztatja a JSON boundary-t, így egy korábbi read nem léphet közbe.
      A probe és aktív URL külön tulajdonosnál marad; sikeres aktív URL-allokáció előtt nincs domain apply.
- [x] Candidate nem triggerel autosave-et; csak final commit után engedélyezett a mentés.
      A régi rekordot a sikeres, soros save váltja fel, nincs előzetes clear.
      Session/recovery schema, validator, comparison, language preference változatlan.
- [x] Exit, Resume, Change video, resumeTime, compact landing és New analysis reset/roster szabályai megmaradtak.
- [x] Confirmation refs/effectek, summary props/callbackok, megszűnt i18n kulcsok és comparison CSS eltávolítva.
      A már nem renderelt SessionRecoveryPrompt és a még megosztott discard-dialog CSS Phase D-re maradt.
- Ellenőrzés: baseline **237/237**, Phase B után **260/260 teszt**; 23 új import integration eset,
      az előző 33 lifecycle eset és a domain/session regressziók megmaradtak.
      Lint, build, strict TypeScript és `git diff --check` sikeres.
- [x] ARCHITECTURE és README célzottan frissítve; How to Use csak a közvetlenül hamis
      import/reattachment instrukcióknál változott, teljes rewrite és redesign nélkül.
- [ ] Manuális browser QA: JSON → eredeti videó → automatikus elemzés, mindkét picker Cancel,
      mismatch/Choose another/Use anyway, billentyűzet/fókusz/Tab, EN/HU, reload és valódi IndexedDB.
- [ ] `load-video.png` és `session.png` elavult: recovery card/landing-only Load analysis,
      illetve autosave/export-only panel. Külön import/reattachment screenshot nincs a hat asset között.
      PNG nem módosult; az alt szövegek a meglévő képeket írják le.
- [x] Phase C: Exit prompt és Resume/Change video köztes nézet kivezetése.
- [ ] Phase D: teljes útmutatófrissítés, cleanup, screenshotok és browser QA.

## Lifecycle UX – Phase A, 2026. december 7. (történeti fázisállapot)

A `develop` munkapéldányában implementálva, még nem commitolt vagy kiadott változás.
A korábbi release-leírások történeti állapotok; az alábbiak a mostani lifecycle-et pontosítják.

- [x] A landing checking, valid/invalid recovery és storage failure mellett is használható;
      startup recovery modal nem renderelődik. A renderelés és az autosave írásengedélye külön concern.
- [x] Valid rekordnál landing recovery card: mentési idő, videónév, Continue / Discard;
      forrása kizárólag a legutóbbi sikeresen betöltött/mentett és validált rekord.
      Pending write alatt Saving státusz látszik, a korábbi rekord nem állítja magáról, hogy az új revision mentése.
- [x] Continue csak staged recovery candidate-et készít. A `useAnalysisLifecycle` runtime tokennel,
      stale callback védelemmel és egyszeri final commit kapuval koordinál; nincs saját validatora,
      domainmodellje, tárolóadaptere vagy Object URL ownershipje.
- [x] Recovery véglegesítés: meglévő metadata probe/comparison és explicit elfogadás,
      majd sikeres aktív URL-allokáció után domain apply + video + analysis + autosave permission.
      Mismatchhez továbbra is Use this video anyway kell. Cancel/hiba megőrzi a korábbi rekordot.
- [x] New analysis csak sikeres metadata readiness és aktív URL előkészítés után resetel.
      A roster/player allocator megmarad, events ürül, event allocator az eddigi szabály szerint resetel.
      Régi recoveryt nem clear töröl: a committed új elemzés soros autosave put-ja váltja fel.
- [x] Discard külön natív megerősítés Keep/Discard, Escape és fókusz-visszaadással.
      Clear nem változtat domain state-et; unchanged snapshot nem írhatja azonnal vissza a rekordot.
      Invalid recovery inline jelzés és szünetelő autosave, explicit discardig nincs felülírás.
- [x] Session JSON schemaVersion 1, recovery storageVersion 1 és envelope változatlan.
      Videó/candidate/token/source/nyelv nem kerül a persistence-be; adapter, validator,
      történeti player ID-k, allocatorok és serialized write queue megmaradnak.
- [x] Phase A-ban megmarad a JSON import confirmation, importált analysis card,
      aktív Session panel import, reattachment Continue, valamint Exit/Resume/Change video.
- Ellenőrzés: **237/237 teszt sikeres** (33 új lifecycle teszt), lint, build és külön strict
  TypeScript ellenőrzés sikeres. A baseline előtt csak két stale magyar UI assertion
  igazodott az elfogadott gombfeliratokhoz; utána a baseline 204/204 volt.
  Az automatizált tesztek szimulált hooks/media környezetben futnak;
  elérhető böngésző hiányában a valódi média-/fókusz-/IndexedDB QA hátravan.
- [x] Phase B: JSON candidate bekötése a közös staged/final commit útvonalra,
      landing-only import és egyszerűsített reattachment UX (lásd a fenti aktuális állapotot).
- [x] Phase C: portable JSON backup Exit prompt és Resume/Change video köztes nézet kivezetése.
- [ ] Phase D: teljes útmutató-/dokumentációfrissítés, cleanup és screenshotok.
- [ ] Manuális browser QA: valódi IndexedDB + média, picker Cancel, mismatch/Choose another,
      invalid discard, tárolási hibák, Tab/Escape/fókusz, EN/HU és keskeny viewport.
- [ ] `load-video.png` elavult az új recovery kártya miatt; `session.png` Autosave blokkja
      továbbra is újrafelveendő. Screenshot asset nem módosult.

## Korábbi állapot – 2026. december 1.

A persistence Phase 1–4 implementálva; a Phase 4 a `0d2b898` committal mainre és
Vercel productionbe került. Az EN/HU UI a `develop` munkapéldányában implementálva,
code-level ellenőrzéssel, még nem commitolt vagy kiadott változásként. A teljes
manuális browser QA továbbra is hátravan. Az alábbi refaktor-
és kiadási eredmények a november 13-i történeti ellenőrzést dokumentálják.

**Állapot: clean-code / robustness refaktor és dokumentáció elkészült, mainre kiadva.**
A refaktor nem adott új dependency-t, backendréteget vagy globális state store-t.
A 15 eventes domainmodell, schemaVersion 1, explicit Save, roster hard delete,
Unknown player fallback, szűrt Review és a tagging workflow megmaradt.

### Session roundtrip és biztonságos videóválasztás

- [x] Törölt játékosra hivatkozó történeti event exportálható és visszaimportálható.
  Az eredeti numerikus `playerId` megmarad; a hiányzó roster-bejegyzést nem hozzuk
  létre és az ID-t nem remapeljük. A felület továbbra is `Unknown player` állapotot mutat.
- [x] Az import `nextPlayerId` ellenőrzése a roster és az eventek történeti player-ID-it
  is figyelembe veszi. Például történeti ID 4 mellett a következő ID 3 érvénytelen,
  5 érvényes. Hibás ID, hiányzó kötelező player, hibás event és allocatorütközés továbbra is elutasított.
- [x] Normál videóválasztásnál előbb fájlvalidáció és `createObjectURL`, csak siker
  után analysis/workflow reset és aktiválás történik. URL-létrehozási hibánál a régi
  videó, URL, eventek, roster és draft megmarad; érthető hibaüzenet jelenik meg.
  Sikeres új normál videónál az eventtörténet, event allocator és session metadata
  újraindul, a roster és player allocator megmarad. Reattach esetén nincs domainreset.

### React-felelősségek szétválasztása

- [x] `src/hooks/useMatchSession.ts`: players/events state, session metadata és
  monoton player/event allocatorok; domain CRUD, validált import alkalmazása,
  reset és snapshothoz szükséges adatok. Nem foglalkozik videóval vagy UI-state-tel.
- [x] `src/hooks/useVideoSource.ts`: File, active/candidate URL, metadata/readiness,
  import miatti detach, reattach és cleanup. Minden hookpéldány csak a saját URL-jeit
  szabadítja fel. A workspace és a probe külön példány; elfogadáskor külön aktív URL
  készül, nem történik URL-tulajdonjog-átadás. Replacement/discard/unmount cleanup
  és a stale candidate callbackek védelme tesztelt.
- [x] `src/hooks/useAnalysisShortcuts.ts`: globális event-tagging és Quick Seek
  listenerek, külön enablement, typing/modifier/repeat/composition guardok és cleanup.
  A fizikai Digit2/3/4, Shift irányváltás és a Settings capture prioritása megmaradt.
- [x] `src/components/VideoPicker.tsx`: landing/inactive/Resume/importált session
  megjelenítés és callbackek. Nincs saját domain-, JSON- vagy URL-lifecycle logikája;
  a Resume ref és a `VideoReattachment` beágyazása megmaradt.
- A `VideoPlayer` továbbra is koordinátor: video element ref, playback/seek,
  draft/edit/delete workflow, filterek, Review index, overlayk, Escape-prioritás,
  fókusz, import/export és reattach összekötése. A snapshot és metadata comparison
  pure utility maradt. Ezek további szétbontása nem része az elkészült munkának.

### TypeScript, CSS és accessibility

- [x] `tsconfig.app.json`: `strict: true`; nem került be `noUncheckedIndexedAccess`
  vagy `exactOptionalPropertyTypes`. A strict ellenőrzés a jelenlegi kódon hibamentes.
- [x] Bizonyítottan elavult CSS eltávolítása, köztük a régi EventForm/fieldset/legend,
  radio és `.player-picker` szabályok; a használt responsive/state override-ok megtartásával.
- [x] Funkcionális CSS-felbontás: `App.css` app/workspace layout; `styles/panels.css`,
  `eventWorkflow.css`, `howToUse.css`, `review.css` funkcionális stílusok; `index.css`
  globális alapok/tokenek. Az `App.tsx` import sorrendje: App → panels → eventWorkflow
  → howToUse → review. Az Exit Review explicit `.review-exit` classt kapott a
  DOM-pozíciótól függő `button:last-child` helyett. A felbontás nem redesign.
- [x] Import confirmation natív `<dialog>` / `showModal()`, kezdeti Cancel-fókusz,
  Escape cancel, fókusz-visszaadás, accessible name/description és inert háttér.
  A reattach reading/result/return fókuszcélokat, a player form mezőhöz kötött
  hibaüzeneteket és a Saved státusz régióját is pontosítottuk.
- [x] A natív dialogra maradt régi, széles és áttetsző confirmation-stílus javítása:
  legfeljebb 480 px-es navy panel, 16 px viewport-margó, sötétített/enyhén blurölt
  `::backdrop`, külön tördelhető actions sor, secondary Cancel és primary Import.
  600 px alatt kisebb padding; szűk/alacsony viewporton wrap és belső scroll.
  Az importvalidáció, sessioncsere és accessibility-viselkedés nem változott.

### Dokumentáció, ellenőrzés és kiadás

- [x] A gyökér `README.md` teljes angol újraírása a tényleges funkciók, local-first
  workflow, stack, korlátok, meglévő screenshotok és football-analysis háttér alapján.
- [x] Új gyökér `ARCHITECTURE.md`: domainmodell, state/URL ownership, import validation,
  allocatorok, keyboard/Review flow, atomic error handling és a tesztharness korlátai.
- A november 13-i, merge utáni ellenőrzés: **159/159 teszt sikeres**, `npm run lint`,
  `npm run build`, külön `npx tsc -p tsconfig.app.json --noEmit --incremental false --strict`
  és `git diff --check` sikeres. Ez a kiadáskor ténylegesen lefuttatott ellenőrzés,
  nem a jelen dokumentációfrissítéskor újrafuttatott eredmény.
- A tesztek domain CRUD/allocator, törölt player roundtrip, normál video-select
  atomicitás, active/probe URL lifecycle, shortcut/capture, VideoPicker és accessibility
  markup/handler regressziókat is lefednek. A custom harness szimulált hooks/media
  környezet; nem valódi browser DOM/E2E, és nem igazol teljes WCAG megfelelést.
- `develop` → `main` fast-forward merge és push: `44a4a5b`, konfliktus nélkül.
  A GitHub–Vercel repository-kapcsolatot és MatchMark-hozzáférést helyreállítottuk;
  a Production branch `main`. A korábbi kapcsolatvesztés pontos oka nem igazolt.
  Kézzel indított deployment után a `44a4a5b` **Ready / Production** állapotát
  screenshot igazolta; a felhasználó az éles Import session működését is ellenőrizte.
  A következő main push automatikus deploymentjét még külön meg kell figyelni.
- További manuális browser QA: teljes import Cancel/Escape/Tab/fókusz flow,
  reattach match/mismatch és retry, panel/Review regressziók, valamint keskeny viewportok.
  A sikeres importpróba nem helyettesíti ezeket az ellenőrzéseket.

**Következő termékprioritások:** Phase 4 és EN/HU UI manuális browser QA
a Nagykeró publikus beta előtt. Az autosave/recovery implementálva; a kézi session export/import/
reattach már kész alap; a saved analyses könyvtár, summaries/CSV, Review shortcutok
és lead-in settings továbbra is tervezettek. Újabb általános React-refaktor nem önálló cél.

## Magas prioritás

### 1. Fix, görgetésmentes elemzői nézet

**Állapot: elkészült (böngészős vizuális ellenőrzés még hátravan).**

- [x] A videó betöltése után a felület váltson fix elemzői nézetre, de csak a videó felület, az action gombok
      és az alsó specifikációs sáv férjenek el a rendelkezésre álló képernyőn. (A Matchmark és a change videos rész egyáltalán ne látszódjon). Csak a fentiek töltsék ki a képernyőt és ne lehesen görgetni
- [x] Ebben a nézetben ne lehessen görgetni az oldalt; a videó, az action gombok
      és az alsó specifikációs sáv férjenek el a rendelkezésre álló képernyőn.
- [x] A videó maradjon domináns. A vezérlők mérete szükség szerint csökkenthető,
      a kényelmes kattinthatóság megtartásával.
- [x] A bottom rail fix, 56 px-es területet kapjon; a form megnyitása ne változtassa meg a grid méreteit.
- [x] Böngészőben ellenőrizni a megjelenést és a görgetésmentességet 1920×1080, 1366×768 és 1280×720 méreten.

Megvalósítás: `100dvh` magas analysis layout, csak ebben a nézetben tiltott
oldalgörgetéssel. A top rail 40 px magas, a két oldalsó rail 44 px széles.
Szűk helyen kizárólag a bottom rail belseje görgethető.

A v1 eventkészlethez a felső rail hat, a bal négy, a jobb öt actiont tartalmaz.
Az oldalsó gombhossz `clamp(72px, calc((100dvh - 152px) / 5), 152px)`;
a felső event gombok vízszintes paddingje 8 px. A railméretek nem változtak.
900 px-től a bal rail vizuális sorrendje **alulról felfelé**: Goal, Chance,
Goalkeeper, Custom (`column-reverse`). 900 px alatt a vízszintes sorrend ugyanilyen,
balról jobbra. Az új 15 gombos elrendezés böngészős vizuális ellenőrzése még hátravan.

### 2. Letisztult elemzői nézet és Exit gomb

**Állapot: elkészült (valódi böngészős ellenőrzés még hátravan).**

- [x] Videóbetöltés után ne jelenjen meg a fájlnév és a formátumajánlás
      (például `g5898219-fullhd.mp4`, `Recommended format: MP4 (H.264)`).
- [x] A videóválasztó információs blokk ne jelenjen meg az elemzői nézetben
      (feltételes rendereléssel megvalósítva).
- [x] A jobb felső sarokban legyen egy Exit gomb, amely visszavisz a kezdő,
      görgethető oldalra.
- [x] Az Exit állítsa meg a videót, de őrizze meg a betöltött videót, a lejátszási
      pozíciót, a mentett eseményeket és a félkész esemény adatait.
- [x] A kezdőnézetben egy Resume analysis gombbal lehessen folytatni az elemzést.
- [x] Resume után a videó a mentett pozícióra térjen vissza, szüneteltetett állapotban.
- [x] A félkész esemény kitöltött mezői és az eredeti timestamp maradjanak meg.
- [x] Exit csak nézetváltás legyen; új videó kiválasztása továbbra is állítsa alaphelyzetbe az elemzést.
- [x] A Quick Seek csak az aktív analysis nézetben működjön.
- [x] A megőrzés első körben az aktuális elemzésre vonatkozzon; az oldal
      újratöltése utáni visszaállítás külön későbbi fejlesztés.
- [x] Böngészőben ellenőrizni az Exit/Resume működését: pozíció és paused állapot,
      mentett események, félkész form, valamint új videó választásakor reset.
- Függőség: a fix elemzői nézet kialakítása.

Megvalósítás: az analysis mód külön React state az `App` komponensben;
a mentett lejátszási pozíció a `VideoPlayer` state-jében marad. Exitkor a videó
és az `EventForm` csak rejtetté válik, nem kerül lecsatolásra. Nincs tartós tárolás.
Az A–D forgatókönyvek szimulált komponensellenőrzése, a lint és a build sikeres.

### 3. Lépésenkénti eseményspecifikálás az alsó sávban

**Állapot: elkészült.** A specifikáció lépésenként halad; a Player kiválasztása után
ellenőrző összefoglaló és külön Save gomb következik. Kizárólag explicit mentés történik:
a Save gombbal vagy az ugyanazt a handlert hívó Ctrl+Enter / Cmd+Enter kombinációval.

- [x] A videó körüli eseménygombok maradjanak a jelenlegi elrendezésben.
- [x] Az alsó sáv kezdetben üres legyen. Esemény indításakor az aktuális draft,
      mentés után az utolsó mentett esemény összefoglalója jelenjen meg; Recent Events lista ne legyen látható.
- [x] Az esemény további adatait kizárólag az alsó sávban lehessen kiválasztani,
      egyszerre csak az aktuális lépés lehetőségeivel.
- [x] Shot kiválasztása után az Outcome lehetőségei legyenek: Goal, On Target, Off Target, Blocked.
- [x] Egy opció kiválasztása automatikusan vigyen a következő szükséges lépésre.
      A Custom szöveges Description lépése validált Next gombbal folytatható.
- [x] A sorrend a központi definíció mezői → Player → Review event → Save legyen.
      Shot: Outcome → Body Part; Pass: Pass type → Outcome; Goalkeeper: Goalkeeper type;
      Cross/Dribble/Ball Control/Tackle/Aerial Duel: Outcome; Custom: Description.
      A mező nélküli események rögtön a Player lépésre kerülnek (részletek: 6.1).
- [x] A Player kiválasztása legyen az utolsó specifikációs lépés.
      Custom esetén a No player is választható. Ezután jelenjen meg a Save gomb;
      automatikus mentés nincs.
- [x] A végső Review event lépésben Ctrl+Enter / Cmd+Enter is menthessen,
      kizárólag akkor, ha a Save gomb is használható.
- [x] A Back, Cancel és Save vezérlők balra igazítva jelenjenek meg.
- [x] Az addigi választások kompakt összefoglalóban legyenek láthatók; hiányos vagy hibás adatokat ne lehessen menteni.
- [x] A Back pontosan egy specifikációs lépéssel vigyen vissza, a választások megtartásával.
      A korábbi érték legyen vizuálisan kijelölve, és újra kiválasztható vagy módosítható.
- [x] Új esemény létrehozásakor a Cancel és az Escape dobja el a teljes draftot, mentés nélkül; az alsó sáv ürüljön ki.
      Az Escape csak aktív analysis nézetben, félkész eseménynél működjön, listener cleanuppal.
- [x] Az action gomb megnyomásakor rögzített timestamp maradjon változatlan
      kitöltés, Back, módosítás, várakozás és Save alatt is.
- [x] Mentés után az utolsó elmentett esemény összefoglalója maradjon látható
      az alsó sávban mindaddig, amíg a felhasználó új timestampelt eseményt, Edit szerkesztést vagy Delete megerősítést nem indít.
- [x] Új esemény indítása csak az összefoglalót cserélje draftra; a teljes mentett eseménylista maradjon meg.
- [x] Exit/Resume őrizze meg az aktuális lépést, választásokat és timestampet,
      valamint a már elmentett esemény összefoglalóját is. Új videó resetelje ezeket.
- [x] A workflow ugyanabban a fix, 56 px-es bottom railben jelenjen meg;
      lépésváltáskor ne változzon a grid méretezése. Szűk helyen csak a sáv belseje görgethető.
- [x] Az új workflow összes lépését böngészőben is ellenőrizni 1920×1080,
      1366×768 és 1280×720 méreten: illeszkedés, stabil videóméret és oldalgörgetés hiánya.
- Függőség: a fix elemzői nézet kialakítása.

Ellenőrzés: mind a 15 eseménytípus, a Save előtti validáció, Back/módosítás,
Cancel/Escape, timestamp-invariancia, a megmaradó Saved összefoglaló,
Quick Seek, Exit/Resume a Player és Save lépésnél, valamint a videócsere/hiba miatti reset
szimulált komponensellenőrzése sikeres. A valódi böngészős ellenőrzés még hátravan.

### 4. Kézi mentés és megmaradó visszajelzés

**Állapot: elkészült.** Az event automatikus véglegesítése és az időzített
visszajelzés nem cél; az alábbi működés a 3. feladattal elkészült.
A már committed sessionadatok háttérmentése ettől külön funkció (11.1, Phase 4 implementálva).

- [x] A Player kiválasztása után külön Save gomb mentse a validált eseményt.
- [x] A form submit és a Ctrl+Enter / Cmd+Enter ugyanazt az `EventForm.saveEvent`
      függvényt használja. A `canSave` ellenőrzi a végső lépést, a disabled állapotot,
      a mezőket és a szükséges játékoskapcsolatot; hiányos adatot a shortcut sem menthet.
- [x] A mentő shortcut hagyja figyelmen kívül az ismétlést, az IME compositiont,
      az Alt/Shift kombinációt és a már kezelt eseményt. A listener csak menthető
      állapotban él, cleanuppal. A Custom textarea sima Entere továbbra is sortörés;
      a Description lépésből Ctrl/Cmd+Enter sem ment idő előtt.
- [x] Sikeres mentés után Saved felirat, timestamp, játékos és eseményspecifikáció maradjon a sávban.
- [x] Az összefoglaló ne tűnjön el időzítővel; lejátszás és Quick Seek közben is maradjon látható.
- [x] Új action gomb indítson új draftot, és azonnal váltsa le a Saved összefoglalót.
- [x] A Saved összefoglalón ne legyen Cancel; a megjelenítés a teljes events state fölötti UI-referencia legyen.
- [x] Az utoljára elmentett esemény mellett legyen Edit gomb.
      Az Edit ugyanazt a lépésenkénti workflow-t nyissa meg a mentett adatokkal előtöltve,
      a Save lépésen. Backkel minden korábbi specifikációs lépés elérhető legyen.
      Save esetén a meglévő esemény frissüljön azonos id-val, timestamp-pel és helyen,
      duplikáció nélkül; Cancel/Escape esetén az eredeti esemény és Saved összefoglaló térjen vissza.
- [x] Aktív Edit közben új action ne indíthasson eseményt; előbb Save vagy Cancel szükséges.
- [x] Exit/Resume őrizze meg az Edit lépését és módosított draft értékeit;
      a saved state Save előtt maradjon változatlan.

Ellenőrzés: mind a 15 eseménytípus create/edit folyamata, előtöltés és Back,
id/timestamp/sorrend/elemszám megőrzése, Cancel/Escape, action tiltás és Exit/Resume
szimulált komponensellenőrzése sikeres. Az új Edit UI valódi böngészős ellenőrzése még hátravan.

- [x] Az utoljára elmentett, látható esemény mellett legyen Delete gomb.
      A törlés külön megerősítést kérjen ugyanabban a fix bottom railben, modal nélkül.
      Megerősítéskor az esemény id alapján kerüljön ki a saved events state-ből;
      a többi esemény adatai és sorrendje maradjon változatlan.
      Ha van korábbi event, annak összefoglalója jelenjen meg; különben a sáv ürüljön ki.
- [x] A Delete megerősítés Cancel/Escape művelete változtatás nélkül állítsa vissza a Saved összefoglalót.
- [x] Delete megerősítés alatt az új action gombok és az Edit ne legyenek elérhetők;
      aktív Edit közben Delete ne legyen elérhető.
- [x] Exit/Resume őrizze meg a Delete megerősítést ugyanarra az event id-ra.
      Videócsere vagy lejátszási hiba törölje a megerősítési állapotot az elemzés alaphelyzetbe állításával együtt.
- [x] A Delete ne módosítsa a videó currentTime értékét és ne indítson draftot.

Ellenőrzés: megerősített törlés, Cancel/Escape, előző összefoglaló visszaállítása,
az utolsó esemény törlése, lista- és videóállapot-integritás, Edit és Exit/Resume,
valamint create/Quick Seek/reset regressziók szimulált ellenőrzése sikeres.
A Delete UI valódi böngészős ellenőrzése még hátravan.

- Függőség: a lépésenkénti specifikációs folyamat kialakítása.

### 5. Events panel, szűrés és visszanézés

**Állapot: részben elkészült.** Az Events panel, a kombinált Event type + Player szűrés
és a Review mode fix context lead-innel elkészült; a lead-in testreszabása későbbi feladat.
A teljes mentett eseménylista React state-ben marad,
és a panel a meglévő click-to-seek kezelőt használja.

#### 5.1 Events panel

Az alapműködés szimulált komponens-/videótesztekkel ellenőrizve. Az overlay és
a saját scroll megvalósítása elkészült; a jelenlegi felületet a felhasználó
a v1 release előtt manuálisan is ellenőrizte. A konkrét képernyőméretekre vonatkozó
külön vizuális ellenőrzési feladatok ettől még megmaradnak.

- [x] Az Exit mellett legyen `Events` gomb, amely kompakt, bezárható overlay/panelt
      nyit meg a videó fölött úgy, hogy a videó jelentős része továbbra is látható maradjon.
- [x] A panel eseménylistája saját területén belül legyen görgethető;
      az elemzői oldal továbbra is maradjon fix, görgetésmentes.
- [x] A teljes mentett eseménylista legyen elérhető a panelben.
- [x] Egy eseményre kattintva a videó ugorjon annak időpontjára, és a panel záródjon be.
- [x] Félkész esemény rögzítése, Edit vagy Delete confirmation közben az `Events`
      legyen letiltva, hogy ne szakítsa meg az aktuális workflow-t.

Megvalósult viselkedés: timestamp szerint növekvő lista, teljes játékosnév és eseményadatok,
üres listánál `No events yet.`. A bezáró gomb és az Escape csak a panelt zárja;
az Exit szintén bezárja, Resume után zárva marad. A panel nyitva tartása alatt
az event actionök és a Saved summary Edit/Delete gombjai tiltottak, a Quick Seek használható.
A listára kattintás pontosan az eredeti timestampre ugrik, és nem indít automatikus lejátszást.

#### 5.2 Event type szerinti szűrés

**Állapot: elkészült, automatizált működési ellenőrzéssel.** A kompakt `Event type`
select az aktív értéket mutatja; a valódi böngészős vizuális ellenőrzés még hátravan.

- [x] Az Events panelben lehessen eseménytípus szerint szűrni.
- [x] Legyen `All` opció és külön szűrő mind a központi konfigurációban szereplő event type-hoz.
- [ ] Az aktív filter legyen vizuálisan egyértelműen jelölve.
      A select aktuális értékének működése tesztelt; a vizuális ellenőrzés még hátravan.
- [x] A panel mutassa a szűrés eredményeként látható események számát.
- [x] A szűrés frontend oldalon, a meglévő React state alapján történjen;
      ne igényeljen adatbázist vagy backendet.

Megvalósult felépítés:

- A `src/config/eventDefinitions.ts` a UI label, a megjelenítési sorrend és a rail-elhelyezés
  közös konfigurációja. A filter, az action gombok és a Shortcut Settings ebből kapják
  a típuslistát/sorrendet és a labelt; ismeretlen ID megjelenítése: `Unknown event`.
- A mentett event továbbra is stabil `type` ID-t tartalmaz (például `shot`),
  eventenként tárolt UI label nélkül. Az adatmodell és a korábbi ID-k nem változtak.
  A label későbbi átnevezése nem igényli a mentett adatok átírását; ez előkészíti
  az eventtípusok módosítását és a későbbi persistence/backend integrációt.
- A filter a VideoPlayer session-szintű, közös `filters` React state-jének része; alapértéke `All`.
  Bezárás, újranyitás, Settingsre váltás és Exit/Resume alatt megmarad;
  videócsere vagy videóhiba esetén `All`-ra áll vissza. Nincs filter persistence.
- A `getFilteredEvents` helper szűrt, timestamp szerint rendezett listát ad vissza;
  nem módosítja az eredeti eseménylistát vagy az event objektumokat. A VideoPlayer
  `useMemo`-val számolja a `filteredEvents` értékét, a count ennek a hosszából származik.
  Az 5.3-mal már a Player filtert is figyelembe veszi, és később a Review számára is átadható.
- Üres elemzés: `No events yet.`; találat nélküli kombináció: `No events match these filters.`.
  A click-to-seek továbbra is az eredeti timestampet és a meglévő handlert használja.
- Ellenőrzés: `npm test` (szűrés, immutabilitás, dinamikus metadata, szimulált panel-lifecycle
  és seek, shortcut/persistence regressziók), lint és build sikeres.

#### 5.3 Player szerinti szűrés

**Állapot: elkészült, automatizált működési ellenőrzéssel.** A valódi böngészős
vizuális ellenőrzés még hátravan.

- [x] Az Events panelben lehessen játékos szerint is szűrni.
- [x] Legyen `All players` opció.
- [x] A Player filter és az Event type filter egymással kombinálható legyen.
- [x] Például lehessen csak egy adott játékos összes lövését vagy passzát megjeleníteni.
- [x] Böngészőben ellenőrizni a két kompakt select illeszkedését, az aktív értékek
      olvashatóságát és a panel saját görgetését a fix analysis layoutban.

Megvalósult felépítés:

- A runtime játékoslista tulajdonosa a `useMatchSession`; a `src/data/players.ts`
  csak a kezdeti demo seed. A VideoPlayer az aktuális rostert adja át az EventsPanelnek;
  a select opciói dinamikusan készülnek belőle.
  A filter nem feltételez fix játékosszámot vagy konkrét neveket/mezszámokat.
- A filter stabil `playerId` alapján működik: a jelenlegi numerikus ID-k és a domain
  típusok változatlanok. A név és a mezszám kizárólag display adat; az event struktúra
  továbbra is csak a `playerId` kapcsolatot tárolja, player label nélkül.
- A közös `formatPlayerLabel` helper (`src/utils/players.ts`) a filterben, az event
  listában, a specifikációs workflow-ban és a Saved összefoglalóban is használatos.
  Ismert játékos: `#9 Kovács Péter`; mezszám nélkül csak a név;
  nem feloldható playerId esetén `Unknown player` jelenik meg.
- A VideoPlayer lokális `filters` state-je `{ eventType, playerId }` formájú.
  A külön `PlayerFilter` típus `Player["id"] | "all"`; az `all` kizárólag UI-érték,
  nem mesterséges domain player. Nincs globális filter state vagy localStorage persistence.
- A `getFilteredEvents(events, filters)` mindkét feltételt AND logikával alkalmazza,
  és timestamp szerint növekvő listát ad vissza. A `filteredEvents` továbbra is
  `useMemo`-val képzett adat, az `events` és a teljes `filters` objektum függvényében;
  nincs külön lista- vagy count state. A találatszám `filteredEvents.length`.
- Mindkét filter megmarad panelbezárás/újranyitás, Settingsre váltás és Exit/Resume
  alatt. Új videó vagy videóhiba ugyanazzal a `resetEventFilters` helperrel állítja
  vissza őket `All` / `All players` értékre. Page reload után nem maradnak meg.
- A szűrés nem módosítja az eredeti event arrayt, az event objektumokat vagy a rostert.
  A click-to-seek továbbra is az eredeti timestampet és a meglévő `seekToEvent` handlert
  használja; a kattintás bezárja a panelt, automatikus lejátszás nélkül.
- Ez az egyetlen közös `filteredEvents` lista az 5.4 Review mode bemenete is;
  a runtime roster-szerkesztés azóta a 7. ponttal elkészült; backend továbbra sincs.

Ellenőrzés: `npm test` (19 teszt), lint és build sikeres. A tesztek lefedik az
All/All, csak típus, csak játékos és kombinált szűrést (például Shot + #9, Pass + #7),
a találat nélküli állapotot, a countot, a filterváltásokat, az immutabilitást,
a 18 játékosos dinamikus opciólistát, az azonos nevű/mezszámú játékosok külön ID-it
és a hiányzó mezszám / ismeretlen player fallbacket. A panel-lifecycle, a kombinált
click-to-seek, a Settings és Exit/Resume alatti megőrzés, a videócsere/hiba miatti
közös reset és a workflow/shortcut regressziók szimulált komponensellenőrzéssel futottak;
ez nem helyettesíti a valódi böngészős vizuális ellenőrzést.

#### 5.4 Szűrt eseménysor visszanézése

**Állapot: elkészült, szimulált komponens-/videóellenőrzéssel.** A valódi böngészős
vizuális ellenőrzés még hátravan.

- [x] A szűrt eseményekből lehessen `Review events` módot indítani.
- [x] Review módban az események időrendben legyenek egymás után visszanézhetők.
- [x] Legyen `Previous` és `Next` vezérlés.
- [x] Jelenjen meg az aktuális pozíció, például `3 / 8`.
- [x] Az aktuális eventre váltáskor a videó automatikusan ugorjon az eseményhez.
- [x] A Review mode-ból lehessen egyértelműen kilépni anélkül, hogy a szűrési állapot elveszne.
- [x] Valódi böngészőben ellenőrizni a Review indítógombot, a panel saját scrollját,
      az alsó navigáció illeszkedését, a Review alatt megnövelt videóterületet,
      a normál layout visszaállását és az oldalgörgetés hiányát.

Megvalósult felépítés:

- Az Events panel `Review N events` gombja az aktuális Event type + Player filterekből
  származó egyetlen `filteredEvents` listát használja. Üres listánál disabled;
  egyetlen találatnál is indítható. Indításkor a panel bezár, az index 0-ra kerül.
- A Review state a VideoPlayer lokális `reviewIndex: number | null` állapota:
  `null` jelenti a kikapcsolt Review-t. Nincs külön `reviewEvents`, event- vagy
  timestamp-másolat; az aktuális esemény mindig `filteredEvents[reviewIndex]`.
- A külön `ReviewControls` komponens a meglévő, fix 56 px-es bottom rail tartalmát
  váltja fel: Previous, 1-től induló pozíció, Next, közös utilitykkel formázott
  eseményösszefoglaló és Exit Review. Review alatt nincs külön app Exit gomb;
  Exit Review után a normál analysis nézetben, a felső railen ismét elérhető.
- A `tagging-workspace-review` class kizárólag a Review state-ből származik.
  Review alatt az `EventButtons` nem renderelődik, így a top/left/right event action
  rail és a shortcut badge-ek sincsenek jelen. A Grid egyetlen rugalmas oszlopra
  és két sorra vált: `minmax(0, 1fr)` videó + változatlan, 56 px-es alsó rail.
  A felső és oldalsó trackek helyét a videó kapja, `object-fit: contain` mellett.
  Az analysis nézet továbbra is `100dvh`, oldalgörgetés nélkül; szűk helyen csak
  az alsó sáv belseje görgethető. Review-n kívül a normál analysis layout változatlan.
- Exit Review, Escape, app Exit, videócsere vagy videóhiba után a normál action
  railek és badge-ek automatikusan visszatérnek. Nincs külön rail-visibility state,
  és a layout-finomítás nem módosítja az indexet, a szűrést vagy a navigációs/seek logikát.
- Az index vagy az aktuális esemény változását figyelő effect a közös `seekVideo`
  helperen át seekel; az 5.5-től kizárólag Review alatt 3 másodperces lead-innel.
  A normál Events click-to-seek ugyanazt az alacsony szintű helpert használja,
  de továbbra is pontosan az eredeti timestampre ugrik. Nincs autoplay vagy automatikus léptetés;
  a natív HTML5 play/pause vezérlés továbbra is használható.
- Az első eseménynél Previous, az utolsónál Next disabled; nincs körbefordulás.
  Egyetlen eseménynél `1 / 1` látszik, mindkét navigációs gomb tiltott.
- Review alatt Events, Settings és minden event action / event shortcut tiltott;
  a Saved Edit/Delete felület helyét a ReviewControls veszi át. Így a felhasználó
  nem módosíthatja a filtereket vagy az eseménylistát navigáció közben.
- Nincs deep copy snapshot. Ha külső frissítés mégis megváltoztatja a listát,
  az aktuális index az új listából számítódik; az új aktuális eseményhez új seek tartozik.
  Ha az index már nem érvényes vagy a lista kiürül, a Review biztonságosan bezárul.
- A hat Quick Seek shortcut Review alatt is működik; nem változtatja az indexet,
  és egy közönséges újrarenderelés nem seekel vissza az eventhez. Previous/Next
  számára most nem készült új keyboard shortcut.
- Exit Review és Escape bezárja a Review-t, változatlan eventekkel és filterekkel;
  visszatér az előző Saved összefoglaló, ha volt ilyen. Az Escape prioritása:
  a shortcut capture előbb elfogyasztja a saját Escape-jét; a közös handlerben
  draft/edit/delete megszakítás, Review kilépés, majd overlay-bezárás következik.
  Ezek a workflow-k a UI-ban kölcsönösen kizárják egymást.
- Az alkalmazás Exit handlere változatlan; a gomb Review-n kívül érhető el. Resume után a filterek
  és a videópozíció megmaradnak, de a Review zárva marad. Videócsere vagy videóhiba
  a meglévő közös resetben a filtereket és a Review indexet is visszaállítja.
- A Review nem persistent, az event adatmodell változatlan; a navigáció nem módosítja
  az `events`, `filteredEvents` vagy `players` tartalmát. Backend nem készült.

Ellenőrzés: `npm test` (26 teszt), lint és build sikeres. Az új tesztek lefedik a
kombináltan szűrt 4 esemény időrendi bejárását, a pontos seeket, a boundaryket,
az üres/egyelemű listát, az adat- és referencia-integritást, a Quick Seeket,
a Review alatti tiltásokat, az Escape prioritásait, az Exit/Resume-ot, a videócsere/hiba
miatti resetet és a külső listafrissítések defenzív kezelését. A teszthelper most
megőrzi a memo/callback referenciákat, és szimulálja a key-capture prioritását is.
A layout-tesztek ellenőrzik az event csoportok és badge-ek eltűnését/visszatérését,
a Review layout class váltását, a bottom rail megmaradását, a videóforrás megőrzését
és az Exit Review utáni normál app Exit / Resume működését. A videó tényleges pixelmérete és a responsive
megjelenés böngészőben még nincs ellenőrizve.
A szimulált ellenőrzés nem helyettesíti a valódi böngészős vizuális tesztet.

#### 5.5 Context lead-in

**Állapot: elkészült, automatizált helper- és szimulált komponens-/videóellenőrzéssel.**

- [x] Review módban a videó ne pontosan az event timestampjén induljon,
      hanem néhány másodperccel előtte, hogy az esemény kialakulása is látható legyen.
- [x] Első verzióban fix, 3 másodperces lead-in legyen.
- [x] A seek soha ne menjen 0 másodperc alá.
- [x] A lead-in későbbi felhasználói testreszabása külön fejlesztés legyen:
      a paraméterezhető helper és ennek dokumentálása elkészült, settings UI nem készült.
- [ ] A későbbi lead-in settings UI megvalósítása külön feladat.

Megvalósult felépítés:

- A `REVIEW_LEAD_IN_SECONDS = 3` konstans egyetlen központi helye a
  `src/config/review.ts`. A `src/utils/review.ts` tiszta
  `getReviewSeekTime(timestamp, leadIn)` helpere számolja a célt:
  `Math.max(0, timestamp - leadIn)`, fölösleges kerekítés és duration-clamp nélkül.
- A helper negatív/nem véges timestampnél 0-ra esik vissza; negatív vagy nem véges
  lead-in esetén 0 másodperces offsetet használ, így hibás lead-in sem seekel előre.
- Kizárólag a Review aktuális eseményét figyelő effect használja a lead-int.
  Start, Previous és Next ugyanazon az útvonalon jut a meglévő `seekVideo` helperhez;
  nincs külön lead-in logika az egyes navigációs gombokhoz.
- A normál Events panel click-to-seekje változatlan: pontosan `event.timestamp`.
  A Quick Seek szintén változatlan, mindig az aktuális `video.currentTime` értékéhez
  képest mozog; a lead-in helperhez nincs bekötve. Autoplay továbbra sincs.
- A ReviewControls az eredeti event timestampet mutatja. A mentett adatmodell,
  az event objektumok, az index, a kombinált filterek, a count és a boundaryk
  változatlanok; nem tárolunk `leadIn`, `reviewSeekTime` vagy `contextStart` mezőt.
- Exit Review megtartja az aktuális videópozíciót és a filtereket; újraindításkor
  ismét az első szűrt esemény lead-in pontjára ugrik. A helper explicit `leadIn`
  paramétere később más értékeket is fogadhat; most nincs settings UI, persistence
  vagy felhasználónkénti beállítás.

Ellenőrzés: `npm test` (31 teszt), lint és build sikeres. Az új tesztek lefedik a
0 / 1.5 / 1.8 / 3 / 3.1 másodperces edge case-eket, a törtértékeket approximate
assertionnel, az eltérő lead-in paramétereket, a hibás inputokat, a Review start / Next /
Previous útvonalat, a 0-ra clampet, az exact Events click-to-seek regressziót,
az eredeti summary timestampet, az eventek változatlanságát, az Exit / újraindítást
és a relatív Quick Seeket. Az új lead-in valódi böngészős lejátszási ellenőrzése
nem történt meg; a komponensellenőrzések szimulált videóelemmel futottak.

#### 5.6 Technikai és költségszempontok

- [x] Az Events panel, a szűrés és a Review mode első verziója kizárólag
      a meglévő lokális videóra és React state-ben tárolt eventekre épüljön.
- [x] Ne legyen szükség videófeltöltésre, backend videófeldolgozásra vagy új külső csomagra.
- [ ] A struktúra később legyen kompatibilis tartós adatmentéssel
      (például Firebase / Firestore), de ez ne legyen előfeltétele az első verziónak.

- Függőség: a fix elemzői nézet, a lépésenkénti specifikációs workflow
  és a stabil mentett event state.

## Közepes prioritás

### 6. Event rendszer továbbfejlesztése és testreszabhatósága

#### 6.1 Event model refactor és konfigurációvezérelt event rendszer

**Állapot: részben elkészült; a jelenlegi működést megőrző metadata/workflow-refaktor
elkészült.** A jelenlegi eventkészlet továbbra sem végleges. A
`src/config/eventDefinitions.ts` a UI- és workflow-metadata központi forrása;
az eventtípusok funkcionális újratervezése, a migration és a backend előtti
véglegesítés későbbi feladat.

Az alábbi felépítés és a 47 tesztes ellenőrzés az eredeti 6.1 refaktort dokumentálja.
A 6.2 azóta text fielddel és opcionális Playerrel, a 6.3 pedig a 15 fő eventből
álló v1 készlettel és subtype-okkal bővítette ezt. A történeti leírás tíz eventre
vonatkozó részei helyett a jelenlegi készlethez a 6.3 az irányadó.

- [x] Minden event type-nak legyen stabil belső ID-ja és külön display labelje.
- [x] Az event action gombok a központi event-definíciókból generálódjanak.
- [x] A filterek automatikusan a központi event-definíciókból készüljenek.
- [x] A keyboard shortcut rendszer ugyanazokat a stabil event ID-kat használja.
- [x] A Review mode ne függjön konkrét eventtípusoktól.
- [x] Event label átnevezése ne igényelje a korábban mentett eventek módosítását.
- [x] Az eventhez tartozó mezők és opciók ne legyenek több komponensben
      szétszórtan hardcode-olva.
- [x] A jelenlegi event-specifikus mezők deklaratív konfigurációból legyenek
      leírhatók: Outcome és Body Part. Új mező vagy subtype nem került be.
- [ ] Új event type hozzáadása lehetőleg csak a központi konfiguráció és a hozzá
      tartozó domain-típus módosítását igényelje.
      A UI már a definíciókból dolgozik, de új domain eseménynél a típusbiztos
      factory és a default shortcut mapping bővítése is szükséges.
- [ ] Meglévő event type megszüntetésére vagy átalakítására később legyen
      migration stratégia.
- [x] A refaktor során a rendszer maradjon TypeScript-szinten típusbiztos;
      ne általános `Record<string, unknown>` alapú eventmodellre épüljön.
- [ ] A backend/persistence bevezetése előtt az eventmodell legyen kellően stabil.

Megvalósult felépítés:

- Az `EventDefinition` stabil `id`, külön `label`, `category`, `rail`, `order`,
  `playerRequired` és rendezett `fields` metadatát tartalmaz. A kulcs és az ID
  egyezését, valamint az eventhez megengedett mezőket/opció-ID-kat a TypeScript
  a meglévő domain union alapján ellenőrzi. A kategória leíró metadata:
  `possession`, `defending` vagy `contest`; nem vezet be új UI-csoportosítást
  vagy workflow-elágazást, és nem kerül a mentett eseménybe.
- Az `EventFieldDefinition` az `outcome` / `bodyPart` ID szerint típusozott union;
  mezőnként label, required flag és típusos `{ id, label }` opciólista tartozik hozzá.
  Minden jelenlegi mező kötelező. A Shot Outcome → Body Part, a Pass / Dribble /
  Tackle / Duel Outcome mezőt kap, a többi event `fields: []` definíciót használ.
  A Tackle és Duel közös Won/Lost opciólistája egyszer szerepel a konfigurációban.
- Az `EventForm` lépéssorrendje a `fields` listából, majd a `playerRequired`
  alapján külön Player lépésből és a változatlan Save előtti Review event lépésből áll.
  A mezőcímkék, opciógombok és választásjelölések a definíciót használják;
  nincs eventtípushoz kötött Shot-ág a formban. A Back, Save, Cancel, Edit prefill
  és az eredeti timestamp megőrzése változatlan.
- Az action gombok railje/sorrendje/labelje, az Events filter és a Shortcut Settings
  eventlistája/labelje ugyanebből a konfigurációból készül. A default billentyűk
  továbbra is az `eventShortcuts.ts` stabil EventType → key mappingjében vannak;
  a shortcut storage és a Quick Seek nem változott.
- A közös `formatEventDetails` a definíciók mezősorrendjével és option labeljeivel
  formázza az Events listát, a Saved összefoglalót, a ReviewControls tartalmát és
  az edit/create workflow összefoglalóját. A játékosmegjelenítés továbbra is a
  közös `formatPlayerLabel` helpert használja. Ismeretlen runtime ID-nál a lookup
  biztonságosan tér vissza; az `Unknown event` fallback megmaradt.
- A `MatchEvent` discriminated union és a mentett event struktúrája változatlan.
  A `createEventDetails` domain factory `switch`-e megmaradt: ez hozza létre az
  eventtípushoz illő objektumot `as MatchEvent` cast nélkül. Az outcome-validáció
  már a közös meződefiníciók opcióit ellenőrzi; metadata nem kerül a mentett adatba.
  Minden jelenlegi event továbbra is kötelező `playerId` kapcsolatot tárol;
  későbbi opcionális játékoshoz a domain és a factory módosítása is szükséges.
- Migration és Custom event nem készült. Új mezőfajtához a domain típusok és
  a típusos field-kezelés bővítése is kell; nem készült általános form builder
  vagy felhasználó által definiálható eventséma.

Audit: a mezősorrend és Shot-specifikus lépés az `EventForm`-ban, az opciók és
labelek a `utils/events.ts`-ben és a formban, az eseményrészletek formázása pedig
az EventList / SavedEventSummary / ReviewControls komponensekben volt ismételve.
Ezeket a központi field metadata és a közös formatter váltotta fel. A domain union,
a típusbiztos factory elágazásai és a default shortcut mapping szándékosan maradtak.
A konkrét eventekre épülő tesztadatok továbbra is regressziós referenciák;
a dinamikus metadata teszt fixture-ja az új definícióalakhoz igazodott.

Ellenőrzés: `npm test` (47 teszt), lint és build sikeres. A 16 új teszt lefedi
a tíz definíció teljességét, egyedi ID-it, az eredeti label/sorrend/rail/opció
kiosztást, minden event create/edit workflow-ját, a Backet, prefillt, kézi Save-et,
Cancelt, a required mezők és a Player validációját, a domain-only factory-outputot,
a közös formázást és az ismeretlen runtime event fallbackjét. Tesztbeli
metadata-módosítás ellenőrzi a mezősorrend és labelek átvezetését a fogyasztókhoz;
egy fordítási teszt hibás ID/field/opció és hiányos domain objektum esetén is
ellenőrzi a TypeScript-korlátokat. A meglévő filter-, shortcut-, Review lead-in-,
seek-, Escape-, Exit/Resume- és reset-regressziók is zöldek. A komponensellenőrzések
szimulált hookokkal/videóval futottak; valódi böngészős vizuális teszt nem történt.

Adatfolyam:

```text
Event definitions
      ↓
Action buttons → Specification workflow → Saved event
                                             ↓
                                  Events list → Filters → Review

Event definitions → Shortcuts → Action buttons
```

#### 6.2 Custom / Other event

**Állapot: elkészült, automatizált és szimulált komponens-/videóellenőrzéssel.**
A Custom a meglévő konfigurációvezérelt event workflow része. A valódi böngészős
vizuális ellenőrzés elérhető böngésző hiányában még hátravan.

Az alábbi technikai rész a Custom eredeti, 11-eventes bevezetésének történeti
leírása. A jelenlegi rail-elhelyezés és shortcut a 6.3 és 8. pont szerint működik.

- [x] Legyen külön Custom / Other event type stabil belső ID-val.
- [x] Custom event mentésekor a felhasználó adhasson egy rövid egyéni leírást.
- [x] A leírás legyen kötelező.
- [x] A leírás hossza legyen korlátozott: legfeljebb 160 karakter.
- [x] Játékos hozzárendelése legyen opcionális.
- [x] A custom event ugyanúgy kerüljön be az Events listába.
- [x] A custom event legyen használható Review mode-ban.
- [x] Lehessen Custom eventre szűrni.
- [x] A mentett adat stabil event type ID-t és a felhasználó által megadott
      `description` mezőt tartalmazzon.
- [x] A custom event UI labelje ne legyen redundánsan minden eventben eltárolva.
- [x] A Custom event később exportnál vagy backend persistence-nél is kezelhető legyen:
      backendfüggetlen domain adatot tárol; tényleges export/backend nincs.
- [ ] Valódi böngészőben ellenőrizni az új bal oldali gombot, a 160 karakteres
      Description mezőt és összefoglalókat, valamint a fix/responsive layoutot.
- Függőség: a 6.1 konfigurációvezérelt eventmodell és a 7. rosterkezelés;
  az opcionális játékos-hozzárendelés ezek közös workflow-ját és runtime rosterét használja.

Megvalósult felépítés:

- Stabil ID: `custom`, UI label: `Custom`, kategória: `other`. A `CustomEvent`
  a `src/types/event.ts` `MatchEvent` discriminated unionjének tagja:
  `id`, `type`, `timestamp`, kötelező `description`, opcionális `playerId`.
  A korábbi tíz event mentett mezői és kötelező játékoskapcsolata változatlan.
- A `src/config/eventDefinitions.ts` `EventFieldDefinition` unionje `type: "options"`
  és `type: "text"` változatot kezel. A Description csak olyan domain eventhez
  rendelhető, amely ténylegesen tartalmazza ezt a mezőt. A központi
  `CUSTOM_EVENT_DESCRIPTION_MAX_LENGTH = 160` adja a limitet és a textarea `maxLength` értékét.
- A közös `validateEventText` trimel, elutasítja az üres/whitespace-only és a
  160 karakternél hosszabb trimelt értéket. A form és a factory ugyanazt a
  metadata-alapú validációt használja; inline üzenet és karakterszámláló segíti a kitöltést.
- Folyamat: Description → Next → Player (optional) → Review → explicit Save.
  A `playerRequired: false` alapján jelenik meg a `No player` opció; üres
  rosterrel is lehet menteni. A kötelező játékost igénylő eventek viselkedése nem változott.
  Back megőrzi a mezőértékeket; Cancel/Escape eldobja a draftot. Exit/Resume megtartja.
- A `createEventDetails` létrehozza a trimelt Custom payloadot. A `createMatchEvent`
  típusbiztos factory állítja össze a mentett eseményt, `as MatchEvent` nélkül;
  játékos nélkül teljesen elhagyja a `playerId` mezőt. Nincs fake ID, player snapshot
  vagy redundánsan mentett label. Az Edit prefill, a játékos hozzáadása/eltávolítása,
  az eredeti ID/timestamp megőrzése, Cancel rollback és az event Delete közös maradt.
- A `formatEventDetails` a text metadata alapján jeleníti meg a leírást az
  Events/Saved/Review és workflow összefoglalókban. A `formatEventPlayer` helper
  hiányzó `playerId` esetén üres szöveget ad; létező, de rosterben nem található
  ID esetén `Unknown player` jelenik meg. A player törlése nem törli a hivatkozást.
- A Custom filter a központi definícióból automatikusan megjelenik. A meglévő
  Event type + Player AND szűrés változatlan: konkrét játékosnál a hozzárendelés
  nélküli eventek kimaradnak, `All players` alatt megjelennek. Nincs `No player` filter.
- Az Events click-to-seek pontos timestampre ugrik; a Review ugyanabból a
  `filteredEvents` listából dolgozik, Previous/Next/count és 3 másodperces,
  nullánál korlátozott lead-innel, autoplay nélkül. A Quick Seek nem változott.
- A Custom gomb a bal rail végére került: ott a meglévő kettő mellé harmadikként
  elfér, a felső railt nem terheli, a tíz eredeti gomb sorrendje és a railméretek
  megmaradtak. A kompakt textarea és a hosszú összefoglalók a fix bottom railen
  belül maradnak; szükség esetén csak a szöveg/rail belseje görgethető.
- Default shortcut: `C`, a közös `eventShortcuts.ts` mappingből; badge, aria-keyshortcuts,
  handler és Settings ugyanazt az értéket használja. A Custom billentyű testreszabható.
  Description gépelése közben az input/textarea guard az event shortcutokat és a
  Quick Seeket is blokkolja. A workflow/overlay tiltások változatlanok.
- A régi, 10-eventes localStorage mapping a teljes konfiguráció validálásán elbukik;
  az új, 11-eventes default töltődik be, és az App meglévő startup effectje visszaírja.
  Ez a korábbi egyedi kiosztást is defaultokra állítja; komplex migration nincs.
- Új event persistence, export, backend és csomag nem készült. Az eventek/roster
  runtime React state-ben maradnak, oldalfrissítéskor elvesznek; csak a shortcutok
  persistentek. Saved-event migration ehhez a bővítéshez nem szükséges; meglévő
  eventtípus átalakításához/megszüntetéséhez továbbra is roadmap-feladat.

Ellenőrzés: `npm test` — 80 sikeres teszt (10 új), lint és build sikeres.
A célzott tesztek lefedik a definíciót, trimet/required/160–161 karakteres határt,
domain-only factoryt, opcionális Playert és üres rostert, create/edit/Back/Cancel/Delete
folyamatot, no-player vs deleted-player megjelenítést és reference countot,
kombinált szűrést, exact seeket, Review lead-int és navigációt, shortcut/badge/Settings
szinkront, tiltásokat, textarea typing guardot, régi shortcut config fallbacket,
valamint az Exit/Resume alatti draftmegőrzést. A fordítási szerződésteszt ellenőrzi
a Custom kötelező leírását és a más eventekre tiltott description mezőt is.
A korábbi 70 regressziós teszt megmaradt; a komponens- és videótesztek szimuláltak.

#### 6.3 Event model v1

**Állapot: elkészült / implementált.** A jelenlegi készlet 15 fő eventből áll;
az eventtípusok későbbi módosítása és migrációja továbbra is külön roadmap-feladat.

- [x] A fő eventek, labelek, mezők és rail-elhelyezések központi forrása az
      `src/config/eventDefinitions.ts`; a `MatchEvent` típusbiztos discriminated union.
- [x] Top rail, balról jobbra: **Pass, Shot, Cross, Dribble, Ball Control, Ball Loss**.
- [x] Left rail, desktopon alulról felfelé: **Goal, Chance, Goalkeeper, Custom**.
      Vizuálisan felülről lefelé: **Custom, Goalkeeper, Chance, Goal**.
      900 px alatt a vízszintes sorrend Goal → Chance → Goalkeeper → Custom.
- [x] Right rail, felülről lefelé: **Tackle, Interception, Clearance, Ball Recovery, Aerial Duel**.
- [x] A subtype-ok a fő eventhez tartoznak, nem külön action gombok vagy filtertípusok:

| Fő event                                                        | Specifikációk, sorrendben                                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Pass                                                            | Pass type: Regular / Key Pass / Long Ball → Outcome: Completed / Incomplete       |
| Shot                                                            | Outcome: Goal / On Target / Off Target / Blocked → Body Part: Foot / Head / Other |
| Cross                                                           | Outcome: Completed / Incomplete                                                   |
| Dribble, Ball Control                                           | Outcome: Successful / Unsuccessful                                                |
| Goalkeeper                                                      | Goalkeeper type: Save / Catch                                                     |
| Tackle, Aerial Duel                                             | Outcome: Won / Lost                                                               |
| Custom                                                          | Kötelező, legfeljebb 160 karakteres Description; opcionális játékos               |
| Ball Loss, Goal, Chance, Interception, Clearance, Ball Recovery | Nincs további event-specifikus mező                                               |

- [x] A Player lépés az event mezői után következik, majd Review event és explicit Save.
      Custom kivételével minden fő eventhez kötelező a játékos.
- [x] Back / Cancel / Save balra rendezve; Ctrl+Enter / Cmd+Enter ugyanazt a
      validált mentést használja, mint a Save gomb. Részletek: 3–4. pont.
- [x] A filterek a fő event ID-jával működnek: például a Pass összes subtype-ja
      egy Pass filter alatt jelenik meg. Review, summary és Edit a subtype-ot is kezeli.
- [ ] Tartós eventadatokra alkalmazható migrációs rendszer; ez a release nem ad hozzá persistence-t.

### 7. Player / roster management

**Állapot: részben elkészült.** A 7.1 Add Player / editable roster foundation,
7.2 Edit Player és 7.3 Delete Player elkészült, szimulált működési ellenőrzéssel.
A runtime roster egyetlen React state-ben él; a kézi JSON mentés/visszatöltés
már kész (11.1), az automatikus megőrzés Phase 4-ben implementálva;
az active/inactive modell továbbra is későbbi feladat.

- [x] A felhasználó vehessen fel új játékost.
- [x] Új játékosnál legalább név legyen megadható.
- [x] A mezszám legyen opcionális.
- [x] Meglévő játékos neve és mezszáma szerkeszthető legyen.
- [x] Szerkesztéskor a játékos stabil `playerId` értéke ne változzon.
- [x] Játékos törölhető legyen.
- [x] Törlés előtt legyen megerősítés.
- [x] Törlés előtt jelenjen meg, hány event hivatkozik az adott játékosra.
- [x] Már eventekben használt játékos törlése ne történjen észrevétlenül.
- [x] A rendszer rosterkezelés közben is kezelje biztonságosan azt az esetet,
      ha egy event `playerId` értéke már nem található az aktuális rosterben.
- [x] Az `Unknown player` fallback továbbra is működjön.
- [x] A Player filter automatikusan az aktuális, szerkeszthető rosterből dolgozzon.
- [x] Az event-specifikációs workflow automatikusan az aktuális rosterből dolgozzon.
- [x] A Review mode player-megjelenítése automatikusan az aktuális rosterből dolgozzon.
- [x] A rosterkezelés se építsen fix játékosszámra vagy konkrét nevekre.
- [ ] A roster struktúrája később backendből is betölthető legyen az UI jelentős
      átírása nélkül.
- [ ] Később megfontolható active/inactive player státusz a hard delete helyett.
- [x] A committed roster visszaállítható oldalfrissítés után (11.1, IndexedDB recovery).

#### 7.1 Add Player / editable roster foundation

- A `src/data/players.ts` kizárólag immutable default/demo seedet exportál
  `DEFAULT_PLAYERS` néven. A tömb és elemei fagyasztottak; a `useMatchSession` saját
  tömböt és saját Player objektumokat másol a kezdeti `players` React state-be.
  Futás közben egyetlen roster van; a form csak a mezőértékeket és a hibát tárolja.
- A `PlayersPanel` az Events/Settings melletti Players gombbal nyitható overlay,
  közös panelstílussal és saját belső scrollal. A teljes rostert a meglévő
  `formatPlayerLabel` formázza, üres állapotban `No players yet.` jelenik meg.
  A sorok Edit actionje a 7.2-ben, Delete actionje és megerősítése a 7.3-ban készült el.
- A Name kötelező, trimelt, legfeljebb 80 karakteres; szóköz, ékezet, kötőjel és
  aposztróf megengedett. A Shirt number opcionális; ha kitöltött, 0–99 közötti
  egész szám szükséges. Üres mezszámnál a `number` mező kimarad. A Player típusa
  `number?: number` lett; a numerikus `id` változatlan.
- A `src/utils/roster.ts` közös validációját a form és a state-owner is használja.
  A kezdeti max(roster ID) + 1 algoritmust a 7.3 session-szintű, monoton
  `nextPlayerId` számlálóra cserélte, hogy törlés után se lehessen ID-t újra kiosztani.
  Azonos név és mezszám is megengedett.
  Hozzáadáskor új tömb és új Player jön létre, a korábbi objektumok és a seed nem mutálódnak.
- Sikeres Add után a form kiürül, a fókusz a Name mezőre kerül, és az új játékos
  azonnal megjelenik a listában. A Player filter, az EventForm create/edit lépése,
  az Events listája, a Saved summary és a ReviewControls ugyanazt az aktuális
  rostert kapja propsként; a statikus seedet csak a `useMatchSession` importálja.
- Create/Edit draft, event Delete confirmation és Review alatt Players nem nyitható.
  A közös overlay state biztosítja, hogy Events/Settings/Players közül csak egy
  legyen nyitva. Players alatt az event shortcutok tiltottak; inputmezőn kívül
  a meglévő Quick Seek továbbra is használható.
- Add módban Close és Escape csak a panelt zárja, a roster megmarad; a félkész Add form
  eldobódik. Bezáráskor a fókusz visszakerül a Players gombra.
  Exit bezárja a panelt, Resume zárva hagyja, a roster ugyanazon React sessionben megmarad.
  Új videó és video error sem reseteli a rostert; a meglévő event/filter/review reset változatlan.
- Page reload után ismét a default roster indul. Nincs roster localStorage,
  IndexedDB, backend vagy Firebase. Az event adatmodell nem változott:
  csak a stabil `playerId` kapcsolatot tárolja, név/mezszám/label másolata nélkül.
  A tiszta `Player[]` state és a props-alapú fogyasztók később persistence-szel bővíthetők.

Ellenőrzés: `npm test` (56 sikeres teszt, ebből 9 új roster-teszt), lint és build sikeres.
A tesztek lefedik a validációt, a trimet, opcionális mezszámot, duplikált adatokat,
ID-képzést, seed-immutabilitást, form-resetet, dinamikus filter/workflow/display integrációt,
unknown-player fallbacket, overlay/shortcut tiltásokat, Exit/Resume, videócsere és videóhiba
alatti megőrzést, valamint az új React session default rosterét. A korábbi 47 regressziós
teszt is sikeres; a fogyasztók tesztjei explicit rostert kapnak.
Valódi böngésző hiányában a Players panel vizuális illeszkedésének és scrolljának ellenőrzése
még hátravan; a komponensvizsgálatok szimulált hookokkal/videóval futottak.

#### 7.2 Edit Player

- Minden játékossor kompakt Edit gombot kapott. Az Edit a Players panelen belül,
  ugyanabban az űrlapban váltja fel az Add módot; nincs külön overlay vagy második roster.
  A lokális `editingPlayerId` csak az aktív játékos numerikus ID-ját tárolja.
  Egyszerre egy játékos szerkeszthető; a sorok Edit gombjai addig tiltottak.
- Indításkor a Name és Shirt number mező a jelenlegi rosterből töltődik fel;
  hiányzó mezszámnál üres input jelenik meg. A Save changes ugyanazt a
  `validatePlayerInput` helpert használja, mint az Add, a formban és a state-ownernél is.
  A név trimelt, kötelező, legfeljebb 80 karakter; a mezszám opcionális, 0–99 közötti
  egész. A mezszám törölhető, azonos név és mezszám továbbra is megengedett.
- A `useMatchSession` funkcionális state-frissítése a `src/utils/roster.ts` `updatePlayer`
  helperével új tömböt és a szerkesztett játékoshoz új objektumot készít.
  A numerikus ID változatlan, a többi játékos objektuma és az immutable demo seed érintetlen.
  A Player és MatchEvent domain modell nem változott; nincs player snapshot vagy event migration.
- A meglévő event objektumok és `playerId` kapcsolataik változatlanok. A közös rosterből
  történő lookup miatt az Events, Saved summary, Review és create/edit workflow
  azonnal az új labelt használja. Az aktív Player filter ugyanazt az ID-t tartja meg;
  csak az option label frissül. Az Unknown player fallback továbbra is működik.
- Sikeres Save után az Edit bezárul és az Add form kiürül. Cancel mentés nélkül resetel.
  Az első Escape csak az Editet szakítja meg: a capture listener elfogyasztja az eseményt,
  ezért a workspace panelbezáró handlere ugyanarra a lenyomásra nem reagál.
  A következő külön Escape bezárja a panelt. A listenert az Edit vége/unmount eltávolítja.
- Az X, másik overlay megnyitása és az app Exit eldobja a nem mentett szerkesztést.
  Resume zárt panellel folytatódik; csak a mentett roster-módosítások maradnak meg.
  Új videó és video error sem reseteli a mentett rostert. Create/Edit event draft,
  event Delete confirmation és Review alatt a Players panel továbbra is tiltott.
- A Delete Player és reference count külön, a 7.3-ban készült el.
  Nincs active/inactive állapot vagy persistence; oldalfrissítés után
  továbbra is a default/demo roster töltődik be.

Ellenőrzés: `npm test` (62 sikeres teszt, ebből 6 új Edit Player teszt), lint és build sikeres.
Az új tesztek lefedik a prefillt, közös Add/Edit formot és validációt, stabil ID-t,
mezszám törlését, duplikált adatokat, immutable update-et, Cancelt, kétszeri Escape-et,
listener cleanupot, a változatlan event objektumokat, aktív filtert és frissülő megjelenítéseket,
valamint a mentett/unsaved Edit viselkedését panelbezárás, Exit/Resume, videócsere és hiba esetén.
A tesztek szimulált hookokkal/videóval futottak; a Players panel valódi böngészős
vizuális és scroll-ellenőrzése elérhető böngésző hiányában továbbra is hátravan.

#### 7.3 Delete Player

- Minden játékossor Edit mellett kompakt, piros Delete gombot kapott. Ez csak
  megerősítést nyit a Players panelen belül; nincs natív confirm vagy új modal.
  A lokális `deletingPlayerId` átmeneti UI-state, nem külön roster vagy player-másolat.
- A `getPlayerEventCount(events, playerId)` helper mindig a teljes, aktuális mentett
  eseménylistából számolja a hivatkozásokat; a count nincs state-ben és nem függ
  az Events panel aktív szűrőitől. Nulla hivatkozásnál ezt külön szöveg jelzi;
  egy vagy több hivatkozásnál a szám és az Unknown player megjelenésre figyelmeztetés látszik.
  A szöveg minden esetben egyértelművé teszi, hogy a mentett eventek megmaradnak.
- Csak a végső Delete player gomb hívja a VideoPlayer `handleDeletePlayer` handlerét.
  A `removePlayer` helper immutable `filter` művelettel eltávolítja a játékost a
  runtime rosterből. A seed, az events tömb, az event objektumok és `playerId`
  értékeik változatlanok; nincs cascade delete, snapshot vagy migration.
- A régi események az Events, Saved és Review nézetben a meglévő `formatPlayerLabel`
  Unknown player fallbackjét használják. Az EventForm összefoglalója is ezt mutatja,
  ha egy szerkesztett event játékosa már hiányzik; Save csak létező játékossal lehetséges.
  A Review seek és a 3 másodperces lead-in változatlanul működik.
- Ha a törölt ID az aktív Player filter, csak `filters.playerId` áll vissza `all`-ra.
  Az Event type filter és másik játékos aktív filtere megmarad. All players alatt
  a fel nem oldható playerId-jú eventek is szerepelnek; a szűrés nem dobja el őket.
- Az új ID-t a `useMatchSession` `nextPlayerId` refje osztja ki. Kezdőértéke a demo roster
  legnagyobb ID-ja + 1; minden érvényes Add eggyel növeli, a React state-updateren kívül.
  Az `appendPlayer` már explicit kiosztott ID-t kap, és tiszta frissítés marad.
  Delete és Edit nem csökkenti/reseteli a számlálót, üres roster, Exit/Resume,
  videócsere és videóhiba után is folytatódik. Új React sessionben újrainicializálódik.
  Így egy új játékos nem örökölheti egy törölt játékos régi eseményeit.
- Edit és Delete confirmation kölcsönösen kizárják egymást; megerősítés alatt az
  Add/Edit form helyét a confirmation foglalja el, a sorok Edit/Delete actionjei tiltottak.
  Megnyitáskor a Cancel kap fókuszt; a figyelmeztetés szöveges, a gombok billentyűzhetők.
- Cancel vagy az első Escape csak a megerősítést dobja el; a panel nyitva marad.
  Edit és Delete ugyanazt a capture-phase Escape handlert használja, amely megakadályozza
  az azonnali panelbezárást. A következő külön Escape zárhatja a panelt.
  X, másik overlay, Exit, videócsere vagy hiba eldobja a nem megerősített törlést.
  Resume zárt panellel folytatódik. A végrehajtott törlés ugyanazon sessionben megmarad,
  új videó és video error sem tölti vissza a demo játékosokat.
- Az összes játékos törölhető. Üres rosternél No players yet. és működő Add form
  látható; az event Player lépésben külön üzenet kéri a Cancel utáni játékosfelvételt.
  Törölt játékos nem szerepel a választási lehetőségek között, játékos nélküli Save tiltott.
- A Player és MatchEvent domain modell változatlan. Nincs persistence, backend,
  active/inactive mező, restore vagy undo; page reload után a demo roster visszatér.
  A backend-kompatibilitás, active/inactive és reload-persistence roadmap-pontok nyitva maradnak.

Ellenőrzés: `npm test` (70 sikeres teszt, ebből 8 új Delete Player teszt), lint és build sikeres.
Az új tesztek lefedik a 0/1/7 hivatkozást és a count újraszámolását, immutable törlést,
confirmation/Cancel/Escape/exkluzivitást, változatlan event objektumokat és ID-kat,
Unknown player megjelenítést, célzott filter-resetet, üres rostert és workflow-t,
Review/click-to-seek/Quick Seek működést, a kritikus delete 3 → add 4 esetet,
valamint az ID-k és törlések session-élettartamát. A tesztharness a numerikus refek
kezdeti értékét is megőrzi, így a tényleges allocator működését vizsgálja.
A komponens- és videóellenőrzések szimuláltak; elérhető böngésző hiányában valódi
vizuális és billentyűfókusz-ellenőrzés nem történt.

Megvalósult kapcsolat:

```text
Roster / Players
      ↓
stable playerId
      ↓
Saved events
      ↓
Filters / Review / Display
```

### 8. Keyboard shortcuts továbbfejlesztése

**Állapot: részben elkészült.** Az event shortcutok már módosíthatók és
localStorage-ban megmaradnak. A következő cél a videóvezérlési shortcutok
beemelése ugyanebbe a rendszerbe.

Az alábbi blokk az elkészült event shortcutok működését dokumentálja;
a 8.1–8.4 pontok a tervezett bővítéseket tartalmazzák.

**Meglévő event shortcutok**

**Állapot: elkészült, szimulált működési ellenőrzéssel.** Mind a 15 fő esemény
billentyűje testreszabható; a kiosztás localStorage-ban megmarad.
A Settings megjelenésének és a tényleges böngészős page reloadnak az ellenőrzése még hátravan.

- [x] Az alapértelmezett kiosztás követi a jelenlegi action rail sorrendjét:
  - Felül: `Q` → Pass, `W` → Shot, `E` → Cross, `R` → Dribble, `T` → Ball Control, `Z` → Ball Loss.
  - Balra, alulról felfelé: `A` → Goal, `S` → Chance, `D` → Goalkeeper, `F` → Custom.
  - Jobbra: `Y` → Tackle, `X` → Interception, `C` → Clearance, `V` → Ball Recovery, `B` → Aerial Duel.
- [x] Minden event action gombon külön, kompakt shortcut badge jelenik meg.
- [x] A működés és a badge ugyanabból a központi konfigurációból származik
      (`src/config/eventShortcuts.ts`), az aktuális mappinget az App React state-ben tartja.
- [x] A kattintás és a shortcut ugyanazt az eseményindító handlert használja,
      azonos timestamp-rögzítéssel és specifikációs folyamattal.
- [x] A shortcut csak betöltött videónál, analysis mode-ban és engedélyezett
      action gombok mellett működik; draft, edit és delete confirmation alatt tiltott.
- [x] A billentyűismétlés, a formmezőben vagy contenteditable elemben gépelés,
      valamint a Ctrl / Alt / Meta kombináció nem indít eseményt.
- [x] A kis- és nagybetűk egységes kezelése mellett az `é` és a `.` is használható
      konfigurált billentyűként; a meglévő Quick Seek változatlanul működik.
- [x] A testreszabás a meglévő architektúrát használja: az App központi state-jéből
      ugyanaz a mapping jut a Settingshez, a handlerhez, a badge-ekhez és az `aria-keyshortcuts` értékekhez.
- [x] Felhasználó által módosítható shortcutok és shortcut-settings felület.
      Az Events / Exit melletti Settings gomb kompakt, saját görgetésű overlayt nyit,
      a cockpit méretezésének változtatása nélkül. Egyszerre csak egy overlay lehet nyitva.
- [x] Egy shortcutra kattintva a következő érvényes billentyű válik az új értékké.
      A közös NFC + lowercase normalizálás case-insensitive kezelést ad;
      a UI nagybetűvel jeleníti meg a billentyűket. Az Escape először a key capture-t,
      azon kívül a panelt zárja be.
- [x] Duplicate- és reserved-key ellenőrzés inline hibával: két event nem használhat
      azonos billentyűt, a `2`, `3`, `4` és fizikai Shift-változataik Quick Seekhez rezerváltak.
      Enter, Tab, Backspace, modifier-only billentyű és Ctrl / Alt / Meta kombináció nem rendelhető eventhez.
- [x] Settings alatt az event shortcutok tiltottak; key capture alatt a Quick Seek sem fut.
      Draft, Edit és Delete confirmation alatt a Settings nem nyitható meg.
- [x] Reset to defaults: az eredeti, immutable `DEFAULT_EVENT_SHORTCUTS` alapján
      új runtime mapping áll elő, a UI, a keyboard handler és a tárolt érték azonnali frissítésével.
- [x] A felhasználói shortcut-beállítások megőrzése oldalfrissítés után (persistence).
      Megvalósítva és storage round-trip / szimulált App-újracsatolás teszttel ellenőrizve;
      a tényleges böngészős reload ellenőrzése külön, alább maradt nyitva.
      Tárolás: `matchmark:event-shortcuts` localStorage-kulcs, teljes event type → normalizált billentyű JSON objektum.
- [x] A betöltés az egész konfigurációt validálja: pontosan a 15 ismert fő event,
      string értékek, engedélyezett és egyedi billentyűk szükségesek.
      Hibás JSON, hiányzó/ismeretlen event, duplicate, reserved vagy rossz típus esetén
      default mapping töltődik be, majd felülírja a hibás értéket. A storage-hozzáférés hibája nem állítja le az appot.
- [x] A korábbi 10/11-eventes vagy egyéb hiányos kiosztás a jelenlegi 15-eventes
      defaultokra áll vissza; komplex shortcut-migráció nem készült.
- [x] Exit bezárja a Settings panelt; Resume zárt panellel, változatlan konfigurációval folytatódik.
- [x] Valódi böngészőben ellenőrizni a Settings overlay illeszkedését, saját scrollját,
      valamint egyedi Shot/Pass kiosztás után a page reloadot, a badge-eket és a shortcutok működését.

Ellenőrzés: `node --test tests/eventShortcuts.test.mjs` (8 teszt), lint és build sikeres.
Külön szimulált komponensellenőrzés lefedi a key capture-t, az ütközéseket,
a badge/aria/handler szinkront, az App újraindítását megmaradó storage mellett,
a resetet, a jelenlegi 15 event click/keyboard workflow-ját, a hat Quick Seek shortcutot,
Back/Save/Cancel/Escape, Edit/Delete, Events click-to-seek és Exit/Resume regressziókat.
Ezek nem helyettesítik a valódi böngészős vizuális és page reload ellenőrzést.

#### 8.1 Video control shortcutok megjelenítése

- [ ] A Shortcut Settings az event shortcutok mellett jelenítse meg a Quick Seek
      vezérléseket is.
- [ ] A Settings legyen legalább két logikai csoportra bontva:
      `EVENT SHORTCUTS` és `VIDEO CONTROLS`.
- [ ] A felhasználó egyértelműen lássa, hogy a Quick Seek funkciók léteznek.
- [ ] A beállítási felület bevezetésekor a jelenlegi defaultok maradjanak:

| Időlépés | Előre        | Hátra              |
| -------- | ------------ | ------------------ |
| 1.2 s    | `2` → +1.2 s | `Shift+2` → -1.2 s |
| 1.5 s    | `3` → +1.5 s | `Shift+3` → -1.5 s |
| 2.0 s    | `4` → +2.0 s | `Shift+4` → -2.0 s |

#### 8.2 Video control shortcutok testreszabása

- [ ] A forward és backward seek shortcutok is legyenek módosíthatók.
- [ ] Az összes shortcut közös collision detectiont használjon.
- [ ] Egy billentyű vagy kombináció egyszerre csak egy actionhöz tartozhasson.
- [ ] Az event shortcut és video control shortcut se ütközhessen egymással.
- [ ] A jelenlegi key capture és normalizálási logika legyen újrahasznosítva.
- [ ] A shortcutok továbbra is localStorage-ban maradjanak meg oldalfrissítés után.
- [ ] Legyen `Reset all shortcuts to defaults` az összes actionre.
- [ ] Később opcionálisan lehessen külön csak az Event vagy csak a Video Controls
      csoportot resetelni.

A jelenlegi fix Quick Seek reserved-key ellenőrzést a közös ütközésvizsgálatnak
kell felváltania; az alapértelmezett kiosztás ettől még változatlan marad.

#### 8.3 Egységes shortcut action modell

- [ ] A shortcut rendszer ne kizárólag EventType → key mappingre épüljön.
- [ ] Legyen stabil, általános action-azonosítás, például:

```text
event.pass
event.shot
event.tackle

seek.forward.small
seek.forward.medium
seek.forward.large

seek.backward.small
seek.backward.medium
seek.backward.large
```

- [ ] A Settings, keyboard handler, collision detection és persistence ugyanazokat
      az action ID-kat használja.
- [ ] Új shortcut action később újabb párhuzamos rendszer létrehozása nélkül
      hozzáadható legyen.

#### 8.4 Későbbi video control testreszabás

- [ ] A seek időlépések (1.2 / 1.5 / 2.0 s) testreszabhatósága külön későbbi
      fejlesztés legyen.
- [ ] Első körben csak a billentyűk legyenek módosíthatók.
- [ ] Backend/account alapú shortcut sync és eszközök közötti megőrzés külön
      későbbi fejlesztés maradjon.

### 9. Dark premium design és Broadcast Review

**Állapot: elkészült / implementált.** A jelenlegi MatchMark design a v1 release része.

- [x] Dark premium navy/charcoal alap, zöld/teal accent és visszafogott stadionhangulat.
- [x] Landing page redesign: glass videóválasztó card, egyetlen hangsúlyos fő üzenet,
      Select video CTA, formátumajánlás és a helyi videókezelést leíró privacy szöveg.
- [x] Közös dark glass Players / Events / Settings panelek, kompakt close gombokkal.
- [x] A Broadcast Review vizuálisan elkülönülő, hűvösebb navy/cyan hátteret és
      kontrasztosabb alsó vezérlősávot kapott, változatlan videóterülettel és 56 px-es raillel.
- [x] Review label, timestamp badge, Previous/Next és Exit Review vizuális finomítása.
- [x] A Review stílus a meglévő `.tagging-workspace-review` classból származik;
      nincs új módstate, layout- vagy logikai változás. A zöld focus-visible megmaradt.
- [x] 200 ms-os háttér-/szegélyszín-átmenetek; reduced motion esetén kikapcsolva.

### 10. How to use onboarding / help

**Állapot: elkészült / implementált, frissítve 2026. november 15-én.**
A help hét fő blokkban mutatja be az aktuális működést, hat lokális screenshottal.
A korábbi v1 helpet és annak négy screenshotját a felhasználó a release előtt
manuálisan is ellenőrizte; ez a történeti ellenőrzés nem vonatkozik automatikusan
a most kibővített panelre.

- [x] Diszkrét secondary How to use gomb a kezdőképernyő jobb felső részén;
      a fő cardban a Select video és Import session marad együtt, egységes méretezéssel.
- [x] Külön `HowToUse` launcher és `HowToUsePanel` natív modal, izolált
      `isHowToUseOpen` állapottal; az analysis overlayek state-je nem változott.
- [x] Close és Escape bezárás, fókusz visszaadása a launchernek, háttérinterakciók
      blokkolása; keyboard-accessible tartalom és jól látható focus-visible.
- [x] Középre rendezett, legfeljebb 960 px széles dark glass panel, saját belső scrollal;
      mobilon a szöveg és screenshot egymás alá kerül, az analysis responsive szabályai változatlanok.
- [x] Hét fő blokk, ebben a sorrendben: Load a video; Tag match events;
      Assign players and details; Review your events; Add or edit players;
      Save and restore a session; Keyboard shortcuts and Quick Seek.
- [x] A Players blokk bemutatja a roster játékosainak hozzáadását, szerkesztését,
      törlését és későbbi eventekhez rendelését.
- [x] Külön Session blokk dokumentálja a Session → Export session helyi JSON-backupot,
      a Session → Import session adat-visszaállítást és a Reattach video lépést.
      A videó nincs a JSON-ban; csak elemzési adatok és videómetadata kerül bele.
      A rövid workflow: Analyze → Export session → Close the browser → Import session later
      → Reattach the original video → Continue analysis.
- [x] Hat valódi, lokális screenshot a `src/assets/how-to-use/` mappában:
      `load-video.png`, `tag-events.png`, `assign-details.png`, `review-events.png`,
      `players.png`, `session.png`. A manifest mind a hatot használja; nincs aktív
      placeholder vagy remote image request. A két új kép a Players és Session
      panelt mutatja, a meglévő képekkel azonos layouttal és képsarkítással.
      A `review-events.png` az Events filtereket és a Review indítását mutatja,
      nem az aktív Review módot; az alt szöveg ezt írja le.
- [x] Reszponzív, eredeti képarányú, lazy loadinggal betöltődő képek;
      a fájlnevek és cseréjük az assetmappa README-jében dokumentálva.
- [x] Keyboard shortcuts and Quick Seek blokk keycap badge-ekkel:
      2 / 3 / 4 → +1.2 / +1.5 / +2.0 s; Shift+2 / Shift+3 / Shift+4 ugyanez visszafelé.
      Az event shortcutokhoz a gombokon látható badge-ekre és a Shortcuts panelre utal,
      nem duplikálja a mappinget. A help szövegében nincs régi Settings-hivatkozás.
- [x] Ctrl+Enter (Windows/Linux) és Cmd+Enter (macOS): Save current event;
      a leírás jelzi, hogy csak a menthető végső lépésben használható.
- [x] A Session blokk ismerteti a helyi automatikus recoveryt, a hordozható JSON
      backupot és a recovery utáni manuális videó-újracsatolást. A korábbi
      „does not save sessions automatically yet” figyelmeztetést a Phase 4 leváltotta.
      A külön Important blokk továbbra sincs jelen.
- [x] A tartalmi bővítés nem változtatta meg a help Close/Escape/fókuszkezelését,
      a session-, Players-, shortcut-, reattach- vagy Review-logikát.

Történeti help-ellenőrzés: **164/164 automatizált teszt sikeres**, lint, build és külön
strict TypeScript-ellenőrzés sikeres. A help tesztjei lefedik a hét blokk sorrendjét,
a Players-leírást, mind a hat képet és fallbackjüket, a Sessionben szereplő egyetlen
autosave warningot, az Important és régi Settings-hivatkozás hiányát, a shortcutokat,
valamint a megnyitás/Close/Escape/focus-return működését. A komponens- és videótesztek
szimuláltak; a böngészős manuális ellenőrzést nem helyettesítik. A korábbi 98-as
tesztszám a történeti v1 release-hez tartozik.

#### 10.1 Hungarian / English UI – implementálva

**Állapot: implementálva a develop munkapéldányában; manuális ellenőrzés és kiadás még hátravan.**

- [x] `EN | HU` nyelvváltó kizárólag a landing headerben; analysis és Review közben
      nincs kapcsoló, a felület a korábban kiválasztott nyelvet használja;
      English az alapértelmezett, browser-language detection nélkül, Hungarian UI-fordítással.
- [x] A kiválasztott nyelv a `matchmark-language` localStorage-kulcsban marad meg,
      a sessionadatoktól külön. Hibás/hiányzó vagy nem olvasható értéknél English fallback;
      írási hibánál a runtime nyelvváltás működik, felesleges toast és renderenkénti írás nélkül.
- [x] Saját, típusos translation layer a `src/i18n` alatt: 246 EN/HU kulcs,
      English key contract, Hungarian `Record` ellenőrzés, egyszerű `{name}` interpoláció.
      Nincs új dependency vagy külső translation API. A provider frissíti a HTML `lang` attribútumot.
- [x] Fordítási scope: landing; Events / Players / Shortcuts / Session; EventForm;
      event type, subtype és outcome labelek; validation; Review; import/export;
      reattachment; confirmations/errors/status messages; accessibility labels;
      How to Use; screenshot alt és preview címek. A hat meglévő PNG továbbra is angol,
      nincs duplikált vagy újragenerált image asset.
- [x] Csak a megjelenített label változik: például EN `Ball Recovery`, HU
      `Labdaszerzés`. A domainértékek (`ball-recovery`, `completed`, `key-pass`)
      maradjanak változatlanok a runtime state-ben, eventmodellben, session JSON-ban
      és import/exportban. A nyelvváltás nem módosítja az adatmodellt vagy a sémát;
      a canonical snapshot nem változik és session autosave-et sem indít.
- [x] Event/field/option `labelKey` metadata; mind a 15 fő esemény és minden
      subtype/outcome/body-part label fordított. Event Save = Mentés, goalkeeper Save = Védés.
      Játékosnevek és felhasználói leírások változatlanok.
- [x] Lokalizált validation, importhibák kód alapján, reattachment eredmények,
      autosave/recovery státuszok és accessibility szövegek. A nyitott panelek,
      draftok, Review és videópozíció nyelvváltáskor megmaradnak.
- [x] Automatizált ellenőrzés: baseline 193/193 → **202/202** sikeres teszt;
      lint, build és külön strict TypeScript check sikeres. A kilenc új teszt lefedi
      a preferenciát/hibákat, HTML langot, fordítási szerződést, reprezentatív UI-t,
      kétnyelvű JSON roundtripet és autosave nélküli nyelvváltást.
- [ ] Manuális EN/HU browser QA: landing/refresh, aktív tagging, Players validation,
      Review/filterek, Session/export/import, recovery/reattach, help/preview,
      keskeny viewport és keyboard/fókusz. Böngésző nem volt elérhető az automatizált ellenőrzéshez.
- Korlát: **The How to Use screenshots remain English-only.** Magyar screenshotok
  nem készültek; a korábbi `session.png` manuális újrafelvétele továbbra is külön feladat.

### 11. Tartós adatmentés – local-first alap, opcionális backend

**Állapot: Phase 1–4 implementálva; Phase 4 manuális browser QA még hátravan.**
A Session panel Export session gombja a mentett eventeket és az aktuális rostert
verziózott JSON-fájlként tölti le, üres eseménylistával is. Az Import session
runtime validáció és explicit megerősítés után teljes sessioncserét végez;
refresh után az IndexedDB recovery explicit visszaállítást kínál. Exit/Resume a
draftot és playback positiont csak az aktuális oldal memóriájában őrzi meg.
A localStorage az event shortcutokat és a külön UI-nyelvpreferenciát tárolja;
sessionadatok továbbra is IndexedDB-be vagy kézi JSON backupba kerülnek.

Az elemzői menü sorrendje: Events → Players → Shortcuts → Session. A korábbi közös
Settings helyett a `ShortcutsPanel` kezeli a billentyűk szerkesztését és resetjét,
a `SessionPanel` pedig az Autosave státuszt és Export session / Import session műveleteket. A két panel
kölcsönösen kizárja egymást; az Escape prioritása és a nyitógombra visszatérő fókusz megmaradt.

#### 11.1 Helyi session- és rostermentés – első prioritás

- [x] Phase 1 – session schema + JSON export: `src/types/session.ts`,
      `src/utils/session.ts`; schemaVersion 1, createdAt/exportedAt, opcionális match
      metadata, videónév/méret/időtartam, roster, saved events, nextPlayerId, nextEventId.
      A videó, draftok, UI-state és shortcutbeállítások nem kerülnek exportba.
- [x] Phase 2 – JSON import + runtime validation + sessionadatok visszaállítása.
      A Session panelből és videó nélküli kezdőnézetből is elérhető. Hibánál és Cancelnél
      a jelenlegi munka érintetlen marad; megerősítés után a régi videót lecsatoljuk.
- [x] Phase 3 – video re-attachment, metadata mismatch warning és importált session folytatása.
- [x] Phase 4 – IndexedDB autosave + recovery implementálva, automatizált
      code-level ellenőrzéssel; manuális browser QA külön hátralévő feladat.
- [x] A helyi videó újracsatolása fájlválasztással; név, méret és időtartam alapján
      eltérésjelzés. A videót és a futásidejű blob URL-t nem mentjük a sessionfájlba.
- [x] Importvalidáció és `schemaVersion`; hibás vagy nem támogatott fájl ne írja felül
      csendben az aktuális munkát. A roster cseréjének szabálya legyen egyértelmű.
- [x] Stabil player/event kapcsolatok és a `nextPlayerId` megőrzése; import után se
      lehessen korábban használt játékos-ID-t tévesen új játékoshoz kiosztani.
- [x] Az importált adatokat futásidőben is validáljuk: egyedi, érvényes azonosítók,
      véges és nem negatív timestamp, típushelyes eventmezők és playerkapcsolatok.
      Az event-ID-k kiosztása se ütközhessen a visszatöltött eseményekkel.
- [x] Az import első körben teljes sessioncsere legyen, ne összeolvasztás;
      az aktuális munka lecserélése előtt legyen egyértelmű megerősítés.
- [x] A videó újracsatolása ne fusson át az új videó szokásos session-reset ágán.

A videó neve, mérete és időtartama csak eltérésjelzésre alkalmas, nem bizonyítja
a fájl azonosságát. Sikertelen import vagy recovery hagyja meg az aktuális munkát.

**Fontos:** az event továbbra is explicit Save / Ctrl+Enter / Cmd+Enter művelettel
kerül a mentett események közé. A session háttérmentése nem véglegesíthet félkész draftot.
Az IndexedDB autosave kényelmes, ugyanazon böngészőben/profilban/origin alatt használható recovery;
a JSON export továbbra is hordozható, kézi biztonsági másolat. Eltérő célt szolgálnak,
egyik sem váltja ki a másikat; az IndexedDB nem garantált archív tárhely.
A CSV külön elemzési kimenet, nem a sessionformátum helyettesítője.

A jelenlegi stabil ID-kra és típusos eventmodellre építünk. A jelenlegi adatszerződést
rögzíteni kell, de nem szükséges minden jövőbeli eventet véglegesíteni a mentés előtt.

Phase 2: az event creation monoton `nextEventId` allocatort használ, import után
az importált értékről folytatva. A törlés nem csökkenti az allocatort; az Edit nem
fogyaszt ID-t. Az export a runtime allocator értékét őrzi meg.
A createdAt az elfogadott videóválasztás ideje; exportedAt az export ideje (UTC ISO).
Import után a createdAt és match/video metadata megmarad. A filterek All értékre,
Review, overlay, draft, pending delete, Saved summary és Resume state alapállapotra kerülnek.
Az importált session videó nélkül újra exportálható; a normál Select video helyett
Reattach video érhető el, hogy a videóválasztás ne törölhesse az importált eventeket.

Validator: `src/utils/sessionImport.ts`; csak schemaVersion 1 támogatott.
Az ismeretlen root/nested mezőket elhagyjuk, csak ismert mezőkből építünk új objektumot.
Ismeretlen eventtípus/opció, hiányzó kötelező playerId és érvénytelen player-ID hibát jelent.
A hard delete-tel eltávolított játékosra mutató, érvényes numerikus történeti playerId
elfogadott akkor is, ha nincs a rosterben. Az import nem talál ki hiányzó játékost
és nem remapeli az ID-kat; az `Unknown player` fallback megmarad.

**Phase 2 – megvalósított importfolyamat és validáció:**

- A `readSessionFile` / `parseSession` / `validateSession` külön kezeli az olvasási
  hibát, üres fájlt, hibás JSON-t, érvénytelen sessiont és nem támogatott verziót.
  Strukturált eredmény: `{ valid: true, session }` vagy
  `{ valid: false, error: { code, message } }`; a felület érthető hibát mutat.
- A kötelező root mezők és az értelmezhető createdAt/exportedAt dátumok ellenőrzöttek.
  A match metadata lehet üres; a videó fileName string, fileSize/duration pedig
  null vagy véges, nem negatív szám. Maga a videó és a blob URL nem áll helyre.
- A player-ID-k egyedi, pozitív, biztonságosan ábrázolható egészek; a név és az
  opcionális mezszám a meglévő roster szabályait követi. Hibás értéket nem normalizálunk.
- Mind a 15 eventtípus és a releváns subtype/outcome/bodyPart/description mezők
  a meglévő eventdefiníciók alapján validáltak. Az event-ID-k egyediek, pozitív
  egészek; a timestamp véges, nem negatív szám. Kötelező player nem hiányozhat;
  Custom esetén a player opcionális, de minden megadott playerId érvényes ID kell legyen;
  a rosterbeli jelenlét nem importkövetelmény, a történeti hivatkozás megmarad.
- A nextPlayerId és nextEventId érvényes egész, a hozzá tartozó összes importált
  ID-nál nagyobb. A nextPlayerId az eventek történeti playerId értékeit is figyelembe
  veszi, nem csak a jelenlegi rostert. Az import megtartja az eredeti azonosítókat és kapcsolatokat.
- Érvényes fájl is csak a `Replace current session?` kérdés explicit jóváhagyása
  után alkalmazódik. Előtte kizárólag külön jelölt session készül; hiba vagy Cancel
  nem módosítja az aktuális rostert, eventeket, videót, filtereket és Review-állapotot.
- Jóváhagyáskor teljes csere történik, merge nélkül. A régi videó megáll és
  lecsatolódik; a session createdAt, match/video metadata, roster, eventek és
  allocatorok ténylegesen visszakerülnek a runtime state-be. A felület jelzi:
  `Session imported. Reattach the original video to continue the analysis.`
  A tényleges újracsatolást az alábbi Phase 3 folyamat végzi.
- A Review, timestamp capture, EventForm, explicit Save és shortcutok működése
  változatlan; a taggingben kizárólag az event-ID kiosztása változott.
  IndexedDB, autosave/recovery, backend, account/sync és új dependency nem került be.

Phase 2 ellenőrzés: **113/113 automatizált teszt sikeres**, lint és build sikeres.
A tesztek lefedik az összes eventtípust és konfigurált opciót, az export/import
roundtripet, a hibás adatok elutasítását, a hibás import és Cancel melletti
állapotmegőrzést, valamint a monoton ID-kiosztást (1, 4, 8 → következő ID: 9;
törlés után sincs újrafelhasználás). A komponens-/videóellenőrzések szimuláltak;
a böngészős vizuális ellenőrzést nem helyettesítik.

**Phase 3 – megvalósított video re-attachment:**

- Az importált session kezdőkártyáján Reattach video a fő CTA. Natív file inputot
  használ, ugyanazzal az MP4/WebM ellenőrzéssel, mint a normál Select video
  (`src/utils/video.ts`). Nincs feltöltés, fájlútvonal-mentés, hash vagy file handle.
- A `VideoReattachment` külön candidate videón olvassa a metaadatokat, kizárólag
  File → Object URL → video útvonalon. A teljes videót nem olvassa memóriába.
  Hibás fájl, metadatahiba, Cancel vagy Choose another nem módosítja a sessiont.
- Pure comparison helper: `src/utils/videoReattachment.ts`. A filename pontos string-
  egyezéssel, a fileSize pontos számértékkel hasonlítódik; null metadata esetén
  unknown az eredmény. A duration toleranciája **0,5 másodperc**, a határértékkel együtt.
  Strukturált eredmény: fileName/fileSize/duration/eventTimestamps mezőnként
  match/mismatch/unknown, valamint maxEventTimestamp és hasWarning.
- A kiválasztott duration + 0,5 s legalább a legnagyobb event timestamp legyen;
  ellenkező esetben külön figyelmeztetés jelenik meg. Az eventek nem törlődnek,
  timestampjük nem módosul. Metadataegyezés nem bizonyítja a fájl azonosságát.
- Egyezésnél Continue analysis, eltérésnél amber warning, Choose another video és
  explicit Use this video anyway döntés következik. Ismeretlen metadata esetén
  a felület jelzi az összehasonlítás korlátját; nincs automatikus elutasítás.
- Az elfogadás külön `handleAttachVideo` ágat használ, a normál session-reset nélkül.
  Events, players, ID-k, allocatorok, createdAt és match metadata változatlan marad.
  A meglévő workspace 0:00-nál, paused állapotban nyílik meg; nincs playback-position
  persistence. A várakozó állapot eltűnik, Events/Review/Edit/Delete és tagging újra használható.
- Export újracsatolás előtt az importált, utána a ténylegesen csatolt videó metaadatait
  használja. A candidate URL-ek cserénél/hibánál/unmountkor felszabadulnak;
  az aktív URL-t a workspace külön `useVideoSource` példánya birtokolja és takarítja.
  A probe URL nem kerül át az aktív példányhoz. Újracsatolt videó lejátszási
  hibája megőrzi a sessiont és újracsatolást enged.
- A Phase 3 idején a How to use az export → import → eredeti videó újracsatolás
  folyamatot és az akkori automatikus mentés hiányát jelezte; a Phase 4 ezt frissítette.

A Phase 3 idején az IndexedDB autosave/recovery még tervezett volt (azóta Phase 4-ben
implementálva); saved analyses lista, backend/account/sync továbbra is tervezett.
A Phase 3 nem adott új dependency-t, és nem változtatta meg a Review vagy player CRUD logikát.

Phase 3 ellenőrzés: **121/121 automatizált teszt sikeres**, lint és build sikeres.
Az új tesztek lefedik a metadataegyezést/eltérést és null értékeket, a 0,5 s-os
határértékeket, event timestamp sanity checket, Cancel/hibák melletti adatmegőrzést,
candidate és aktív URL-ek felszabadítását, illetve az export → import → reattach →
tagging/Review/player CRUD integrációt. A média-/komponensellenőrzések szimuláltak;
a valódi böngészős, helyi videófájlos ellenőrzés még hátravan.

**Phase 4 – IndexedDB autosave + recovery (implementálva, 2026. december 1.):**

A cél, hogy ne kelljen minden változtatás után JSON-t exportálni: a committed
eventek és roster-változtatások ugyanabban a böngészőben automatikusan megmaradjanak,
és refresh vagy böngészőbezárás után felajánlható legyen a session visszaállítása.

- [x] Autosave kizárólag committed session data alapján: saved events, players/roster,
      `nextPlayerId`, `nextEventId`, match/session metadata, video metadata és a
      visszaállításhoz szükséges stabil adatok. A meglévő verziózott session-
      adatszerződésre épüljön, indokolatlan JSON-schema-módosítás nélkül.
- [x] Kizárt adatok: félkész EventForm draft, pending event, filter state, Review index,
      overlay state, modal state, playback position, Blob/Object URL és a videófájl.
      A videó a felhasználó gépén marad; nem kerül adatbázisba vagy feltöltésre.
- [x] Az event csak explicit Save / Ctrl+Enter / Cmd+Enter után váljon mentett
      eseménnyé. Az autosave nem véglegesíthet draftot vagy félkész szerkesztést.
- [x] Induláskor recovery check; találat esetén egyértelmű `Recover session` /
      `Start fresh` választás. Ne legyen automatikus, csendes session restore.
      A választás előtt a friss kezdeti state ne írja felül a recovery adatot;
      Start fresh esetén a korábbi recovery tudatosan eldobható.
- [x] Recovery után events + roster + session data visszaállítása, majd manuális
      `Reattach video` az eredeti helyi fájlra; ezután `Continue analysis`.
      A meglévő metadata comparison és mismatch warning használható; videó és
      playback position nem áll vissza automatikusan.
- [x] Visszaállítás előtt ugyanaz a runtime session validator (`validateSession`,
      `src/utils/sessionImport.ts`) ellenőrizze az adatot, mint JSON importnál.
      Hibás vagy inkompatibilis recovery ne módosítsa az aktuális runtime state-et.
- [x] IndexedDB hiba esetén az alkalmazás maradjon teljesen használható;
      az `Export session` továbbra is kézi biztonsági mentési lehetőség.
- [x] A Session panel státuszai: `Checking...`, `Ready for local recovery`, `Saving...`,
      `Saved locally`, `Autosave unavailable`. Nem elérhető autosave esetén:
      `Use Export session to create a manual backup.` Ezek fordítása még az i18n scope része.
- [x] Első verzió: egyetlen aktuális recovery session. Multi-session library,
      Saved Analyses lista és session history külön jövőbeli saved-analysis
      management funkció; cloud sync, account és backend sem része a Phase 4-nek.

- [x] Verziózott envelope: `storageVersion: 1`, ISO `savedAt`, canonical `MatchMarkSession`;
      a domain `schemaVersion` változatlanul 1. Natív adapter: `src/utils/indexedDbRecovery.ts`;
      database `MatchMark` v1 → object store `recovery` → key `current-session`.
- [x] Bootstrap kapu: az üres landing nem mentődik; valid/invalid recovery döntésig
      nincs autosave. Hibás rekordot csak explicit discard töröl; Start fresh inline
      megerősítést kér, Escape nem töröl. Clear befejezéséig a kapu zárva marad.
- [x] Közös Promise queue a load/save/clear műveletekre; revision/lifecycle guardok.
      A recovery `savedAt` az autosave státusz ideje; `exportedAt` a snapshothoz
      készül a meglévő séma miatt, kézi exportnál az export ideje kerül bele.
- [x] How to Use Session blokk frissítve: helyi recovery, hordozható JSON backup,
      manuális video reattachment. A videófájl és minden transient UI-state kizárt.
- Korlátok: same-browser/profile/origin, storage eviction lehetséges; több tabnál
  last writer wins, nincs cross-tab sync. Async write commit előtt bezárt oldalnál
  a legutolsó változás még elveszhet; az IndexedDB nem archívum.
- Ellenőrzés: baseline **170/170**, Phase 4 után **193/193** automatizált teszt;
  lint, build és külön strict TypeScript check sikeres. In-memory storage orchestration,
  kontrollált adapter eventek és komponensintegráció; nem valódi browser IndexedDB/E2E.
- [ ] Manuális browser QA: refresh/reopen → Recover/Start fresh/Keep recovery,
      invalid discard, reattach/mismatch/Choose another, JSON backup storage hiba mellett,
      keyboard Tab/Escape, fókusz és keskeny viewport. Böngésző nem volt elérhető.
- [ ] `session.png needs to be recaptured manually`: a Session panel Autosave
      blokkja, `Saved locally at …` státusszal az Export/Import gombok felett.
      Az image asset ebben a fázisban nem változott.

#### 11.2 Backend / account / sync – későbbi, opcionális irány

- [ ] Backend alapú match/event/roster tárolás, ha tényleges használati igény indokolja.
- [ ] Authentication és eszközök közötti session/settings sync, külön fejlesztésként.

A backend és a login nem előfeltétele a helyi sessionmentésnek vagy a publikus betának.

## Kutatásból levont fejlesztési irányok – 2026. november 9.

**Állapot: dokumentált javaslatok; nem implementált funkciók.**

### Termékirány és megtartandó alapok

A MatchMark maradjon ingyenes, egyszerű, local-first tagging/review eszköz.
A cél a gyors eseményrögzítés és néhány hasznos jelenet könnyű visszanézése,
minimális egérmozgással, videófeltöltés és drága infrastruktúra nélkül.
A következő ajánlások backend és fizetős külső szolgáltatás nélkül megvalósíthatók.

A kész alapokat bővítjük: explicit event Save, utolsó event Edit/Delete,
Event type + Player szűrés és találatszám, szűrt Review Previous/Next,
3 másodperces lead-in, valamint védett és menthető event-shortcutok.
Ezek nem újra megépítendő feladatok. A fix cockpit és az 56 px-es bottom rail
ne váljon zsúfolttá; az új részletek meglévő panelekbe vagy opcionális műveletekbe kerüljenek.

### Következő fejlesztések javasolt sorrendje

Az alábbi sorrend a kutatás utáni ajánlás, a november 29-i publikus beta prioritásaival
aktualizálva; a korábbi, backendközpontú sorrendet váltja fel.
P0: a munka megőrzése; P1: következő hasznos bővítések; P2: közepes, későbbi lépés.

| #   | Fejlesztési irány                                 | Lényeg                                                            | Prioritás |
| --- | ------------------------------------------------- | ----------------------------------------------------------------- | --------- |
| 1   | Session JSON save/load + videó újracsatolás – elkészült | Meglévő alap; roundtrip/allocator javítás kész, 11.1 pont     | Kész      |
| 2   | IndexedDB autosave + recovery – implementálva       | Code-level kész; manuális browser QA hátravan, 11.1               | QA / P0   |
| 2a  | EN/HU bilingual UI – implementálva               | Code-level kész; manuális browser QA és kiadás hátravan, 10.1    | QA / P0   |
| 3   | Roster active/inactive bővítés                    | A rostermentés már P0; itt a használt játékosok archiválása a cél | P1        |
| 4   | Event/player/outcome summary + CSV                | Egyszerű, kattintható összesítések és export                      | P1        |
| 5   | Egységes event + video-control shortcutok         | A 8.1–8.3 szerinti közös action/collision modell                  | P1        |
| 6   | Review shortcutok + lead-in settings              | A kész Previous/Next billentyűzetről is; a 3 s alap marad         | P1        |
| 7   | Outcome/subtype és No player filter               | A meglévő kombinált szűrés célzott bővítése                       | P1        |
| 8   | Egy lépéses undo                                  | Utolsó létrehozás/törlés visszavonása a kész Edit/Delete mellé    | P1        |
| 9   | Favorite + opcionális note                        | Fontos jelenetek kijelölése, rövid edzői megjegyzés               | P1        |
| 10  | Virtuális clip range + selected/favorite playlist | Kezdő/végidő és rendezett válogatás a helyi videóból              | P2        |

### Nagykeró public beta – launch readiness

Tervezett útvonal: `nagykero.wordpress.hu` → MatchMark bemutató oldal / cikk →
Vercel production alkalmazás. Local-first, ingyenes public beta; nem enterprise
production ígéret. A videó helyben marad, videófeltöltés és backend nem szükséges.

- [x] IndexedDB autosave/recovery implementáció (Phase 4, 11.1); browser QA külön checklistpont.
- [x] EN/HU bilingual UI implementáció (10.1); manuális browser QA és kiadás még hátravan.
- [ ] Teljes manuális browser smoke test: tagging/explicit Save, roster, Review,
      JSON roundtrip, recovery/Start fresh, reattach, nyelvváltás, hibák és fókusz.
- [ ] Production Vercel verification az induló verzióval, az automatikus main
      deployment és a fenti alapfolyamatok ellenőrzésével.
- [ ] Nagykeró MatchMark landing page.
- [ ] Bemutató / how-to cikk.

A launch nem igényli az eventmodell vagy a Review újratervezését, indokolatlan
session JSON schema-váltást, video uploadot, backendarchitektúrát vagy authenticationt.

### Lényeges megvalósítási döntések

- **Roster:** eventben használt játékos archiválása/inaktívvá tétele megőrizheti a nevet,
  miközben az új eventek playerlistájából elrejti. Az `Unknown player` fallback maradjon.
  A korábban hard delete-tel eltávolított nevek utólag nem állíthatók vissza a playerId-ból.
  Az archivált játékos maradjon látható a történeti listákban és szűrőkben;
  a hozzá kapcsolt régi event szerkesztése ne kényszerítsen új játékos választására.
- **Undo:** az utolsó létrehozás vagy törlés vonható vissza; törlésnél az eredeti
  ID, timestamp és listapozíció álljon vissza. Más mentett adatmódosítás, sessioncsere
  vagy videócsere érvénytelenítse az undo állapotát; draft/Edit/Delete confirmation
  és Review közben ne legyen használható. A visszavonás is kerüljön háttérmentésre.
- **Statisztika:** kizárólag a taggelt események összesítése. A Pass Completed/Incomplete
  adataiból számolható sikeresség, de nem állítható, hogy minden meccsbeli passzt rögzítettünk.
- **Duplaszámolás:** a Goal tag és a Shot → Goal ugyanazt a gólt is jelentheti;
  első körben külön számlálók, automatikus összevont gólszám nélkül.
- **Szűrés:** a `No player` a hozzárendelés nélküli Custom eventet jelenti,
  nem a törölt vagy ismeretlen játékost. Outcome/subtype filter csak releváns eventnél jelenjen meg.
- **Note:** opcionális megjegyzés bármely eventhez; nem azonos a Custom kötelező descriptionjével,
  és ne adjon új kötelező lépést a tagging folyamathoz.
- **Playlist:** a szűrt, kézi Review már kész. Új a kijelölt/favorite eventek egyedi sorrendje
  és a clip start/end. Autoplay csak világos megállási szabállyal, ezek után készüljön.
- **Klip:** először virtuális időablak az eredeti videón; renderelt MP4-export külön, nagyobb feladat.

### Később / használati igény alapján

Timeline markerek, korlátozott tagging presetek/custom template-ek, több session könyvtára,
meccsóra/félidő offset, offline PWA és egyszerű állóképes nyíl/kör/szöveg annotáció.
Ezek ne előzzék meg a megbízható mentést és az alap review/export értéket.

### Jelenleg nem cél

Automatikus player/ball tracking, computer vision és AI event detection, automatikus xG,
cloud video hosting/transcoding, live streaming, enterprise collaboration/jogosultságrendszer,
komplex 3D tactical drawing suite, többkamerás szinkron és nagy scouting adatbázis.
Renderelt videóexport és backend/account/sync csak ismétlődő felhasználói igény esetén kerüljön előre.
