import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import {
  IdleCompanyKey,
  IdleDepartmentKey,
  IdleResourceSnapshot,
  IdleRuntimeContext,
  IdleSettingKey,
  IdleSettings,
  IdleSubDepartmentKey,
  IdleUpgradeKey,
  IdleUpgradeSnapshot,
  applyIdleAccrual,
  applyIdleAscend,
  applyIdleCompanyTier,
  applyIdleDepartmentTier,
  applyIdlePlatoonUpgrade,
  applyIdleRebirth,
  applyIdleSubDepartmentTier,
  applyIdleUpgrade,
  formatIdleNumber,
  getIdleActiveEventSnapshot,
  getIdleAscendRequirement,
  getIdleBaseIncomePerSecond,
  getIdleCompanySnapshots,
  getIdleCostLine,
  getIdleDepartmentSnapshots,
  getIdleEconomySnapshot,
  getIdleLeaderboard,
  getIdleNetWorth,
  getIdlePlatoonLabel,
  getIdlePlatoonSnapshots,
  getIdlePrestigeSnapshot,
  getIdleRankBonus,
  getIdleRebirthRequirement,
  getIdleResourcesSnapshot,
  getIdleServerBonus,
  getIdleSettings,
  getIdleStatsSnapshot,
  getIdleSubDepartmentLabel,
  getIdleUpgradeShortLabel,
  getIdleUpgradeSnapshots,
  getOrCreateIdleProfile,
  toggleIdleSetting,
} from "./idleGame";

export type IdlePanelMode =
  | "dashboard"
  | "shop"
  | "settings"
  | "leaderboard";

export type IdleShopTab =
  | "upgrades"
  | "companies"
  | "departments"
  | "rebirth"
  | "ascend";

export interface IdlePanelSession {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  playerUserId: string;
  mode: IdlePanelMode;
  shopPage: number;
  shopTab: IdleShopTab;
  selectedCompany: IdleCompanyKey;
  selectedDepartment: IdleDepartmentKey;
  expiresAt: number;
}

export interface IdlePanelState {
  credits: number;
  resources: IdleResourceSnapshot;
  netWorth: number;
  gained: number;
  elapsedSeconds: number;
  baseIncomePerSecond: number;
  passiveIncomePerSecond: number;
  resourceIncomePerSecond: Omit<IdleResourceSnapshot, "credits">;
  operationSuccessRate: number;
  offensivePower: number;
  globalCostMultiplier: number;
  timerMultiplier: number;
  manpowerLossMultiplier: number;
  rankLabel: string;
  rankMultiplier: number;
  messageBonus: number;
  voiceBonus: number;
  eventBonus: number;
  serverBoostBonus: number;
  hasServerBoostBonus: boolean;
  serverMultiplier: number;
  serverPremiumTier: number;
  serverBoostCount: number;
  rebirths: number;
  ascensions: number;
  ascensionShards: number;
  rebirthMultiplier: number;
  ascensionMultiplier: number;
  shardMultiplier: number;
  prestigeMultiplier: number;
  rebirthRequirement: {
    requiredNetWorth: number;
    currentNetWorth: number;
    eligible: boolean;
  };
  ascendRequirement: {
    requiredNetWorth: number;
    requiredRebirths: number;
    currentNetWorth: number;
    currentRebirths: number;
    eligible: boolean;
  };
  settings: IdleSettings;
  upgrades: IdleUpgradeSnapshot[];
  companies: ReturnType<typeof getIdleCompanySnapshots>;
  platoons: ReturnType<typeof getIdlePlatoonSnapshots>;
  departments: ReturnType<typeof getIdleDepartmentSnapshots>;
  activeEvent: ReturnType<typeof getIdleActiveEventSnapshot>;
}

export interface IdlePanelActionResult {
  ok: boolean;
  error?: string;
  state: IdlePanelState;
}

export interface IdlePanelSettingResult {
  key: IdleSettingKey;
  value: boolean;
  state: IdlePanelState;
}

export interface IdlePanelRenderResult {
  components: ContainerBuilder[];
}

export interface IdlePanelRenderOptions {
  notice?: string;
  guildName?: string;
  state?: IdlePanelState;
  runtime?: IdleRuntimeContext;
}

const SESSION_TTL_MS = 20 * 60 * 1000;
const SHOP_PAGE_SIZE = 5;
const SHOP_SECTION_PAGE_SIZE = 3;
const sessions = new Map<string, IdlePanelSession>();

function purgeExpiredSessions(): void {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (session.expiresAt <= now) sessions.delete(sessionId);
  }
}

function makeSessionId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function formatIdleDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;
  const segments: string[] = [];
  if (hours > 0) segments.push(`${hours}h`);
  if (minutes > 0 || hours > 0) segments.push(`${minutes}m`);
  segments.push(`${remainingSeconds}s`);
  return segments.join(" ");
}

function formatIdlePercent(value: number): string {
  return `${(value * 100).toFixed(1).replace(/\.0$/, "")}%`;
}

function getShopPageCount(totalUpgrades: number): number {
  return Math.max(1, Math.ceil(totalUpgrades / SHOP_PAGE_SIZE));
}

function clampShopPage(page: number, pageCount: number): number {
  return Math.max(0, Math.min(page, Math.max(0, pageCount - 1)));
}

function getUpgradesForPage(state: IdlePanelState, page: number): IdleUpgradeSnapshot[] {
  const start = page * SHOP_PAGE_SIZE;
  return state.upgrades.slice(start, start + SHOP_PAGE_SIZE);
}

