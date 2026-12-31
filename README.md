# Dihor Glass Cards

![Dihor Glass Cards](icon.png)

> **PL:** To jest wersja beta, czyli wszystko już działa... dopóki akurat nie przebudowujemy połowy pomysłu. Projekt jest cały czas rozwijany, więc funkcje, konfiguracja i wygląd mogą się jeszcze zmieniać.
>
> **EN:** This is a beta version, which means everything works... until we decide to rebuild half the idea. The project is still under active development, so its features, configuration, and appearance may still change.

PL: `dihor-glass-cards` to paczka kart do Home Assistant w stylu glass. Dodaje kilka gotowych kart Lovelace, które możesz wrzucić na dashboard bez pisania własnego kodu.

EN: `dihor-glass-cards` is a glass-style Home Assistant card package. It adds ready-to-use Lovelace cards that you can place on a dashboard without writing custom code.

[Live preview / Podgląd na żywo](https://pawelwielga.github.io/dihor-glass-cards/)

## Co zawiera / What's Included

### `dihor-ai-usage-card`

PL: Wykorzystanie subskrypcji Claude i Codex: limity 5h, tygodniowe i per model z odliczaniem do resetu. Dane dostarcza integracja [dihor-ha-ai-usage](https://github.com/PawelWielga/dihor-ha-ai-usage).

EN: Claude and Codex subscription usage: 5-hour, weekly and per-model limits with reset countdowns. Data comes from the [dihor-ha-ai-usage](https://github.com/PawelWielga/dihor-ha-ai-usage) integration.

### `dihor-cycle-card`

PL: Cykl menstruacyjny: pierścień z dniem cyklu, prognoza następnego okresu i kalendarz, w którym zapisujesz początek i koniec. Dane dostarcza integracja [Menstruation](https://github.com/SdrgonLee/LSR_Menstruation) (innego autora).

EN: Menstrual cycle: a ring with the cycle day, the next period prediction and a calendar for recording starts and ends. Data comes from the third-party [Menstruation](https://github.com/SdrgonLee/LSR_Menstruation) integration.

### `dihor-minecraft-card`

PL: Karta do podglądu statusu serwera Minecraft.

EN: A card for checking Minecraft server status.

### `dihor-person-card`

PL: Karta osoby z Home Assistant, oparta o encję `person`.

EN: A Home Assistant person card based on a `person` entity.

### `dihor-toggle-button-card`

PL: Duży przycisk do sterowania pojedynczą encją, na przykład światłem, przełącznikiem albo sceną.

EN: A large button for controlling a single entity, such as a light, switch, or scene.

### `dihor-tv-remote-card`

PL: Kompaktowy pilot TV dla encji `media_player` z ikoną aktualnej aplikacji.

EN: A compact TV remote for a `media_player` entity with the current app icon.

## Migracja po usunięciu zegara / Clock removal migration

PL: Karta `custom:dihor-clock-card` została wycofana. Przed aktualizacją do wersji 4.6.1 usuń jej konfiguracje ze swoich dashboardów lub zastąp je wbudowanym zegarem Home Assistant, jeśli jest dostępny w Twojej wersji. Pozostałe karty nie wymagają migracji z tego powodu.

EN: The `custom:dihor-clock-card` card has been discontinued. Before upgrading to version 4.6.1, remove its configurations from your dashboards or replace them with the built-in Home Assistant clock if available in your version. The other cards do not require migration because of this change.

## Instalacja przez HACS / HACS Installation

PL:
1. Otwórz HACS w Home Assistant.
2. Otwórz menu `Custom repositories` w HACS.
3. Dodaj to repozytorium jako custom repository typu `Dashboard`.
4. Zainstaluj `dihor-glass-cards`.
5. Odśwież Home Assistant albo wyczyść cache przeglądarki, jeśli karta nie pojawi się od razu.

EN:
1. Open HACS in Home Assistant.
2. Open the `Custom repositories` menu in HACS.
3. Add this repository as a `Dashboard` custom repository.
4. Install `dihor-glass-cards`.
5. Refresh Home Assistant or clear the browser cache if the card does not appear immediately.

## Zasób Home Assistant / Home Assistant Resource

PL: HACS powinien dodać zasób automatycznie. Jeśli robisz to ręcznie, dodaj:

EN: HACS should add the resource automatically. If you add it manually, use:

```yaml
url: /hacsfiles/dihor-glass-cards/dihor-glass-cards.js
type: module
```

## Przykłady / Examples

### Minecraft

```yaml
type: custom:dihor-minecraft-card
entity_prefix: 192.168.0.10:25565
```

PL: W `entity_prefix` podaj nazwę lub adres serwera widoczne w integracji Minecraft Server albo prefiks ID encji, na przykład `server_minecraft`.

EN: Set `entity_prefix` to the server name or address shown in the Minecraft Server integration, or to an entity ID prefix such as `server_minecraft`.

### Toggle Button

```yaml
type: custom:dihor-toggle-button-card
entity: light.bedroom
icon: mdi:lightbulb-on-outline
show_label: false
tap_action:
  action: toggle
hold_action:
  action: more-info
```

### Person

```yaml
type: custom:dihor-person-card
entity: person.tomek
phone_entity: device_tracker.tomek_phone
phone_platform: android
phone_icon: android
battery_entity: sensor.tomek_phone_battery_level
battery_charging_entity: binary_sensor.tomek_phone_is_charging
show_entity_picture: true
show_name: true
show_state: true
show_phone: true
show_battery: true
show_badge: true
show_last_changed: false
tap_action:
  action: more-info
```

PL: `phone_entity` jest opcjonalne. Jeśli go nie podasz, karta spróbuje użyć atrybutu `source` z encji `person`. `phone_platform` może być `auto`, `android` albo `iphone`. `battery_entity` może wskazywać sensor baterii telefonu; bez niego karta spróbuje odczytać `battery_level` lub `battery` z encji osoby albo telefonu. `battery_charging_entity` może wskazywać encję ze stanem ładowania.

EN: `phone_entity` is optional. If you do not set it, the card tries to use the `source` attribute from the `person` entity. `phone_platform` can be `auto`, `android`, or `iphone`. `battery_entity` can point to a phone battery sensor; without it, the card tries to read `battery_level` or `battery` from the person or phone entity. `battery_charging_entity` can point to an entity with the charging state.

PL: Karta pokazuje ostatnią wartość raportowaną przez Home Assistant, nie odczyt na żywo z telefonu. Częstotliwość aktualizacji zależy od aplikacji Companion i ograniczeń systemu (zwłaszcza iOS w tle). Przy niedostępnym sensorze poziomu karta używa poprawnych danych zapasowych; brak danych o ładowaniu nie oznacza rozładowywania.

EN: The card displays the latest value reported by Home Assistant, not a live reading from the phone. Update frequency depends on the Companion app and OS restrictions (especially iOS in the background). If the battery sensor is unavailable, the card uses valid fallback data; missing charging data does not mean discharging.

PL: `phone_icon` pozwala recznie wymusic ikone telefonu, na przyklad `android`, `iphone`, `mdi:cellphone` albo `mdi:tablet`. Gdy pole jest puste, karta probuje wykryc typ telefonu automatycznie.

EN: `phone_icon` lets you manually force the phone icon, for example `android`, `iphone`, `mdi:cellphone`, or `mdi:tablet`. When it is empty, the card tries to detect the phone type automatically.

### TV Remote

```yaml
type: custom:dihor-tv-remote-card
entity: media_player.living_room_tv
app_entity: media_player.living_room_android_tv
name: Salon TV
app_icons:
  Netflix: mdi:netflix
  YouTube: mdi:youtube
  Disney+: mdi:movie-open
  Nova Video Player: https://play-lh.googleusercontent.com/e8Bx0rLVoLdeCxnKlicIfAGaCKCOhhFxKSM2H8RlQzGeX9A4VvVa0A6vexKhVBNk3MM=w240-h480
app_icon_source: play_store
icon_resolver_url: /api/dihor-glass-cards/play-icon
app_domains:
  Netflix: netflix.com
  YouTube: youtube.com
  Disney+: disneyplus.com
default_app_icon: mdi:television
show_name: true
show_mute: true
```

PL: Karta steruje telewizorem przez standardowe usługi `media_player`: włącz/wyłącz, głośniej/ciszej, następny/poprzedni program oraz mute. Ikona aplikacji jest dobierana z mapy `app_icons` na podstawie atrybutów `app_name`, `source` albo `media_title`.

EN: The card controls the TV through standard `media_player` services: power, volume up/down, next/previous program, and mute. The app icon is selected from the `app_icons` map using `app_name`, `source`, or `media_title` attributes.

PL: Jeśli encja sterująca (np. Sony Bravia) nie podaje uruchomionej aplikacji, ustaw `app_entity` na drugą encję tego samego telewizora, która ją zna (np. Android TV Remote albo Google Cast). Karta nadal steruje telewizorem przez `entity`, a nazwę i ikonę aplikacji (`app_name` / `app_id`) bierze z `app_entity`. Popularne aplikacje Android TV (YouTube, Netflix, Spotify, Plex, Kodi, Twitch, Disney+, Prime Video, Max) mają wbudowaną ikonę i nazwę, więc działają bez dodatkowej konfiguracji; własne wpisy w `app_icons` mają pierwszeństwo.

EN: If the control entity (e.g. Sony Bravia) does not report the running app, set `app_entity` to another entity of the same TV that does (e.g. Android TV Remote or Google Cast). The card still controls the TV through `entity`, but reads the app name and icon (`app_name` / `app_id`) from `app_entity`. Common Android TV apps (YouTube, Netflix, Spotify, Plex, Kodi, Twitch, Disney+, Prime Video, Max) have a built-in icon and name, so they work without extra configuration; your own `app_icons` entries take precedence.

PL: Jeśli ustawisz `app_icon_source: google_favicon`, karta spróbuje pobrać ikonę z Google Favicon na podstawie domen z `app_domains`. Gdy domena nie jest skonfigurowana albo obraz nie załaduje się, użyje lokalnej ikony z `app_icons` lub `default_app_icon`.

EN: If you set `app_icon_source: google_favicon`, the card tries to load the icon from Google Favicon using domains from `app_domains`. If the domain is not configured or the image does not load, it falls back to the local `app_icons` value or `default_app_icon`.

PL: `app_icons` może zawierać zarówno ikony `mdi:*`, jak i bezpośrednie URL-e obrazów, na przykład adres `play-lh.googleusercontent.com` skopiowany z Google Play.

EN: `app_icons` can contain both `mdi:*` icons and direct image URLs, for example a `play-lh.googleusercontent.com` address copied from Google Play.

PL: Jeśli ustawisz `app_icon_source: play_store`, karta rozpozna wartości takie jak `com.spotify.music` albo `com.google.android.youtube` jako package id i użyje opcjonalnego helpera Home Assistant pod adresem `icon_resolver_url`, żeby rozwiązać je na URL ikony Google Play. Helper zapisuje finalne URL-e ikon w `.storage/dihor_glass_cards_app_icons` na 30 dni, więc Google Play nie jest pobierany przy każdym odświeżeniu dashboardu. Gdy helper nie jest zainstalowany albo zwróci błąd, karta wraca do `app_icons` lub `default_app_icon`. Jeśli Twoja integracja pokazuje nazwę aplikacji zamiast package id, możesz nadal użyć `app_package_ids`.

EN: If you set `app_icon_source: play_store`, the card detects values like `com.spotify.music` or `com.google.android.youtube` as package IDs and uses the optional Home Assistant helper at `icon_resolver_url` to resolve them into Google Play icon URLs. The helper stores final icon URLs in `.storage/dihor_glass_cards_app_icons` for 30 days, so Google Play is not fetched on every dashboard refresh. If the helper is not installed or returns an error, the card falls back to `app_icons` or `default_app_icon`. If your integration shows an app name instead of a package ID, you can still use `app_package_ids`.

PL: Resolver ikon ma limit 10 sekund na żądanie oraz 60 sekund przerwy po błędzie; ponawia po upływie przerwy (także bez zmiany stanu HA) lub odzyskaniu połączenia, tylko gdy karta nadal wyświetla daną aplikację. Nie używaj adresu HTTP helpera, gdy Home Assistant jest otwarty przez HTTPS. Najlepiej użyć względnej ścieżki `/api/dihor-glass-cards/play-icon`.

EN: Icon requests time out after 10 seconds, with a 60-second cooldown after failure; retries occur after the cooldown (even without an HA update) or reconnection, only while the card still displays that app. Do not use an HTTP helper URL when Home Assistant is opened over HTTPS. Prefer the relative `/api/dihor-glass-cards/play-icon` path.

PL: Helper do trybu `play_store` jest osobną integracją HACS: `dihor-ha-tv-remote-card-helper`. Dodaj repo jako custom repository typu `Integration`, zainstaluj, zrestartuj Home Assistant i dodaj `Dihor TV Remote Card Helper` w `Settings -> Devices & services`. Nie trzeba nic dopisywać do `configuration.yaml`.

EN: The `play_store` helper is a separate HACS integration: `dihor-ha-tv-remote-card-helper`. Add that repository as a custom repository of type `Integration`, install it, restart Home Assistant, and add `Dihor TV Remote Card Helper` in `Settings -> Devices & services`. You do not need to edit `configuration.yaml`.

### AI Usage

```yaml
type: custom:dihor-ai-usage-card
title: AI
show_plan: true
show_reset_date: true
# entities:            # opcjonalnie / optional
#   - sensor.claude_5h
#   - sensor.claude_weekly
#   - sensor.codex_5h
#   - sensor.codex_weekly
```

PL: Najpierw zainstaluj integrację [dihor-ha-ai-usage](https://github.com/PawelWielga/dihor-ha-ai-usage) i zaloguj się do Claude i/lub Codex. Bez `entities` karta sama znajdzie wszystkie sensory tej integracji, pogrupuje je według dostawcy i posortuje (5h, tydzień, miesiąc). Pasek zmienia kolor od 60% i 85% zużycia. Obok nazwy limitu widać odliczanie do resetu i jego dzień/godzinę (`show_reset_date: false` ukrywa datę). Na szerokiej karcie (od ok. 520 px) sekcje Claude i Codex układają się obok siebie.

EN: Install the [dihor-ha-ai-usage](https://github.com/PawelWielga/dihor-ha-ai-usage) integration first and log in to Claude and/or Codex. Without `entities`, the card discovers all sensors of that integration, groups them by provider and sorts them (5h, weekly, monthly). The bar changes colour at 60% and 85% usage. Next to each limit name you see the reset countdown and its day/time (`show_reset_date: false` hides the date). On a wide card (from about 520 px) the Claude and Codex sections sit side by side.

### Cycle

```yaml
type: custom:dihor-cycle-card
title: Cykl
layout: list   # list | bar | tiles
show_calendar: true
show_fertility: true
editable: true
# entity: calendar.anna_recorded_periods              # przy kilku profilach / with several profiles
# predicted_entity: calendar.anna_predicted_periods   # tylko po zmianie nazw / only when renamed
# fertile_entity: calendar.anna_fertility_estimates
# ovulation_entity: calendar.anna_ovulation_estimates
```

PL: Najpierw dodaj w HACS repozytorium `https://github.com/SdrgonLee/LSR_Menstruation` typu `Integration`, zainstaluj je, zrestartuj Home Assistant i dodaj profil w `Ustawienia -> Urządzenia i usługi`. Bez `entity` karta użyje pierwszego profilu. Wybierz dzień w kalendarzu, aby zapisać początek lub koniec okresu albo usunąć wpis. `layout` zmienia podsumowanie nad kalendarzem: `list` (domyślnie) to pierścień i lista terminów, `bar` to oś cyklu na całą szerokość, a `tiles` to pierścień i kafelki. `editable: false` wyłącza edycję, a `show_fertility: false` ukrywa dni płodne i owulację. Okres rozpoczęty przyciskiem na urządzeniu integracji trzeba też tam zakończyć.

EN: First add `https://github.com/SdrgonLee/LSR_Menstruation` to HACS as an `Integration` repository, install it, restart Home Assistant and add a profile in `Settings -> Devices & services`. Without `entity`, the card uses the first profile. Select a calendar day to record a period start or end, or to delete a record. `layout` changes the summary above the calendar: `list` (default) is a ring with a list of dates, `bar` is a full-width cycle bar and `tiles` is a ring with tiles. `editable: false` turns editing off and `show_fertility: false` hides the fertile window and ovulation. A period started with the button on the integration's device must also be ended there.

PL: Prognozy to proste szacunki kalendarzowe, nie porada medyczna ani metoda antykoncepcji. Dane widzi każdy użytkownik Home Assistant z dostępem do tych encji.

EN: Predictions are simple calendar estimates, not medical advice or a contraception method. Every Home Assistant user with access to these entities can see the data.

## Dopasowanie do dashboardu / Dashboard Fit

PL: Karty dopasowują się do dostępnej przestrzeni w układzie Home Assistant. Nie trzeba ustawiać wspólnej opcji rozmiaru.

EN: Cards adapt to the available space in the Home Assistant layout. You do not need to set a shared sizing option.

## Tło dla efektu glass / Background for the Glass Effect

PL: Do glass componentów z tej paczki warto dodać [PawelWielga/dihor-ha-background](https://github.com/PawelWielga/dihor-ha-background), żeby ustawić własne tło dashboardu i dobrze zobaczyć efekt szkła.

EN: For the glass components in this package, it works well to add [PawelWielga/dihor-ha-background](https://github.com/PawelWielga/dihor-ha-background) so you can set a custom dashboard background and clearly see the glass effect.

## Dla deweloperów / For Developers

PL: Informacje techniczne, komendy, struktura projektu i proces release są w [TECHNICAL.md](TECHNICAL.md).

EN: Technical information, commands, project structure, and release flow are in [TECHNICAL.md](TECHNICAL.md).

## License

[MIT](LICENSE)
