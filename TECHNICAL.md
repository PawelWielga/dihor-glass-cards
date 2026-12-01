# Technical Notes / Notatki Techniczne

PL: Ten plik jest dla osób rozwijających paczkę `dihor-glass-cards`.

EN: This file is for people developing the `dihor-glass-cards` package.

## Stack

- `Lit` - web components and reactive rendering
- `TypeScript` - typed source code
- `Rollup` - bundle build
- `ESLint` - static checks
- `Semantic Release` - release automation

## Development / Praca Deweloperska

PL:
- `npm install` - instaluje zależności.
- `npm run lint` - sprawdza kod TypeScript/JavaScript przez ESLint.
- `npm test` - uruchamia testy jednostkowe Vitest.
- `npm run test:e2e` - uruchamia testy Playwright po build i prepare-docs (pierwszy raz: `npx playwright install chromium webkit`).
- `npx tsc --noEmit` - sprawdza typy.
- `npm run build` - buduje `dist/dihor-glass-cards.js`.
- `npm run prepare-docs` - kopiuje bundle i assety preview do `docs/`.
- `npm run check-docs-manifest` - sprawdza, czy preview ma wymagane pliki CSS.
- `npm run dev` - przygotowuje docs i uruchamia lokalny preview.

EN:
- `npm install` - installs dependencies.
- `npm run lint` - checks TypeScript/JavaScript with ESLint.
- `npm test` - runs Vitest unit tests.
- `npm run test:e2e` - runs Playwright tests after build and prepare-docs (first time: `npx playwright install chromium webkit`).
- `npx tsc --noEmit` - checks types.
- `npm run build` - builds `dist/dihor-glass-cards.js`.
- `npm run prepare-docs` - copies the bundle and preview assets into `docs/`.
- `npm run check-docs-manifest` - verifies that preview CSS assets exist.
- `npm run dev` - prepares docs and starts local preview.

## Project Structure / Struktura Projektu

- `src/index.ts` - entry point biblioteki / library entry point
- `src/cards/*` - implementacje kart / card implementations
- `src/shared/base-card.ts` - wspólna baza kart / shared card base
- `src/shared/styles/*` - wspólne style / shared styles
- `src/cards/cards-docs.json` - manifest preview / preview manifest
- `dist/dihor-glass-cards.js` - bundle runtime dla HACS / runtime bundle for HACS
- `docs/*` - preview i statyczne assety / preview and static assets
- `scripts/*` - skrypty operacyjne / operational scripts
- `.github/workflows/*` - CI, GitHub Pages i Semantic Release

## Adding a New Card / Dodawanie Nowej Karty

PL:
1. Utwórz katalog `src/cards/my-card`.
2. Dodaj pliki `dihor-my-card.ts` i `dihor-my-card.css`.
3. Rozszerz `BaseDihorCard`.
4. Zarejestruj custom element tylko wtedy, gdy jeszcze nie istnieje.
5. Dodaj import i eksport w `src/index.ts`.
6. Jeśli karta ma być w preview, dopisz ją do `src/cards/cards-docs.json`.
7. Uruchom pełną weryfikację.

EN:
1. Create `src/cards/my-card`.
2. Add `dihor-my-card.ts` and `dihor-my-card.css`.
3. Extend `BaseDihorCard`.
4. Register the custom element only if it does not exist yet.
5. Add the import and export in `src/index.ts`.
6. If the card should appear in preview, add it to `src/cards/cards-docs.json`.
7. Run the full verification.

```ts
import { css, html, unsafeCSS } from "lit";
import { BaseDihorCard } from "../../shared/base-card";
import cardCssStr from "./dihor-my-card.css";

interface MyCardConfig {
  title?: string;
}

export class MyCard extends BaseDihorCard<MyCardConfig> {
  static get styles() {
    return [super.styles, css`${unsafeCSS(cardCssStr)}`];
  }

  static getStubConfig() {
    return { title: "My Card" };
  }

  static getConfigForm() {
    return {
      schema: [{ name: "title", selector: { text: {} } }],
    };
  }

  protected renderCard() {
    return html`<ha-card>${this._config?.title ?? "My Card"}</ha-card>`;
  }
}

if (!customElements.get("dihor-my-card")) {
  customElements.define("dihor-my-card", MyCard);
}
```