function getSelectedCompanySnapshot(session: IdlePanelSession, state: IdlePanelState) {
  return state.companies.find((company) => company.key === session.selectedCompany) ?? state.companies[0];
}

function getSelectedDepartmentSnapshot(session: IdlePanelSession, state: IdlePanelState) {
  return state.departments.find((department) => department.key === session.selectedDepartment) ?? state.departments[0];
}

function hasCompanyShopUnlocked(state: IdlePanelState): boolean {
  return state.companies.some(
    (company) => company.tier > 0 || !company.nextTierUnlockRequirement,
  );
}

function hasDepartmentShopUnlocked(state: IdlePanelState): boolean {
  return state.departments.some(
    (department) => department.tier > 0 || !department.nextTierUnlockRequirement,
  );
}

function getAvailableShopTabs(state: IdlePanelState): IdleShopTab[] {
  const tabs: IdleShopTab[] = ["upgrades"];
  if (hasCompanyShopUnlocked(state)) tabs.push("companies");
  if (hasDepartmentShopUnlocked(state)) tabs.push("departments");
  tabs.push("rebirth", "ascend");
  return tabs;
}

function normalizeIdleShopTabForState(
  session: IdlePanelSession,
  state: IdlePanelState,
): void {
  const availableTabs = getAvailableShopTabs(state);
  if (!availableTabs.includes(session.shopTab)) {
    session.shopTab = "upgrades";
  }
}

function getIdleShopTabLabel(tab: IdleShopTab): string {
  if (tab === "companies") return "Companies";
  if (tab === "departments") return "Departments";
  if (tab === "rebirth") return "Rebirth";
  if (tab === "ascend") return "Ascend";
  return "Upgrades";
}

function getIdleShopTabStyle(tab: IdleShopTab, active: boolean): ButtonStyle {
  if (!active) return ButtonStyle.Secondary;
  if (tab === "rebirth") return ButtonStyle.Success;
  if (tab === "ascend") return ButtonStyle.Danger;
  return ButtonStyle.Primary;
}

