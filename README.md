# Lancer System for FoundryVTT (v14)

[Italiano](#italiano) · [English](#english)

Repository: <https://github.com/digennarot/foundryvtt-lancer>

---

## Italiano

Sistema per Foundry VTT **v14** dedicato a [Lancer RPG](https://massif-press.itch.io/corebook-pdf) di [Massif Press](https://massif-press.itch.io/).

Questo repository è una versione modificata del sistema Lancer per FoundryVTT, adattata a Foundry v14 (build 14.370). Lo stato della migrazione e il piano di lavoro sono descritti in [docs/v14-audit.md](docs/v14-audit.md).

### Installazione

1. In Foundry, apri **Game Systems → Install System**.
2. Incolla nel campo **Manifest URL** l'indirizzo del `system.json` di questo repository (sempre allineato all'ultima release):
   `https://raw.githubusercontent.com/digennarot/foundryvtt-lancer/master/src/system.json`
3. Clicca **Install**.

In alternativa, scarica lo zip dalla pagina [Releases](https://github.com/digennarot/foundryvtt-lancer/releases) ed estrailo in `Data/systems/lancer`.

### Segnalazioni e contributi

Bug e richieste vanno aperti nelle [Issues](https://github.com/digennarot/foundryvtt-lancer/issues) di questo repository. Le pull request sono benvenute.

### Risorse per sviluppatori

- Build: `npm install`, poi `npm run build` (output in `dist/`).
- [Flows](docs/flow_api.md): come modificare l'automazione del sistema.
- [Guida alle macro](docs/macro_guide.md).

### Crediti

Questo progetto deriva dal sistema Lancer per FoundryVTT creato da Eranziel e dai suoi contributori, e usa:

- [Comp/Con](https://compcon.app), l'app di supporto per Lancer di beeftime e ari ([GitHub](https://github.com/massif-press/compcon)); icone Comp/Con di megane.
- Icone della community di Lancer, Font Awesome e Game-icons.net: vedi [Icon Attributions](public/assets/icons/_ATTRIBUTION.md).
- [lancer-data](https://github.com/massif-press/lancer-data), libreria JSON dei contenuti di Lancer.
- [Foundry Project Creator](https://gitlab.com/foundry-projects/foundry-pc) di NickEast.
- [Material Design Icons](https://materialdesignicons.com/).

Grazie anche ad Animu36, Staubz e Grygon per il loro aiuto sulla prima release alpha.

### Note legali

"Lancer for FoundryVTT" non è un prodotto ufficiale di _Lancer_: è un'opera di terze parti, non affiliata a Massif Press, pubblicata secondo la _Lancer_ Third Party License. _Lancer_ è copyright di Massif Press.

Codice distribuito con licenza [GPL-3.0](LICENSE).

---

## English

A Foundry VTT **v14** system for the [Lancer RPG](https://massif-press.itch.io/corebook-pdf) by [Massif Press](https://massif-press.itch.io/).

This repository is a modified version of the Lancer system for FoundryVTT, ported to Foundry v14 (build 14.370). Migration status and plan: [docs/v14-audit.md](docs/v14-audit.md).

### Installation

1. In Foundry, open **Game Systems → Install System**.
2. Paste this repository's manifest (kept in sync with the latest release) into **Manifest URL**:
   `https://raw.githubusercontent.com/digennarot/foundryvtt-lancer/master/src/system.json`
3. Click **Install**.

Or download the zip from [Releases](https://github.com/digennarot/foundryvtt-lancer/releases) and extract it to `Data/systems/lancer`.

### Issues and contributing

Report bugs and requests in this repository's [Issues](https://github.com/digennarot/foundryvtt-lancer/issues). Pull requests are welcome.

### Developer resources

- Build: `npm install`, then `npm run build` (output in `dist/`).
- [Flows](docs/flow_api.md): how to modify the system's automation.
- [Macro guide](docs/macro_guide.md).

### Credits

This project derives from the Lancer system for FoundryVTT by Eranziel and contributors, and uses:

- [Comp/Con](https://compcon.app), the Lancer companion app by beeftime and ari ([GitHub](https://github.com/massif-press/compcon)); Comp/Con icons by megane.
- Icons from the Lancer community, Font Awesome and Game-icons.net: see [Icon Attributions](public/assets/icons/_ATTRIBUTION.md).
- [lancer-data](https://github.com/massif-press/lancer-data), a JSON library of Lancer content.
- [Foundry Project Creator](https://gitlab.com/foundry-projects/foundry-pc) by NickEast.
- [Material Design Icons](https://materialdesignicons.com/).

Thanks also to Animu36, Staubz and Grygon for their help with the first alpha release.

### Legal

"Lancer for FoundryVTT" is not an official _Lancer_ product; it is a third party work, not affiliated with Massif Press, published under the _Lancer_ Third Party License. _Lancer_ is copyright Massif Press.

Code licensed under [GPL-3.0](LICENSE).