## Release / Publikowanie

PL:
- Release jest obsługiwany przez Semantic Release.
- HACS używa runtime bundle: `dist/dihor-glass-cards.js`.
- GitHub release publikuje asset: `dihor-glass-cards.js`.
- GitHub Pages publikuje zawartość `docs/`.
- `npm run prepare-docs` powinno być uruchamiane po `npm run build`.

EN:
- Releases are handled by Semantic Release.
- HACS uses the runtime bundle: `dist/dihor-glass-cards.js`.
- GitHub releases publish the asset: `dihor-glass-cards.js`.
- GitHub Pages publishes the contents of `docs/`.
- `npm run prepare-docs` should run after `npm run build`.

PL: Publikowanie jest wykonywane wyłącznie z `main` po pomyślnej walidacji CI i HACS. `npm run check-release` sprawdza wersje manifestów oraz identyczność bundle dist/preview. GitHub Pages używa zatwierdzonego tagu i porównuje plik z assetem wydania. W ustawieniach repozytorium należy włączyć Pages > Source: GitHub Actions i ustawić topics (np. home-assistant, hacs, lovelace, custom-cards). Nie publikuj ręcznie niezwalidowanego wydania.

EN: Publishing runs only on `main` after CI and HACS validation pass. `npm run check-release` verifies manifest versions and identical dist/preview bundles. GitHub Pages uses the validated release tag and compares the bundle with the release asset. In repository settings, enable Pages > Source: GitHub Actions and set topics (e.g. home-assistant, hacs, lovelace, custom-cards). Do not manually publish an unvalidated release.

## Verification / Weryfikacja

PL: Przed zmianą runtime, manifestów lub preview uruchom:

EN: Before changing runtime code, manifests, or preview assets, run:

```powershell
npm run lint
npm test
npx tsc --noEmit
npm run build
npm run prepare-docs
npm run check-docs-manifest
npm run check-release
npx playwright install chromium webkit
npm run test:e2e
```

## Dependency Audit / Audyt Zależności

PL:
- Runtime audit powinien przechodzić przez `npm audit --omit=dev`.
- Dev-audit może zgłaszać problemy w narzędziach budowania. Nie używaj `npm audit fix --force` bez sprawdzenia wpływu na Rollup i pluginy.

EN:
- Runtime audit should pass with `npm audit --omit=dev`.
- Dev audit may report issues in build tooling. Do not use `npm audit fix --force` without checking the impact on Rollup and plugins.

## Commit Messages / Komunikaty Commitów

Use Conventional Commits:

- `feat:` new features
- `fix:` bug fixes
- `docs:` documentation changes
- `refactor:` internal changes without behavior changes
- `chore:` maintenance changes
- `BREAKING CHANGE:` major release trigger

## Mobile manual verification / Ręczna weryfikacja mobilna

PL: Playwright emuluje Chromium desktop/Android i WebKit touch. Nie zastępuje testu na fizycznym Android WebView oraz iOS WKWebView. Przed wydaniem sprawdź: OFF → ON → OFF, aktualizację z automatyzacji, przytrzymanie i scroll, wyciszenie TV, brak sieci i powrót aplikacji z tła, orientację i jasny/ciemny motyw oraz instalację HACS i rollback. Karta TV w wąskich kolumnach domyślnie zajmuje 3 wiersze Sections; istniejące konfiguracje z 2 wierszami nadal są akceptowane.

EN: Playwright emulates desktop/Android Chromium and touch WebKit; it does not replace physical Android WebView and iOS WKWebView tests. Before release, check OFF → ON → OFF, automation-driven state updates, hold and scroll, TV mute, offline/reconnection and foreground/background, orientation and light/dark theme, and HACS installation/rollback. The TV card defaults to 3 Sections rows for narrow layouts; existing 2-row configurations are still accepted.