async function buildPanelState(
  guildId: string,
  userId: string,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelState> {
  const [profile, stats, rankBonus] = await Promise.all([
    getOrCreateIdleProfile(guildId, userId),
    getIdleStatsSnapshot(guildId, userId),
    getIdleRankBonus(userId),
  ]);

  const serverBonus = getIdleServerBonus(stats, runtime);
  const prestige = getIdlePrestigeSnapshot(profile);
  const multiplier = serverBonus.multiplier * prestige.multiplier * rankBonus.multiplier;
  const accrual = applyIdleAccrual(profile, multiplier);
  await profile.save();

  const economy = getIdleEconomySnapshot(profile);
  const rebirthRequirement = getIdleRebirthRequirement(profile);
  const ascendRequirement = getIdleAscendRequirement(profile);

  return {
    credits: profile.credits,
    resources: getIdleResourcesSnapshot(profile),
    netWorth: getIdleNetWorth(profile),
    gained: accrual.gained,
    elapsedSeconds: accrual.elapsedSeconds,
    baseIncomePerSecond: getIdleBaseIncomePerSecond(profile),
    passiveIncomePerSecond: economy.creditsPerSecond * multiplier,
    resourceIncomePerSecond: {
      manpower: economy.manpowerPerSecond,
      supplies: economy.suppliesPerSecond,
      intel: economy.intelPerSecond,
      fuel: economy.fuelPerSecond,
      morale: economy.moralePerSecond,
    },
    operationSuccessRate: economy.operationSuccessRate,
    offensivePower: economy.offensivePower,
    globalCostMultiplier: economy.globalCostMultiplier,
    timerMultiplier: economy.timerMultiplier,
    manpowerLossMultiplier: economy.manpowerLossMultiplier,
    rankLabel: rankBonus.label,
    rankMultiplier: rankBonus.multiplier,
    messageBonus: serverBonus.messageBonus,
    voiceBonus: serverBonus.voiceBonus,
    eventBonus: serverBonus.eventBonus,
    serverBoostBonus: serverBonus.serverBoostBonus,
    hasServerBoostBonus: serverBonus.hasServerBoostBonus,
    serverMultiplier: serverBonus.multiplier,
    serverPremiumTier: serverBonus.premiumTier,
    serverBoostCount: serverBonus.premiumSubscriptions,
    rebirths: prestige.rebirths,
    ascensions: prestige.ascensions,
    ascensionShards: prestige.ascensionShards,
    rebirthMultiplier: prestige.rebirthMultiplier,
    ascensionMultiplier: prestige.ascensionMultiplier,
    shardMultiplier: prestige.shardMultiplier,
    prestigeMultiplier: prestige.multiplier,
    rebirthRequirement: {
      requiredNetWorth: rebirthRequirement.requiredNetWorth,
      currentNetWorth: rebirthRequirement.currentNetWorth,
      eligible: rebirthRequirement.eligible,
    },
    ascendRequirement: {
      requiredNetWorth: ascendRequirement.requiredNetWorth,
      requiredRebirths: ascendRequirement.requiredRebirths,
      currentNetWorth: ascendRequirement.currentNetWorth,
      currentRebirths: ascendRequirement.currentRebirths,
      eligible: ascendRequirement.eligible,
    },
    settings: getIdleSettings(profile),
    upgrades: getIdleUpgradeSnapshots(profile),
    companies: getIdleCompanySnapshots(profile),
    platoons: getIdlePlatoonSnapshots(profile),
    departments: getIdleDepartmentSnapshots(profile),
    activeEvent: getIdleActiveEventSnapshot(profile),
  };
}

async function applyWithAccrual(
  guildId: string,
  userId: string,
  runtime: IdleRuntimeContext,
  apply: (profile: Awaited<ReturnType<typeof getOrCreateIdleProfile>>) => { ok: boolean; error?: string },
): Promise<IdlePanelActionResult> {
  const [profile, stats, rankBonus] = await Promise.all([
    getOrCreateIdleProfile(guildId, userId),
    getIdleStatsSnapshot(guildId, userId),
    getIdleRankBonus(userId),
  ]);

  const serverBonus = getIdleServerBonus(stats, runtime);
  const prestige = getIdlePrestigeSnapshot(profile);
  applyIdleAccrual(profile, serverBonus.multiplier * prestige.multiplier * rankBonus.multiplier);
  const result = apply(profile);
  await profile.save();
  const state = await buildPanelState(guildId, userId, runtime);

  if (!result.ok) {
    return {
      ok: false,
      error: result.error ?? "Action failed.",
      state,
    };
  }

  return {
    ok: true,
    state,
  };
}
export function createIdlePanelSession(
  guildId: string,
  channelId: string,
  playerUserId: string,
): IdlePanelSession {
  purgeExpiredSessions();
  const id = makeSessionId();
  const session: IdlePanelSession = {
    id,
    guildId,
    channelId,
    playerUserId,
    mode: "dashboard",
    shopPage: 0,
    shopTab: "upgrades",
    selectedCompany: "spades",
    selectedDepartment: "doe",
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  sessions.set(id, session);
  return session;
}

export function getIdlePanelSession(sessionId: string): IdlePanelSession | null {
  purgeExpiredSessions();
  const session = sessions.get(sessionId) ?? null;
  if (!session) return null;
  if (!session.shopTab) {
    session.shopTab = "upgrades";
  }
  return session;
}

export function setIdlePanelSessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

export function touchIdlePanelSession(session: IdlePanelSession): void {
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

export function setIdlePanelMode(session: IdlePanelSession, mode: IdlePanelMode): void {
  session.mode = mode;
  touchIdlePanelSession(session);
}

export function setIdlePanelShopPage(
session: IdlePanelSession, page: number, length: number,
): void {
  session.shopPage = Math.max(0, Math.floor(page));
  session.mode = "shop";
  touchIdlePanelSession(session);
}

export function setIdlePanelShopTab(session: IdlePanelSession, tab: IdleShopTab): void {
  session.shopTab = tab;
  session.shopPage = 0;
  session.mode = "shop";
  touchIdlePanelSession(session);
}

export function setIdlePanelCompany(session: IdlePanelSession, company: IdleCompanyKey): void {
  session.selectedCompany = company;
  touchIdlePanelSession(session);
}

export function setIdlePanelDepartment(
  session: IdlePanelSession,
  department: IdleDepartmentKey,
): void {
  session.selectedDepartment = department;
  touchIdlePanelSession(session);
}

export function canUseIdlePanelSession(session: IdlePanelSession, userId: string): string | null {
  if (session.playerUserId !== userId) {
    return "Only the player who started this idle game can use these controls.";
  }
  return null;
}

export function closeIdlePanelSession(sessionId: string): void {
  sessions.delete(sessionId);
}

export async function getIdlePanelState(
  guildId: string,
  userId: string,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelState> {
  return buildPanelState(guildId, userId, runtime);
}

export async function applyIdlePanelUpgrade(
  guildId: string,
  userId: string,
  key: IdleUpgradeKey,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdleUpgrade(profile, key),
  );
}

export async function applyIdlePanelCompanyTier(
  guildId: string,
  userId: string,
  key: IdleCompanyKey,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdleCompanyTier(profile, key),
  );
}

export async function applyIdlePanelPlatoonUpgrade(
  guildId: string,
  userId: string,
  key: Parameters<typeof applyIdlePlatoonUpgrade>[1],
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdlePlatoonUpgrade(profile, key),
  );
}

export async function applyIdlePanelDepartmentTier(
  guildId: string,
  userId: string,
  key: IdleDepartmentKey,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdleDepartmentTier(profile, key),
  );
}

export async function applyIdlePanelSubDepartmentTier(
  guildId: string,
  userId: string,
  key: IdleSubDepartmentKey,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdleSubDepartmentTier(profile, key),
  );
}

export async function applyIdlePanelRebirth(
  guildId: string,
  userId: string,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdleRebirth(profile),
  );
}

