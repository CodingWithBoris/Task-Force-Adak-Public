<p align="center">
  <img src="https://img.shields.io/badge/TF--A%20Command%20Suite-Discord%20Automation-blueviolet?style=for-the-badge" alt="TF-A Command Suite">
</p>

<h1 align="center">Task Force Adak &mdash; Command & Compliance Platform</h1>

<p align="center">
  <strong>Precision tooling for high-tempo Roblox operations.</strong><br/>
  Modular TypeScript infrastructure, Components V2 interfaces, Mongo-backed rosters, and zero-compromise workflows.
</p>

<p align="center">
  <a href="#architecture"><img alt="Architecture" src="https://img.shields.io/badge/Architecture-Modular-informational?style=flat-square"></a>
  <a href="#stack"><img alt="Node" src="https://img.shields.io/badge/Node-18+-green?style=flat-square"></a>
  <a href="#stack"><img alt="Discord.js" src="https://img.shields.io/badge/discord.js-14-blue?style=flat-square"></a>
  <a href="#license"><img alt="License" src="https://img.shields.io/badge/License-MIT-orange?style=flat-square"></a>
</p>

---

## ✨ Mission Statement

| Pillar                    | Focus                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Operational Readiness** | Auto-seeded Components V2 posters, enlistment workflows gated by Bloxlink, instant roster provisioning, and compliance checks. |
| **Moderation Supremacy**  | Button + modal strike packages, thread-linked dossiers, rank-based escalation, and MongoDB history for every intervention.     |
| **Data Fidelity**         | Google Sheets synchronization, Bloxlink ID residency, promotion history scaffolding, and rank pipelines built for audit.       |

---

## 🧭 Architecture

```
.
├── data/
│   ├── config.json           # Typed configuration (tokens, IDs, rank mapping, Bloxlink credentials)
│   └── *.json                # Service-account payloads / secrets (gitignored)
├── src/
│   ├── base/                # Core classes (CustomClient, Handler), interfaces, schemas, services
│   ├── commands/            # Slash command suites (moderation, logging, utilities, database)
│   ├── events/              # Ready, Interaction router, auto posters, watchers
│   ├── interactions/        # Buttons, modals, selectors (Components V2)
│   ├── scripts/             # Backfill, promotion-date seeding, roster utilities
│   └── utils/               # Shared helpers (Bloxlink, Roblox, role helpers, moderation)
└── README.md
```

---

## 🧱 Stack

- **Node.js 18+ / TypeScript** &mdash; strict mode, `tsc --build`
- **Discord.js v14** with Components V2 builders & message flags
- **MongoDB + Mongoose** &mdash; warnings, punishments, roster ledger
- **Google Sheets API** &mdash; RosterSync service
- **Bloxlink v4 API** &mdash; Identity verification

---

## 🗄️ Core Systems

### 🔐 Verification & Enlistment

- `/verify` slash command + button confirm
- Bloxlink cross-check for application modal
- Enlistment modal:
  - Age / timezone parser (`19 CST` → age + tz)
  - Roblox username validation + ID lookup
  - Role bundle assignment (Member, Reserves, separators, rank role)
  - Roster entry auto-provisioning (E-1 rifleman, canBePromoted, promotionDates)
  - Components V2 panel delivered to review channel

### 🛡️ Moderation Strike Package

- Slash commands: warn, timeout, mute, kick, ban
- Button-based quick actions + modals (reason/duration)
- Per-user dossier threads with profile embed + action buttons
- Persistent history in Mongo, auto logging to configured channels

### 🧾 Roster Command Node

- `RosterSyncService` monitors Mongo change stream
- Google Sheets synchronization with rank display names (E-1 → PVT)
- Scripts:
  - `backfillRoster.ts` &mdash; populate Roblox IDs via Bloxlink, update lastSeen, seed promotion history
  - `fillPromotionDates.ts` &mdash; flood promotionDates map from PVT up to current rank with canonical dates

### 📣 Components V2 Posters

- Information, rules, ticket, event-channel hub posters with rich text, media galleries, and flag enforcement
- Buttons gated by rank (e.g., format button for NCO+)
- Application CTA with modal invocation

---

## ⚙️ Setup

```bash
git clone https://github.com/your-org/task-force-adak.git
cd task-force-adak
npm install

# populate data/config.json and service-account JSONs

npm run build
node build/index.js            # production run

# or for development:
npx ts-node src/index.ts
```

Ensure `config.json` includes:

- `token`, `clientId`, `guildId`
- `mongoURI`
- Role & rank mappings (`RankOrder`, `RankSystem`, `roleRoles`, separators)
- Channel IDs for posters, logs, ticketing, applications
- `bloxlinkApiKey`, `bloxlinkGuildId`
- `sheetDbId`, `importSheetName`, `googleServiceAccountFile`

---

## 📜 Notable Scripts

| Script                                          | Purpose                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `npx ts-node src/scripts/backfillRoster.ts`     | Pull Roblox IDs via Bloxlink, set lastSeen to today, and seed promotion history for live entries.                              |
| `npx ts-node src/scripts/fillPromotionDates.ts` | Rebuild promotion date ladder: for every roster entry, stamp all ranks from PVT through their current grade with today's date. |

---

## 🧩 Highlights

- **Age & Timezone Parser** &mdash; accepts freeform `19 CST` input
- **Rank Token Scrubber** &mdash; ensures clean display names even if the user includes `[TAG] E-3 |`
- **Event Panel Guardrails** &mdash; Format buttons restricted to NCO+ roles
- **Promotion Ledger** &mdash; On enlistment and backfills, promotionDates map is kept consistent for compliance audits
- **Last Seen Sensors** &mdash; VoiceState + message listeners update roster `lastSeen`

---

## 🤝 Contribution Playbook

1. Fork & branch (`feat/feature-name`)
2. Implement TypeScript changes, run `npm run build`
3. Test in staging guild (update `config.guildId`)
4. Open PR with context (features, testing)

Please avoid committing secrets; `data/*.json` is gitignored.

---

## 📄 License

Released under the [MIT License](LICENSE). Use, modify, and deploy freely; attribution appreciated but not required.

---

<p align="center">
  <sub>Engineered for Task Force Adak &mdash; because your operations deserve better than “just another bot.”</sub>
</p>