## Retencja CI / CI retention

PL: Raporty nieudanych testów Playwright i zakończone wykonania GitHub Actions zachowujemy przez 30 dni. Cleanup nie usuwa tagów ani assetów GitHub Release. Przed usuwaniem zbiera pełną listę identyfikatorów, aby nie pomijać kolejnych stron API.

EN: Failed Playwright reports and completed GitHub Actions runs are retained for 30 days. Cleanup does not delete release tags or assets. It collects all IDs before deleting to avoid skipping paginated API results.

## Licencje runtime / Runtime licenses

PL: Build dołącza do pojedynczego pliku JS pełną licencję MIT projektu i teksty licencji z pakietów runtime faktycznie zawartych w bundle. Identyczne teksty są łączone, a nazwy i wersje pakietów zachowane. Walidacja wydania wymaga obecności tych informacji. Narzędzia deweloperskie nie są dołączane do runtime.

EN: The build embeds the full project MIT license and license notices from packages actually included in the runtime in the single JS asset. Identical texts are grouped while retaining package names and versions. Release validation requires these notices. Development tools are not bundled into the runtime.

## Weryfikacja układu / Layout verification

PL: Testy Playwright obejmują szerokość samej karty 180/240/320/480 px, długie nazwy bez spacji i powiększoną czcionkę. Dodatkowo sprawdzają obsługę klawiaturą, konfigurację wyłączającą wszystkie akcje Person i ponowne pobranie avatara po odzyskaniu połączenia. W Sections przy małej wysokości można przewijać zawartość karty TV, Person i wąskiego Minecraft; preferuj zwiększenie liczby wierszy, jeżeli treść jest przycięta. Wciąż trzeba sprawdzić te konfiguracje w prawdziwych Sections/Masonry Home Assistant.

EN: Playwright covers card widths of 180/240/320/480 px, long unbroken labels and enlarged text. It also checks keyboard controls, disabling all Person actions, and recovering the avatar after reconnect. TV, Person and narrow Minecraft cards can scroll their contents when Sections height is constrained; increase the row count if content is clipped. These configurations still require verification in real Home Assistant Sections/Masonry layouts.

## Ręczna walidacja i publikacja / Manual validation and publishing

PL: Ręczne uruchomienie workflow `CI` domyślnie wykonuje tylko walidację, bez Semantic Release. Aby świadomie opublikować oczekujące wydanie, uruchom CI na `main` i zaznacz `publish`. Publikacja nastąpi tylko po zielonych testach i HACS oraz potwierdzeniu, że sprawdzony SHA nadal jest aktualnym `main`. Automatyczne publikowanie po push do `main` pozostaje bez zmian. Aby odtworzyć podgląd bez nowego wydania, uruchom `Deploy release preview` na `main` i podaj istniejący stabilny tag; workflow porówna bundle z assetem GitHub Release. Nie wpisuj starszego tagu, chyba że świadomie chcesz przywrócić starszy podgląd.

EN: Manually running the `CI` workflow defaults to validation only, without Semantic Release. To intentionally publish a pending release, run CI on `main` and enable `publish`. Publishing requires passing tests and HACS checks and confirmation that the validated SHA is still the current `main`. Automatic publishing on pushes to `main` is unchanged. To redeploy the preview without a new release, run `Deploy release preview` on `main` with an existing stable tag; the workflow compares the bundle with the GitHub Release asset. Only select an older tag if you intentionally want to restore the older preview.

## Aktualizacje narzędzi CI / CI dependency updates

PL: Dependabot sprawdza aktualizacje GitHub Actions raz w miesiącu, maksymalnie trzy otwarte PR. Aktualizacje wymagają review i zielonego CI. Oficjalny walidator `hacs/action@main` pozostaje zgodny z upstream; sprawdza opublikowane wydanie, a lokalny `check-release` weryfikuje budowany commit. Nie ignorujemy kontroli HACS ani nie przypisujemy sztucznej minimalnej wersji HA.