export async function applyIdlePanelAscend(
  guildId: string,
  userId: string,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelActionResult> {
  return applyWithAccrual(guildId, userId, runtime, (profile) =>
    applyIdleAscend(profile),
  );
}

export async function applyIdlePanelSettingToggle(
  guildId: string,
  userId: string,
  key: IdleSettingKey,
  runtime: IdleRuntimeContext = {},
): Promise<IdlePanelSettingResult> {
  const profile = await getOrCreateIdleProfile(guildId, userId);
  const value = toggleIdleSetting(profile, key);
  await profile.save();
  const state = await buildPanelState(guildId, userId, runtime);
  return {
    key,
    value,
    state,
  };
}

function buildIdleDashboardContent(
  playerUserId: string,
  state: IdlePanelState,
  notice?: string,
): string {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const operationsUnlocked = state.companies.some((company) => company.tier > 0);
  const lines: string[] = [
    "# Idle Operations V2",
    `Operator: <@${playerUserId}>`,
    `Credits: **${format(state.credits)}**`,
    `Net Worth: **${format(state.netWorth)}**`,
    `Resources: MP ${format(state.resources.manpower)} | SP ${format(state.resources.supplies)} | IN ${format(state.resources.intel)} | FU ${format(state.resources.fuel)} | MO ${format(state.resources.morale)}`,
    `Recent Gain: **${format(state.gained)}** in **${formatIdleDuration(state.elapsedSeconds)}**`,
    `Income: **${format(state.passiveIncomePerSecond)}**/sec (base ${format(state.baseIncomePerSecond)})`,
    `Resource Income/sec: MP ${format(state.resourceIncomePerSecond.manpower)} | SP ${format(state.resourceIncomePerSecond.supplies)} | IN ${format(state.resourceIncomePerSecond.intel)} | FU ${format(state.resourceIncomePerSecond.fuel)} | MO ${format(state.resourceIncomePerSecond.morale)}`,
  ];

  if (operationsUnlocked) {
    lines.push(
      "",
      "Operations:",
      `Success Rate: ${formatIdlePercent(state.operationSuccessRate)}`,
      `Offensive Power: x${state.offensivePower.toFixed(2)}`,
      `Timer Multiplier: x${state.timerMultiplier.toFixed(2)}`,
      `Manpower Loss Multiplier: x${state.manpowerLossMultiplier.toFixed(2)}`,
      `Global Cost Multiplier: x${state.globalCostMultiplier.toFixed(2)}`,
    );
  }

  lines.push(
    "",
    "Boosts:",
    `Rank: ${state.rankLabel} (x${state.rankMultiplier.toFixed(2)})`,
    `Messages: +${formatIdlePercent(state.messageBonus)} | Voice: +${formatIdlePercent(state.voiceBonus)} | Events: +${formatIdlePercent(state.eventBonus)}`,
  );

  if (state.hasServerBoostBonus) {
    lines.push(
      `Server Boost: +${formatIdlePercent(state.serverBoostBonus)} (Tier ${state.serverPremiumTier}, ${state.serverBoostCount} boosts)`,
      `Server Multiplier: x${state.serverMultiplier.toFixed(2)}`,
    );
  }

  lines.push(
    `Rebirths: ${state.rebirths} (x${state.rebirthMultiplier.toFixed(2)})`,
    `Ascensions: ${state.ascensions} (x${state.ascensionMultiplier.toFixed(2)})`,
    `Ascension Shards: ${state.ascensionShards} (x${state.shardMultiplier.toFixed(2)})`,
    `Prestige Multiplier: x${state.prestigeMultiplier.toFixed(2)}`,
    "",
    `Rebirth Req: ${format(state.rebirthRequirement.currentNetWorth)} / ${format(state.rebirthRequirement.requiredNetWorth)}`,
    `Ascend Req: ${format(state.ascendRequirement.currentNetWorth)} / ${format(state.ascendRequirement.requiredNetWorth)} and ${state.ascendRequirement.currentRebirths}/${state.ascendRequirement.requiredRebirths} rebirths`,
  );

  if (operationsUnlocked && state.activeEvent) {
    lines.push(
      "",
      `Active Event: **${state.activeEvent.label}** (${formatIdleDuration(state.activeEvent.endsInSeconds)} left)`,
      state.activeEvent.description,
    );
    if (state.activeEvent.advantage) lines.push(`Advantage: ${state.activeEvent.advantage}`);
  }

  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

function buildIdleShopUpgradesContent(state: IdlePanelState, page: number, notice?: string): string {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const pageCount = getShopPageCount(state.upgrades.length);
  const lines: string[] = [
    "# Shop - Upgrades",
    `Credits: **${format(state.credits)}**`,
    `Page: ${page + 1}/${pageCount}`,
    "",
    "Use the accessory button on each upgrade entry below to buy.",
  ];
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

function buildIdleShopContent(
  session: IdlePanelSession,
  state: IdlePanelState,
  notice?: string,
): string {
  if (session.shopTab === "companies") {
    return buildIdleCompaniesContent(session, state, notice);
  }
  if (session.shopTab === "departments") {
    return buildIdleDepartmentsContent(session, state, notice);
  }
  if (session.shopTab === "rebirth") {
    return buildIdleRebirthContent(state, notice);
  }
  if (session.shopTab === "ascend") {
    return buildIdleAscendContent(state, notice);
  }
  return buildIdleShopUpgradesContent(state, session.shopPage, notice);
}

function buildIdleCompaniesContent(
  session: IdlePanelSession,
  state: IdlePanelState,
  notice?: string,
): string {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const company = getSelectedCompanySnapshot(session, state);
  const platoons = state.platoons.filter((platoon) => platoon.companyKey === company.key);
  const lines: string[] = [
    "# Company Command",
    `Company: **${company.label}**`,
    `Focus: ${company.focus}`,
    `Tier: **${company.tier}/${company.maxTier}**`,
    `HQ Element: **${company.hqElementActive ? "Active" : "Inactive"}**`,
    "",
    "Current Buffs:",
    ...company.buffs.map((buff) => `- ${buff}`),
  ];

  if (company.nextTierName && company.nextTierCost) {
    lines.push(
      "",
      `Next Tier: **${company.nextTierName}**`,
      company.nextTierDescription ?? "",
      `Cost: ${getIdleCostLine(company.nextTierCost, state.settings.compactNumbers)}`,
    );
    if (company.nextTierUnlockRequirement) {
      lines.push(`Unlock: **${company.nextTierUnlockRequirement}**`);
    }
  } else {
    lines.push("", "Next Tier: **MAXED**");
  }

  lines.push("", "Platoons:");
  platoons.forEach((platoon) => {
    lines.push(
      `- ${platoon.label}: Lv ${platoon.level}/${platoon.maxLevel}${platoon.nextCost ? ` | Next ${getIdleCostLine(platoon.nextCost, state.settings.compactNumbers)}` : " | MAXED"}${platoon.level === 0 && company.tier < platoon.requiredCompanyTier ? ` | Requires Tier ${platoon.requiredCompanyTier}` : ""}`,
    );
  });

  lines.push("", `Credits: ${format(state.credits)}`);
  lines.push(
    `Resources: MP ${format(state.resources.manpower)} | SP ${format(state.resources.supplies)} | IN ${format(state.resources.intel)} | FU ${format(state.resources.fuel)} | MO ${format(state.resources.morale)}`,
  );
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}
function buildIdleDepartmentsContent(
  session: IdlePanelSession,
  state: IdlePanelState,
  notice?: string,
): string {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const department = getSelectedDepartmentSnapshot(session, state);
  const lines: string[] = [
    "# Department Command",
    `Department: **${department.label}**`,
    `Tier: **${department.tier}/${department.maxTier}**`,
    "",
    "Current Buffs:",
    ...department.buffs.map((buff) => `- ${buff}`),
  ];

  if (department.nextTierName && department.nextTierCost) {
    lines.push(
      "",
      `Next Tier: **${department.nextTierName}**`,
      department.nextTierDescription ?? "",
      `Cost: ${getIdleCostLine(department.nextTierCost, state.settings.compactNumbers)}`,
    );
    if (department.nextTierUnlockRequirement) {
      lines.push(`Unlock: **${department.nextTierUnlockRequirement}**`);
    }
  } else {
    lines.push("", "Next Tier: **MAXED**");
  }

  lines.push("", "Sub-Departments:");
  department.subDepartments.forEach((sub) => {
    lines.push(
      `- ${sub.abbreviation}: Tier ${sub.tier}/${sub.maxTier}${sub.nextCost ? ` | Next ${getIdleCostLine(sub.nextCost, state.settings.compactNumbers)}` : " | MAXED"}`,
    );
  });

  lines.push("", `Credits: ${format(state.credits)}`);
  lines.push(
    `Resources: MP ${format(state.resources.manpower)} | SP ${format(state.resources.supplies)} | IN ${format(state.resources.intel)} | FU ${format(state.resources.fuel)} | MO ${format(state.resources.morale)}`,
  );
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

function buildIdleSettingsContent(state: IdlePanelState, notice?: string): string {
  const lines: string[] = [
    "# Idle Settings",
    `Compact Numbers: **${state.settings.compactNumbers ? "On" : "Off"}**`,
    `Reset Confirmations: **${state.settings.confirmResets ? "On" : "Off"}**`,
    `Upgrade Descriptions: **${state.settings.showUpgradeDescriptions ? "On" : "Off"}**`,
    "",
    "Use buttons below to toggle options.",
  ];
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

function buildIdleRebirthContent(state: IdlePanelState, notice?: string): string {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const lines: string[] = [
    "# Rebirth",
    `Current Net Worth: **${format(state.rebirthRequirement.currentNetWorth)}**`,
    `Required Net Worth: **${format(state.rebirthRequirement.requiredNetWorth)}**`,
    `Eligible: **${state.rebirthRequirement.eligible ? "Yes" : "No"}**`,
    "",
    "Rebirth resets upgrades/companies/departments and grants permanent multiplier scaling.",
  ];
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

function buildIdleAscendContent(state: IdlePanelState, notice?: string): string {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const lines: string[] = [
    "# Ascend",
    `Current Net Worth: **${format(state.ascendRequirement.currentNetWorth)}**`,
    `Required Net Worth: **${format(state.ascendRequirement.requiredNetWorth)}**`,
    `Current Rebirths: **${state.ascendRequirement.currentRebirths}**`,
    `Required Rebirths: **${state.ascendRequirement.requiredRebirths}**`,
    `Eligible: **${state.ascendRequirement.eligible ? "Yes" : "No"}**`,
    "",
    "Ascend performs a major reset and grants Ascension Shards.",
  ];
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

async function buildIdleLeaderboardContent(
  guildId: string,
  guildName: string,
  state: IdlePanelState,
  notice?: string,
): Promise<string> {
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);
  const leaderboard = await getIdleLeaderboard(guildId);
  const lines: string[] = [`# Idle Leaderboard - ${guildName}`];

  if (!leaderboard.length) {
    lines.push("No data available.");
  } else {
    leaderboard.forEach((entry, index) => {
      lines.push(
        `${index + 1}. <@${entry.userId}> | Net ${format(entry.netWorth)} | Rebirths ${entry.rebirths} | Asc ${entry.ascensions}`,
      );
    });
  }

  lines.push("", `Your net worth: **${format(state.netWorth)}**`);
  if (notice) lines.push("", `Status: ${notice}`);
  return lines.join("\n");
}

function getIdleShopTabPageCount(
  session: IdlePanelSession,
  state: IdlePanelState,
): number {
  if (session.shopTab === "upgrades") {
    return getShopPageCount(state.upgrades.length);
  }

  if (session.shopTab === "companies") {
    const selectedCompany = getSelectedCompanySnapshot(session, state);
    const selectedPlatoons = state.platoons.filter(
      (platoon) => platoon.companyKey === selectedCompany.key,
    );
    const sectionCount = state.companies.length + 1 + selectedPlatoons.length;
    return Math.max(1, Math.ceil(sectionCount / SHOP_SECTION_PAGE_SIZE));
  }

  if (session.shopTab === "departments") {
    const selectedDepartment = getSelectedDepartmentSnapshot(session, state);
    const sectionCount = state.departments.length + 1 + selectedDepartment.subDepartments.length;
    return Math.max(1, Math.ceil(sectionCount / SHOP_SECTION_PAGE_SIZE));
  }

  return 1;
}

export function buildIdlePanelComponents(
  session: IdlePanelSession,
  state: IdlePanelState,
): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  const availableShopTabs = getAvailableShopTabs(state);
  if (session.mode === "shop" && !availableShopTabs.includes(session.shopTab)) {
    session.shopTab = "upgrades";
  }
  const pageCount = getIdleShopTabPageCount(session, state);
  const page = clampShopPage(session.shopPage, pageCount);
  session.shopPage = page;
  const pageUpgrades = getUpgradesForPage(state, page);
  if (session.mode !== "shop") {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`idle:view:${session.id}:dashboard`)
          .setLabel("Dashboard")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(session.mode === "dashboard"),
        new ButtonBuilder()
          .setCustomId(`idle:view:${session.id}:shop`)
          .setLabel("Shop")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(false),
        new ButtonBuilder()
          .setCustomId(`idle:view:${session.id}:settings`)
          .setLabel("Settings")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(session.mode === "settings"),
        new ButtonBuilder()
          .setCustomId(`idle:view:${session.id}:leaderboard`)
          .setLabel("Leaderboard")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(session.mode === "leaderboard"),
        new ButtonBuilder()
          .setCustomId(`idle:end:${session.id}`)
          .setLabel("End")
          .setStyle(ButtonStyle.Danger),
      ),
    );
  }

  if (session.mode === "dashboard") {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`idle:collect:${session.id}`)
          .setLabel("Collect")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`idle:refresh:${session.id}`)
          .setLabel("Refresh")
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  }

  if (session.mode === "shop") {
    const shopTabRow = new ActionRowBuilder<ButtonBuilder>();
    availableShopTabs.forEach((tab) => {
      shopTabRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`idle:shop_tab:${session.id}:${tab}`)
          .setLabel(getIdleShopTabLabel(tab))
          .setStyle(getIdleShopTabStyle(tab, session.shopTab === tab))
          .setDisabled(session.shopTab === tab),
      );
    });
    if (shopTabRow.components.length) rows.push(shopTabRow);

    if (session.shopTab === "upgrades") {
      const upgradesNavRow = new ActionRowBuilder<ButtonBuilder>();
      if (pageCount > 1) {
        upgradesNavRow
          .addComponents(
            new ButtonBuilder()
              .setCustomId(`idle:shop_page:${session.id}:prev`)
              .setLabel("Prev Page")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(page <= 0),
          )
          .addComponents(
            new ButtonBuilder()
              .setCustomId(`idle:shop_page:${session.id}:next`)
              .setLabel("Next Page")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(page >= pageCount - 1),
          );
      }

      upgradesNavRow
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`idle:view:${session.id}:dashboard`)
            .setLabel("Dashboard")
            .setStyle(ButtonStyle.Primary),
        )
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`idle:end:${session.id}`)
            .setLabel("End")
            .setStyle(ButtonStyle.Danger),
        );

      rows.push(upgradesNavRow);
    } else if (session.shopTab === "companies") {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          ...(pageCount > 1
            ? [
                new ButtonBuilder()
                  .setCustomId(`idle:shop_page:${session.id}:prev`)
                  .setLabel("Prev Page")
                  .setStyle(ButtonStyle.Secondary)
                  .setDisabled(page <= 0),
                new ButtonBuilder()
                  .setCustomId(`idle:shop_page:${session.id}:next`)
                  .setLabel("Next Page")
                  .setStyle(ButtonStyle.Secondary)
                  .setDisabled(page >= pageCount - 1),
              ]
            : []),
          new ButtonBuilder()
            .setCustomId(`idle:view:${session.id}:dashboard`)
            .setLabel("Dashboard")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`idle:end:${session.id}`)
            .setLabel("End")
            .setStyle(ButtonStyle.Danger),
        ),
      );
    } else if (session.shopTab === "departments") {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          ...(pageCount > 1
            ? [
                new ButtonBuilder()
                  .setCustomId(`idle:shop_page:${session.id}:prev`)
                  .setLabel("Prev Page")
                  .setStyle(ButtonStyle.Secondary)
                  .setDisabled(page <= 0),
                new ButtonBuilder()
                  .setCustomId(`idle:shop_page:${session.id}:next`)
                  .setLabel("Next Page")
                  .setStyle(ButtonStyle.Secondary)
                  .setDisabled(page >= pageCount - 1),
              ]
            : []),
          new ButtonBuilder()
            .setCustomId(`idle:view:${session.id}:dashboard`)
            .setLabel("Dashboard")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`idle:end:${session.id}`)
            .setLabel("End")
            .setStyle(ButtonStyle.Danger),
        ),
      );
    } else if (session.shopTab === "rebirth") {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`idle:rebirth_confirm:${session.id}`)
            .setLabel("Confirm Rebirth")
            .setStyle(ButtonStyle.Success)
            .setDisabled(!state.rebirthRequirement.eligible),
        ),
      );
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`idle:view:${session.id}:dashboard`)
            .setLabel("Dashboard")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`idle:end:${session.id}`)
            .setLabel("End")
            .setStyle(ButtonStyle.Danger),
        ),
      );
    } else if (session.shopTab === "ascend") {
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`idle:ascend_confirm:${session.id}`)
            .setLabel("Confirm Ascend")
            .setStyle(ButtonStyle.Danger)
            .setDisabled(!state.ascendRequirement.eligible),
        ),
      );
      rows.push(
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId(`idle:view:${session.id}:dashboard`)
            .setLabel("Dashboard")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`idle:end:${session.id}`)
            .setLabel("End")
            .setStyle(ButtonStyle.Danger),
        ),
      );
    }
  }

  if (session.mode === "settings") {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`idle:setting:${session.id}:compactNumbers`).setLabel(`Compact ${state.settings.compactNumbers ? "On" : "Off"}`).setStyle(state.settings.compactNumbers ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`idle:setting:${session.id}:confirmResets`).setLabel(`Confirm ${state.settings.confirmResets ? "On" : "Off"}`).setStyle(state.settings.confirmResets ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`idle:setting:${session.id}:showUpgradeDescriptions`).setLabel(`Descriptions ${state.settings.showUpgradeDescriptions ? "On" : "Off"}`).setStyle(state.settings.showUpgradeDescriptions ? ButtonStyle.Primary : ButtonStyle.Secondary),
      ),
    );
  }

  return rows;
}

function buildIdleUpgradeAccessorySections(
  session: IdlePanelSession,
  state: IdlePanelState,
): SectionBuilder[] {
  if (session.mode !== "shop" || session.shopTab !== "upgrades") return [];

  const pageCount = getShopPageCount(state.upgrades.length);
  const page = clampShopPage(session.shopPage, pageCount);
  const upgrades = getUpgradesForPage(state, page);
  const format = (value: number) => formatIdleNumber(value, state.settings.compactNumbers);

  return upgrades.map((upgrade, index) => {
    const position = page * SHOP_PAGE_SIZE + index + 1;
    const lines = [
      `**${position}. ${upgrade.label}**`,
      `Lv ${upgrade.level} | +${format(upgrade.perSecondGain)}/sec | Cost ${format(upgrade.cost)}`,
    ];
    if (state.settings.showUpgradeDescriptions) lines.push(upgrade.description);

    const buttonLabel = upgrade.canAfford
      ? `Buy ${getIdleUpgradeShortLabel(upgrade.key)}`
      : upgrade.cost <= 0
        ? "MAXED"
        : `Need ${format(upgrade.cost)}`;

    const button = new ButtonBuilder()
      .setCustomId(`idle:upgrade:${session.id}:${upgrade.key}`)
      .setLabel(buttonLabel)
      .setStyle(upgrade.canAfford ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!upgrade.canAfford);

    return new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")))
      .setButtonAccessory(button);
  });
}