EN: Dependabot checks GitHub Actions updates monthly, with at most three open PRs. Updates require review and green CI. The official `hacs/action@main` follows upstream and validates the published release; local `check-release` verifies the commit being built. No HACS checks are ignored and no untested minimum HA version is declared.


## Test fizyczny przed wydaniem / Physical-device testing before release

PL: Po zielonym buildzie CI pobierz artefakt `dihor-test-bundle-<sha>` z podsumowania Actions. ZIP zawiera pojedynczy JS, SHA256SUMS, commit.txt i wersję metadanych. To build testowy, nie GitHub Release ani aktualizacja HACS. Najbezpieczniej użyć odrębnej instancji HA, testowego dashboardu i kopii konfiguracji. Zweryfikuj SHA-256, umieść JS w katalogu `www/dihor-test/`, dodaj resource typu module `/local/dihor-test/dihor-glass-cards.js?v=<sha>` i upewnij się, że oficjalny resource nie jest ładowany w tej instancji podczas testu (obie wersje rejestrują te same custom elements). Odśwież frontend. Sprawdź cztery karty, stan zewnętrzny, gesty, widoczność, motywy, orientację i układ; wynik zapisz w #66 z wersją HA, HACS, systemu i SHA. Po teście usuń resource testowy i przywróć oficjalny resource; nie nadpisuj pliku zarządzanego przez HACS. Instalację, aktualizację i rollback HACS testuj osobno na wydanych wersjach.

EN: After the CI build passes, download the `dihor-test-bundle-<sha>` artifact from Actions. The ZIP includes the JS, SHA256SUMS, commit.txt and version metadata. This is a test build, not a GitHub Release or HACS update. Prefer an isolated HA instance, a test dashboard and a configuration backup. Verify SHA-256, put the JS in `www/dihor-test/`, add a module resource `/local/dihor-test/dihor-glass-cards.js?v=<sha>` and make sure the official resource is not loaded in that instance during testing (both versions register the same custom elements). Reload the frontend. Test all four cards, external state, gestures, visibility, themes, orientation and layout; record results in #66 with HA, HACS, OS versions and SHA. Remove the test resource and restore the official resource afterwards; do not overwrite the HACS-managed file. Test HACS installation, upgrade and rollback separately using published releases.

### Protokół akceptacji / Acceptance record

PL: `commit.txt` identyfikuje faktycznie zbudowane drzewo (w PR zwykle syntetyczny merge GitHuba), `source-commit.txt` wskazuje commit gałęzi źródłowej, a `base-commit.txt` podstawę PR (pusty poza PR). Metadane wersji pozostają wersją package.json, a nie deklaracją opublikowanego wydania. Weryfikuj archiwum z konkretnego zielonego przebiegu, nie samą nazwę wersji.

EN: `commit.txt` identifies the checked-out tree (usually GitHub's synthetic merge in a PR), `source-commit.txt` identifies the source branch commit, and `base-commit.txt` identifies the PR base (empty outside PRs). Version metadata reflects package.json, not a published release. Use the artifact from a specific passing run rather than relying on the version label.

Report results in #66 using the following table. Do not mark a row as passed based on emulation alone. Record N/A if a test is not applicable, with a reason.

| Check / Kontrola | Desktop HA | Android app | iPhone app / Safari |
| --- | --- | --- | --- |
| Toggle ON/OFF, external change, hold/double tap | | | |
| Person avatar, battery, changing tracker, reconnect | | | |
| Minecraft Online/Offline/Unknown | | | |
| TV power/mute, icon fallback, service failure | | | |
| Light/dark, reduced motion, focus where applicable | | | |
| Sections/Masonry, narrow cards, landscape | | | |
| Local/remote HA connection and return from background | | | |

Record HA version, HACS version, OS/browser/app version, source/checkout SHA, and observations. Separately record HACS install/upgrade/rollback and manual CI/Pages workflow results. Keep actual device checks open until performed.