function buildIdleCompanyAccessorySections(
  session: IdlePanelSession,
  state: IdlePanelState,
): SectionBuilder[] {
  if (session.mode !== "shop" || session.shopTab !== "companies") return [];

  const selectedCompany = getSelectedCompanySnapshot(session, state);
  const selectedPlatoons = state.platoons.filter(
    (platoon) => platoon.companyKey === selectedCompany.key,
  );

  const sections: SectionBuilder[] = [];
  const addSection = (lines: string[], button: ButtonBuilder): void => {
    sections.push(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")))
        .setButtonAccessory(button),
    );
  };

  state.companies.forEach((company) => {
    const selectButton = new ButtonBuilder()
      .setCustomId(`idle:company_select:${session.id}:${company.key}`)
      .setLabel(company.key === selectedCompany.key ? "Selected" : "Select")
      .setStyle(company.key === selectedCompany.key ? ButtonStyle.Primary : ButtonStyle.Secondary)
      .setDisabled(company.key === selectedCompany.key);

    const lines = [
      `**${company.label}**`,
      `${company.focus} | Tier ${company.tier}/${company.maxTier}`,
      company.currentTierName ? `Current: ${company.currentTierName}` : "Current: Not active",
    ];

    addSection(lines, selectButton);
  });

  const tierLines = [
    `**Tier Up ${selectedCompany.label}**`,
    selectedCompany.nextTierName
      ? `Next: ${selectedCompany.nextTierName}`
      : "Next: MAXED",
  ];
  if (selectedCompany.nextTierCost) {
    tierLines.push(
      `Cost: ${getIdleCostLine(selectedCompany.nextTierCost, state.settings.compactNumbers)}`,
    );
  }
  if (selectedCompany.nextTierUnlockRequirement) {
    tierLines.push(`Unlock: ${selectedCompany.nextTierUnlockRequirement}`);
  }

  const tierButton = new ButtonBuilder()
    .setCustomId(`idle:company_tier:${session.id}:${selectedCompany.key}`)
    .setLabel(selectedCompany.nextTierName ? "Tier Up Company" : "Company Maxed")
    .setStyle(ButtonStyle.Success)
    .setDisabled(!selectedCompany.nextTierCost || !selectedCompany.canTierUp);

  addSection(tierLines, tierButton);

  selectedPlatoons.forEach((platoon) => {
    const platoonLines = [
      `**${platoon.label}**`,
      `Lv ${platoon.level}/${platoon.maxLevel}`,
    ];
    if (platoon.nextCost) {
      platoonLines.push(`Next: ${getIdleCostLine(platoon.nextCost, state.settings.compactNumbers)}`);
    } else {
      platoonLines.push("Next: MAXED");
    }
    if (platoon.level === 0 && selectedCompany.tier < platoon.requiredCompanyTier) {
      platoonLines.push(`Requires Company Tier ${platoon.requiredCompanyTier}`);
    }

    const platoonButton = new ButtonBuilder()
      .setCustomId(`idle:platoon_buy:${session.id}:${platoon.key}`)
      .setLabel(`${getIdlePlatoonLabel(platoon.key)} Lv${platoon.level}`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!platoon.nextCost || !platoon.canUpgrade);

    addSection(platoonLines, platoonButton);
  });

  const pageCount = Math.max(1, Math.ceil(sections.length / SHOP_SECTION_PAGE_SIZE));
  const page = clampShopPage(session.shopPage, pageCount);
  const start = page * SHOP_SECTION_PAGE_SIZE;
  return sections.slice(start, start + SHOP_SECTION_PAGE_SIZE);
}

function buildIdleDepartmentAccessorySections(
  session: IdlePanelSession,
  state: IdlePanelState,
): SectionBuilder[] {
  if (session.mode !== "shop" || session.shopTab !== "departments") return [];

  const selectedDepartment = getSelectedDepartmentSnapshot(session, state);
  const sections: SectionBuilder[] = [];
  const addSection = (lines: string[], button: ButtonBuilder): void => {
    sections.push(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")))
        .setButtonAccessory(button),
    );
  };

  state.departments.forEach((department) => {
    const selectButton = new ButtonBuilder()
      .setCustomId(`idle:department_select:${session.id}:${department.key}`)
      .setLabel(department.key === selectedDepartment.key ? "Selected" : "Select")
      .setStyle(
        department.key === selectedDepartment.key ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(department.key === selectedDepartment.key);

    const lines = [
      `**${department.label}**`,
      `Tier ${department.tier}/${department.maxTier}`,
      department.currentTierName ? `Current: ${department.currentTierName}` : "Current: Not established",
    ];

    addSection(lines, selectButton);
  });

  const tierLines = [
    `**Tier Up ${selectedDepartment.key.toUpperCase()}**`,
    selectedDepartment.nextTierName
      ? `Next: ${selectedDepartment.nextTierName}`
      : "Next: MAXED",
  ];
  if (selectedDepartment.nextTierCost) {
    tierLines.push(
      `Cost: ${getIdleCostLine(selectedDepartment.nextTierCost, state.settings.compactNumbers)}`,
    );
  }
  if (selectedDepartment.nextTierUnlockRequirement) {
    tierLines.push(`Unlock: ${selectedDepartment.nextTierUnlockRequirement}`);
  }

  const tierButton = new ButtonBuilder()
    .setCustomId(`idle:department_tier:${session.id}:${selectedDepartment.key}`)
    .setLabel(selectedDepartment.nextTierName ? "Tier Up Department" : "Department Maxed")
    .setStyle(ButtonStyle.Success)
    .setDisabled(!selectedDepartment.nextTierCost || !selectedDepartment.canTierUp);

  addSection(tierLines, tierButton);

  selectedDepartment.subDepartments.forEach((subDepartment) => {
    const subLines = [
      `**${subDepartment.abbreviation}**`,
      `Tier ${subDepartment.tier}/${subDepartment.maxTier}`,
    ];
    if (subDepartment.nextCost) {
      subLines.push(
        `Next: ${getIdleCostLine(subDepartment.nextCost, state.settings.compactNumbers)}`,
      );
    } else {
      subLines.push("Next: MAXED");
    }

    const subButton = new ButtonBuilder()
      .setCustomId(`idle:subdept_buy:${session.id}:${subDepartment.key}`)
      .setLabel(`${getIdleSubDepartmentLabel(subDepartment.key)} T${subDepartment.tier}`)
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!subDepartment.nextCost || !subDepartment.canUpgrade);

    addSection(subLines, subButton);
  });

  const pageCount = Math.max(1, Math.ceil(sections.length / SHOP_SECTION_PAGE_SIZE));
  const page = clampShopPage(session.shopPage, pageCount);
  const start = page * SHOP_SECTION_PAGE_SIZE;
  return sections.slice(start, start + SHOP_SECTION_PAGE_SIZE);
}

export async function buildIdlePanelRender(
  session: IdlePanelSession,
  options: IdlePanelRenderOptions = {},
): Promise<IdlePanelRenderResult> {
  const state =
    options.state ??
    (await buildPanelState(session.guildId, session.playerUserId, options.runtime));
  const pageCount = getShopPageCount(state.upgrades.length);
  session.shopPage = clampShopPage(session.shopPage, pageCount);

  if (!state.companies.find((company) => company.key === session.selectedCompany)) {
    session.selectedCompany = state.companies[0]?.key ?? "spades";
  }
  if (!state.departments.find((department) => department.key === session.selectedDepartment)) {
    session.selectedDepartment = state.departments[0]?.key ?? "doe";
  }
  normalizeIdleShopTabForState(session, state);
  if (session.mode === "shop") {
    const pageCount = getIdleShopTabPageCount(session, state);
    session.shopPage = clampShopPage(session.shopPage, pageCount);
  }

  let content: string;
  if (session.mode === "shop") {
    content = buildIdleShopContent(session, state, options.notice);
  } else if (session.mode === "settings") {
    content = buildIdleSettingsContent(state, options.notice);
  } else if (session.mode === "leaderboard") {
    content = await buildIdleLeaderboardContent(
      session.guildId,
      options.guildName ?? "Server",
      state,
      options.notice,
    );
  } else {
    content = buildIdleDashboardContent(session.playerUserId, state, options.notice);
  }

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# Idle Operations V2\n-# Operator: <@${session.playerUserId}> | Net Worth: ${formatIdleNumber(
          state.netWorth,
          state.settings.compactNumbers,
        )}`,
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(content));

  const accessorySections = [
    ...buildIdleUpgradeAccessorySections(session, state),
    ...buildIdleCompanyAccessorySections(session, state),
    ...buildIdleDepartmentAccessorySections(session, state),
  ];
  accessorySections.forEach((section, index) => {
    container.addSectionComponents(section);
    if (index < accessorySections.length - 1) {
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
    }
  });

  buildIdlePanelComponents(session, state).forEach((row) => {
    container.addActionRowComponents(row);
  });

  return {
    components: [container],
  };
}
