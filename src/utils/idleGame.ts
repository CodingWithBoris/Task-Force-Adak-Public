import IdleGameProfileModel, {
  IIdleGameProfile,
} from "../base/schemas/IdleGameProfile";
import RosterEntryModel from "../base/schemas/RosterEntry";
import UserStatsModel from "../base/schemas/UserStats";
import { canonicalizeRank } from "./ranks";

export type IdleSettingKey =
  | "compactNumbers"
  | "confirmResets"
  | "showUpgradeDescriptions";

export interface IdleSettings {
  compactNumbers: boolean;
  confirmResets: boolean;
  showUpgradeDescriptions: boolean;
}

export type IdleResourceKey =
  | "credits"
  | "manpower"
  | "supplies"
  | "intel"
  | "fuel"
  | "morale";

export interface IdleResourceCost {
  credits?: number;
  manpower?: number;
  supplies?: number;
  intel?: number;
  fuel?: number;
  morale?: number;
}

export interface IdleResourceSnapshot {
  credits: number;
  manpower: number;
  supplies: number;
  intel: number;
  fuel: number;
  morale: number;
}

export interface IdleStatsSnapshot {
  messageAllTime: number;
  voiceSecondsAllTime: number;
  eventAllTime: number;
}

export interface IdleRuntimeContext {
  guildPremiumTier?: number;
  guildBoostCount?: number;
  isServerBooster?: boolean;
}

export interface IdleServerBonusSnapshot {
  messageBonus: number;
  voiceBonus: number;
  eventBonus: number;
  serverBoostBonus: number;
  hasServerBoostBonus: boolean;
  premiumTier: number;
  premiumSubscriptions: number;
  multiplier: number;
}

export interface IdleRankBonusSnapshot {
  rank: string;
  label: string;
  bonus: number;
  multiplier: number;
}

export type IdleUpgradeKey =
  | "command_grid"
  | "training_pipeline"
  | "intel_fusion"
  | "supply_broker"
  | "fuel_contracts"
  | "morale_ops"
  | "signal_encryption"
  | "drone_control"
  | "procurement_hub"
  | "war_chest";

export interface IdleUpgradeSnapshot {
  key: IdleUpgradeKey;
  label: string;
  shortLabel: string;
  description: string;
  level: number;
  cost: number;
  perSecondGain: number;
  canAfford: boolean;
}

export interface IdleEconomySnapshot {
  creditsPerSecond: number;
  manpowerPerSecond: number;
  suppliesPerSecond: number;
  intelPerSecond: number;
  fuelPerSecond: number;
  moralePerSecond: number;
  operationSuccessRate: number;
  offensivePower: number;
  globalCostMultiplier: number;
  timerMultiplier: number;
  manpowerLossMultiplier: number;
  offlineCapSeconds: number;
  eventRollChance: number;
}

export interface IdlePrestigeSnapshot {
  rebirths: number;
  ascensions: number;
  ascensionShards: number;
  rebirthMultiplier: number;
  ascensionMultiplier: number;
  shardMultiplier: number;
  multiplier: number;
}

export interface IdleRebirthRequirement {
  requiredNetWorth: number;
  currentNetWorth: number;
  eligible: boolean;
}

export interface IdleAscendRequirement {
  requiredNetWorth: number;
  requiredRebirths: number;
  currentNetWorth: number;
  currentRebirths: number;
  eligible: boolean;
}

export interface IdleActionResult {
  ok: boolean;
  error?: string;
}

export interface IdleAccrualResult {
  gained: number;
  elapsedSeconds: number;
  resourcesGained: IdleResourceSnapshot;
}

export interface IdleLeaderboardEntry {
  userId: string;
  netWorth: number;
  rebirths: number;
  ascensions: number;
}

export type IdleCompanyKey = "spades" | "diamonds" | "clubs" | "hearts";

export type IdlePlatoonKey =
  | "spades_rifle"
  | "spades_heavy"
  | "spades_sniper"
  | "diamonds_recon"
  | "diamonds_sabotage"
  | "diamonds_raid"
  | "clubs_transport"
  | "clubs_medevac"
  | "clubs_gunship"
  | "hearts_medic"
  | "hearts_logistics"
  | "hearts_rto";

export type IdleDepartmentKey = "doe" | "dot" | "doi" | "dorge";

export type IdleSubDepartmentKey =
  | "doe_sdolo"
  | "doe_sdoode"
  | "doe_sdoa"
  | "dot_bct"
  | "dot_ait"
  | "dot_tl"
  | "doi_sdoia"
  | "doi_sdoea"
  | "doi_sdofa"
  | "dorge_sdout"
  | "dorge_sdort"
  | "dorge_sdom";

export interface IdleCompanyTierSnapshot {
  tier: number;
  name: string;
  description: string;
  unlocked: boolean;
}

export interface IdleCompanySnapshot {
  key: IdleCompanyKey;
  label: string;
  focus: string;
  tier: number;
  maxTier: number;
  hqElementActive: boolean;
  buffs: string[];
  currentTierName?: string;
  nextTierName?: string;
  nextTierDescription?: string;
  nextTierCost?: IdleResourceCost;
  nextTierUnlockRequirement?: string;
  canTierUp: boolean;
  tiers: IdleCompanyTierSnapshot[];
}

export interface IdlePlatoonSnapshot {
  key: IdlePlatoonKey;
  companyKey: IdleCompanyKey;
  label: string;
  description: string;
  level: number;
  maxLevel: number;
  requiredCompanyTier: number;
  nextCost?: IdleResourceCost;
  canUpgrade: boolean;
}

export interface IdleSubDepartmentSnapshot {
  key: IdleSubDepartmentKey;
  departmentKey: IdleDepartmentKey;
  label: string;
  abbreviation: string;
  description: string;
  tier: number;
  maxTier: number;
  nextCost?: IdleResourceCost;
  canUpgrade: boolean;
}

export interface IdleDepartmentSnapshot {
  key: IdleDepartmentKey;
  label: string;
  tier: number;
  maxTier: number;
  currentTierName?: string;
  buffs: string[];
  nextTierName?: string;
  nextTierDescription?: string;
  nextTierCost?: IdleResourceCost;
  nextTierUnlockRequirement?: string;
  canTierUp: boolean;
  subDepartments: IdleSubDepartmentSnapshot[];
}

export interface IdleEventSnapshot {
  key: string;
  label: string;
  description: string;
  endsAt: Date;
  endsInSeconds: number;
  advantage?: string;
}

interface IdleCompanyTierDefinition {
  name: string;
  description: string;
  cost: IdleResourceCost;
  buffs: string[];
  effects: IdleEffectVector;
}

interface IdleCompanyDefinition {
  key: IdleCompanyKey;
  label: string;
  focus: string;
  tiers: IdleCompanyTierDefinition[];
  platoons: IdlePlatoonKey[];
}

interface IdlePlatoonDefinition {
  key: IdlePlatoonKey;
  companyKey: IdleCompanyKey;
  label: string;
  description: string;
  requiredCompanyTier: number;
  maxLevel: number;
  baseCost: IdleResourceCost;
  growth: number;
  effectsPerLevel: IdleEffectVector;
}

interface IdleDepartmentTierDefinition {
  name: string;
  description: string;
  cost: IdleResourceCost;
  buffs: string[];
  effects: IdleEffectVector;
}

interface IdleSubDepartmentDefinition {
  key: IdleSubDepartmentKey;
  departmentKey: IdleDepartmentKey;
  label: string;
  abbreviation: string;
  description: string;
  maxTier: number;
  baseCost: IdleResourceCost;
  growth: number;
  effectsPerTier: IdleEffectVector;
}

interface IdleDepartmentDefinition {
  key: IdleDepartmentKey;
  label: string;
  tiers: IdleDepartmentTierDefinition[];
  subDepartments: IdleSubDepartmentKey[];
}

interface IdleUpgradeDefinition {
  key: IdleUpgradeKey;
  label: string;
  shortLabel: string;
  description: string;
  baseCost: number;
  growth: number;
  maxLevel: number;
  perSecondGain: number;
  effectPerLevel: IdleEffectVector;
}

interface IdleEffectVector {
  creditsPerSecond?: number;
  manpowerPerSecond?: number;
  suppliesPerSecond?: number;
  intelPerSecond?: number;
  fuelPerSecond?: number;
  moralePerSecond?: number;
  offensivePower?: number;
  successRate?: number;
  timerMultiplier?: number;
  globalCostMultiplier?: number;
  manpowerLossMultiplier?: number;
  offlineCapSeconds?: number;
  creditsMultiplier?: number;
  manpowerMultiplier?: number;
  suppliesMultiplier?: number;
  intelMultiplier?: number;
  fuelMultiplier?: number;
  moraleMultiplier?: number;
  eventRollChance?: number;
  eventRewardMultiplier?: number;
}

interface IdleEffectAccumulator {
  creditsPerSecond: number;
  manpowerPerSecond: number;
  suppliesPerSecond: number;
  intelPerSecond: number;
  fuelPerSecond: number;
  moralePerSecond: number;
  offensivePower: number;
  successRate: number;
  timerMultiplier: number;
  globalCostMultiplier: number;
  manpowerLossMultiplier: number;
  offlineCapSeconds: number;
  creditsMultiplier: number;
  manpowerMultiplier: number;
  suppliesMultiplier: number;
  intelMultiplier: number;
  fuelMultiplier: number;
  moraleMultiplier: number;
  eventRollChance: number;
  eventRewardMultiplier: number;
}

interface IdleEventDefinition {
  key: string;
  label: string;
  description: string;
  durationSeconds: number;
  weight: number;
  baseEffects: IdleEffectVector;
  advantageResolver: (profile: IIdleGameProfile) => string | undefined;
  requirement?: (profile: IIdleGameProfile) => boolean;
}

interface IdleProgressionGate {
  requiredRebirths: number;
  requiredAscensions: number;
}

const STARTER_STATE: IdleResourceSnapshot = {
  credits: 500,
  manpower: 25,
  supplies: 25,
  intel: 15,
  fuel: 15,
  morale: 0,
};

const RESOURCE_KEYS: IdleResourceKey[] = [
  "credits",
  "manpower",
  "supplies",
  "intel",
  "fuel",
  "morale",
];

const COMPANY_KEYS: IdleCompanyKey[] = ["spades", "diamonds", "clubs", "hearts"];
const DEPARTMENT_KEYS: IdleDepartmentKey[] = ["doe", "dot", "doi", "dorge"];
const BASE_OFFLINE_CAP_SECONDS = 4 * 60 * 60;
const EVENT_ROLL_INTERVAL_SECONDS = 20 * 60;
const EVENT_BASE_ROLL_CHANCE = 0.02;
const EVENT_MAX_ROLL_CHANCE = 0.22;
const EVENT_SUCCESS_RATE_WEIGHT = 0.015;
const EVENT_OFFLINE_CAP_WEIGHT = 1 / 900000;
const EVENT_BONUS_ROLL_WEIGHT = 0.35;
const COMPANY_TIER_UNLOCK_GATES: IdleProgressionGate[] = [
  { requiredRebirths: 1, requiredAscensions: 1 },
  { requiredRebirths: 3, requiredAscensions: 1 },
  { requiredRebirths: 6, requiredAscensions: 2 },
  { requiredRebirths: 10, requiredAscensions: 3 },
  { requiredRebirths: 14, requiredAscensions: 4 },
];
const DEPARTMENT_TIER_UNLOCK_GATES: IdleProgressionGate[] = [
  { requiredRebirths: 2, requiredAscensions: 1 },
  { requiredRebirths: 5, requiredAscensions: 2 },
  { requiredRebirths: 8, requiredAscensions: 3 },
  { requiredRebirths: 11, requiredAscensions: 4 },
];

const IDLE_UPGRADES: Record<IdleUpgradeKey, IdleUpgradeDefinition> = {
  command_grid: {
    key: "command_grid",
    label: "Command Grid",
    shortLabel: "Grid",
    description: "Raises command throughput.",
    baseCost: 140,
    growth: 1.18,
    maxLevel: 120,
    perSecondGain: 14,
    effectPerLevel: { creditsPerSecond: 14, offensivePower: 0.006, creditsMultiplier: 0.0015 },
  },
  training_pipeline: {
    key: "training_pipeline",
    label: "Training Pipeline",
    shortLabel: "Train",
    description: "Better recruit output and success.",
    baseCost: 180,
    growth: 1.185,
    maxLevel: 90,
    perSecondGain: 10,
    effectPerLevel: {
      creditsPerSecond: 10,
      manpowerPerSecond: 0.35,
      successRate: 0.0032,
      manpowerMultiplier: 0.002,
    },
  },
  intel_fusion: {
    key: "intel_fusion",
    label: "Intel Fusion Cell",
    shortLabel: "Intel",
    description: "More intel and target quality.",
    baseCost: 220,
    growth: 1.19,
    maxLevel: 100,
    perSecondGain: 9.5,
    effectPerLevel: {
      creditsPerSecond: 9.5,
      intelPerSecond: 0.45,
      successRate: 0.0024,
      eventRewardMultiplier: 0.0012,
    },
  },
  supply_broker: {
    key: "supply_broker",
    label: "Supply Broker",
    shortLabel: "Supply",
    description: "Stronger supply chain.",
    baseCost: 200,
    growth: 1.18,
    maxLevel: 100,
    perSecondGain: 9,
    effectPerLevel: {
      creditsPerSecond: 9,
      suppliesPerSecond: 0.52,
      globalCostMultiplier: 0.9982,
      suppliesMultiplier: 0.003,
    },
  },
  fuel_contracts: {
    key: "fuel_contracts",
    label: "Fuel Contracts",
    shortLabel: "Fuel",
    description: "Fuel lanes and convoy speed.",
    baseCost: 190,
    growth: 1.18,
    maxLevel: 100,
    perSecondGain: 8.5,
    effectPerLevel: {
      creditsPerSecond: 8.5,
      fuelPerSecond: 0.48,
      timerMultiplier: 0.9985,
      fuelMultiplier: 0.0028,
    },
  },
  morale_ops: {
    key: "morale_ops",
    label: "Morale Operations",
    shortLabel: "Morale",
    description: "Morale improves all output.",
    baseCost: 250,
    growth: 1.195,
    maxLevel: 80,
    perSecondGain: 7.2,
    effectPerLevel: {
      creditsPerSecond: 7.2,
      moralePerSecond: 0.3,
      creditsMultiplier: 0.006,
      suppliesMultiplier: 0.004,
      manpowerMultiplier: 0.004,
      intelMultiplier: 0.004,
      fuelMultiplier: 0.004,
      moraleMultiplier: 0.003,
    },
  },
  signal_encryption: {
    key: "signal_encryption",
    label: "Signal Encryption",
    shortLabel: "Encrypt",
    description: "Lower failure and losses.",
    baseCost: 240,
    growth: 1.19,
    maxLevel: 80,
    perSecondGain: 7.5,
    effectPerLevel: {
      creditsPerSecond: 7.5,
      successRate: 0.0045,
      manpowerLossMultiplier: 0.9965,
      creditsMultiplier: 0.0022,
    },
  },
  drone_control: {
    key: "drone_control",
    label: "Drone Control Wing",
    shortLabel: "Drone",
    description: "Autonomous strike support.",
    baseCost: 320,
    growth: 1.205,
    maxLevel: 70,
    perSecondGain: 22,
    effectPerLevel: {
      creditsPerSecond: 22,
      offensivePower: 0.015,
      eventRewardMultiplier: 0.006,
      creditsMultiplier: 0.0035,
    },
  },
  procurement_hub: {
    key: "procurement_hub",
    label: "Procurement Hub",
    shortLabel: "Hub",
    description: "Cheaper global spending.",
    baseCost: 280,
    growth: 1.195,
    maxLevel: 90,
    perSecondGain: 11,
    effectPerLevel: {
      creditsPerSecond: 11,
      globalCostMultiplier: 0.9968,
      suppliesPerSecond: 0.25,
      creditsMultiplier: 0.0024,
    },
  },
  war_chest: {
    key: "war_chest",
    label: "War Chest",
    shortLabel: "Chest",
    description: "Direct reserve income.",
    baseCost: 400,
    growth: 1.21,
    maxLevel: 80,
    perSecondGain: 30,
    effectPerLevel: {
      creditsPerSecond: 30,
      creditsMultiplier: 0.012,
      eventRewardMultiplier: 0.0025,
      offensivePower: 0.004,
    },
  },
};

const COMPANY_DEFINITIONS: Record<IdleCompanyKey, IdleCompanyDefinition> = {
  spades: {
    key: "spades",
    label: "SPADES",
    focus: "Infantry | Offensive power",
    platoons: ["spades_rifle", "spades_heavy", "spades_sniper"],
    tiers: [
      {
        name: "Standard Issue",
        description: "M4A1 doctrine, slight success increase.",
        cost: { manpower: 85, supplies: 110, intel: 30 },
        buffs: ["Unlock basic rifles.", "Slight success gain."],
        effects: { offensivePower: 0.12, successRate: 0.03, creditsMultiplier: 0.05 },
      },
      {
        name: "Heavy Weapons",
        description: "Strykers and armored humvees.",
        cost: { manpower: 130, supplies: 165, fuel: 90, intel: 45 },
        buffs: ["Heavy assets online.", "Lower failed-op troop losses."],
        effects: { offensivePower: 0.24, manpowerLossMultiplier: 0.9, creditsMultiplier: 0.06 },
      },
      {
        name: "Duo NVGs",
        description: "Night operations run while offline.",
        cost: { manpower: 180, supplies: 210, fuel: 135, intel: 70 },
        buffs: ["Night ops enabled.", "Big offensive spike."],
        effects: { offensivePower: 0.26, offlineCapSeconds: 30 * 60, creditsMultiplier: 0.08 },
      },
      {
        name: "Breaching Doctrine",
        description: "Spades assist Diamonds ops.",
        cost: { manpower: 235, supplies: 260, fuel: 165, intel: 120 },
        buffs: ["Cross-company support."],
        effects: { offensivePower: 0.18, successRate: 0.04, creditsMultiplier: 0.1 },
      },
      {
        name: "Full Assault Protocol",
        description: "Unlock Full Assault op tier.",
        cost: { manpower: 300, supplies: 340, fuel: 220, intel: 180, morale: 120 },
        buffs: ["Full Assault unlocked."],
        effects: { offensivePower: 0.35, successRate: 0.05, timerMultiplier: 0.92, creditsMultiplier: 0.15 },
      },
    ],
  },
  diamonds: {
    key: "diamonds",
    label: "DIAMONDS",
    focus: "Special Forces | Intel and success",
    platoons: ["diamonds_recon", "diamonds_sabotage", "diamonds_raid"],
    tiers: [
      {
        name: "Selection Complete",
        description: "Boost intel/sec.",
        cost: { intel: 55, supplies: 80, manpower: 65 },
        buffs: ["Intel generation up."],
        effects: { intelPerSecond: 0.55, successRate: 0.02 },
      },
      {
        name: "Stealth Insertion",
        description: "Lower failure chance.",
        cost: { intel: 95, supplies: 110, fuel: 80, manpower: 85 },
        buffs: ["Failure chance reduced."],
        effects: { successRate: 0.06, manpowerLossMultiplier: 0.92 },
      },
      {
        name: "Target Designation",
        description: "Marks for Spades, boosting offense.",
        cost: { intel: 145, supplies: 145, fuel: 110, manpower: 100 },
        buffs: ["Global offense boost."],
        effects: { offensivePower: 0.22, creditsMultiplier: 0.08, intelPerSecond: 0.45 },
      },
      {
        name: "Sabotage Teams",
        description: "Zone assaults cost less supplies/fuel.",
        cost: { intel: 210, supplies: 185, fuel: 130, manpower: 125 },
        buffs: ["Assault cost reduction."],
        effects: { globalCostMultiplier: 0.9, creditsMultiplier: 0.06 },
      },
      {
        name: "Black Site Access",
        description: "Unlock secret high-reward operation.",
        cost: { intel: 300, supplies: 220, fuel: 170, manpower: 155, morale: 80 },
        buffs: ["Rare bonus operations unlocked."],
        effects: { eventRollChance: 0.06, eventRewardMultiplier: 0.22, creditsMultiplier: 0.1 },
      },
    ],
  },
  clubs: {
    key: "clubs",
    label: "CLUBS",
    focus: "Aviation | Speed and logistics",
    platoons: ["clubs_transport", "clubs_medevac", "clubs_gunship"],
    tiers: [
      {
        name: "Rotary Online",
        description: "Heli transport, timer -20%.",
        cost: { fuel: 90, supplies: 100, manpower: 60 },
        buffs: ["Operation timers reduced."],
        effects: { timerMultiplier: 0.8, creditsMultiplier: 0.04 },
      },
      {
        name: "Convoy Routes",
        description: "Fuel regeneration increased.",
        cost: { fuel: 130, supplies: 125, manpower: 90, intel: 35 },
        buffs: ["Fuel regen up."],
        effects: { fuelPerSecond: 0.5, timerMultiplier: 0.96 },
      },
      {
        name: "MEDEVAC Active",
        description: "Recover part of failed-op losses.",
        cost: { fuel: 165, supplies: 150, manpower: 120, intel: 70 },
        buffs: ["Automatic manpower recovery."],
        effects: { manpowerLossMultiplier: 0.86, manpowerPerSecond: 0.2 },
      },
      {
        name: "Air Superiority",
        description: "Zone success bonus.",
        cost: { fuel: 220, supplies: 185, manpower: 150, intel: 100 },
        buffs: ["Operations gain success bonus."],
        effects: { successRate: 0.05, offensivePower: 0.12, creditsMultiplier: 0.08 },
      },
      {
        name: "Rapid Extraction",
        description: "Operation timers cut in half.",
        cost: { fuel: 290, supplies: 240, manpower: 190, intel: 140, morale: 75 },
        buffs: ["Huge speed increase."],
        effects: { timerMultiplier: 0.5, creditsMultiplier: 0.14 },
      },
    ],
  },
  hearts: {
    key: "hearts",
    label: "HEARTS",
    focus: "Support | Resource efficiency",
    platoons: ["hearts_medic", "hearts_logistics", "hearts_rto"],
    tiers: [
      {
        name: "Field Medics",
        description: "Reduce manpower losses.",
        cost: { supplies: 90, manpower: 75, intel: 20 },
        buffs: ["Global manpower loss reduced."],
        effects: { manpowerLossMultiplier: 0.9, manpowerPerSecond: 0.1 },
      },
      {
        name: "Logistics Chain",
        description: "Supplies/sec increase.",
        cost: { supplies: 135, manpower: 100, intel: 35, fuel: 50 },
        buffs: ["Supplies generation increased."],
        effects: { suppliesPerSecond: 0.6, creditsMultiplier: 0.04 },
      },
      {
        name: "RTO Network",
        description: "Boost intel from comms.",
        cost: { supplies: 185, manpower: 130, intel: 70, fuel: 85 },
        buffs: ["Intel generation boosted."],
        effects: { intelMultiplier: 0.18, intelPerSecond: 0.35 },
      },
      {
        name: "Forward Aid Station",
        description: "Passive manpower heal/recruit.",
        cost: { supplies: 230, manpower: 170, intel: 105, fuel: 120 },
        buffs: ["Manpower recovery over time."],
        effects: { manpowerPerSecond: 0.45, manpowerMultiplier: 0.12, moralePerSecond: 0.18 },
      },
      {
        name: "Full Sustainment",
        description: "Global costs -15% + small refund.",
        cost: { supplies: 300, manpower: 210, intel: 150, fuel: 170, morale: 110 },
        buffs: ["All costs reduced by 15%."],
        effects: { globalCostMultiplier: 0.85, creditsMultiplier: 0.08 },
      },
    ],
  },
};

const PLATOON_DEFINITIONS: Record<IdlePlatoonKey, IdlePlatoonDefinition> = {
  spades_rifle: {
    key: "spades_rifle",
    companyKey: "spades",
    label: "Rifle Platoon",
    description: "+offense, +success",
    requiredCompanyTier: 1,
    maxLevel: 25,
    baseCost: { manpower: 45, supplies: 50 },
    growth: 1.17,
    effectsPerLevel: { offensivePower: 0.02, successRate: 0.003, creditsMultiplier: 0.004 },
  },
  spades_heavy: {
    key: "spades_heavy",
    companyKey: "spades",
    label: "Heavy Weapons Platoon",
    description: "Lower assault cost, lower losses",
    requiredCompanyTier: 2,
    maxLevel: 20,
    baseCost: { manpower: 70, supplies: 80, fuel: 35 },
    growth: 1.19,
    effectsPerLevel: { offensivePower: 0.03, globalCostMultiplier: 0.995, manpowerLossMultiplier: 0.997 },
  },
  spades_sniper: {
    key: "spades_sniper",
    companyKey: "spades",
    label: "Sniper Platoon",
    description: "Diamond synergy, +intel",
    requiredCompanyTier: 3,
    maxLevel: 18,
    baseCost: { manpower: 80, supplies: 70, intel: 40 },
    growth: 1.2,
    effectsPerLevel: { intelPerSecond: 0.1, successRate: 0.0025, offensivePower: 0.012 },
  },
  diamonds_recon: {
    key: "diamonds_recon",
    companyKey: "diamonds",
    label: "Recon Team",
    description: "+intel/sec",
    requiredCompanyTier: 1,
    maxLevel: 25,
    baseCost: { intel: 40, manpower: 35 },
    growth: 1.16,
    effectsPerLevel: { intelPerSecond: 0.18, successRate: 0.002 },
  },
  diamonds_sabotage: {
    key: "diamonds_sabotage",
    companyKey: "diamonds",
    label: "Sabotage Cell",
    description: "Faster zone capture, lower cost",
    requiredCompanyTier: 2,
    maxLevel: 20,
    baseCost: { intel: 65, manpower: 55, fuel: 25 },
    growth: 1.18,
    effectsPerLevel: { globalCostMultiplier: 0.994, creditsMultiplier: 0.006 },
  },
  diamonds_raid: {
    key: "diamonds_raid",
    companyKey: "diamonds",
    label: "Raid Squad",
    description: "Fast high-reward risky op",
    requiredCompanyTier: 3,
    maxLevel: 18,
    baseCost: { intel: 90, manpower: 70, fuel: 40 },
    growth: 1.2,
    effectsPerLevel: { creditsPerSecond: 0.9, eventRewardMultiplier: 0.01, successRate: 0.001 },
  },
  clubs_transport: {
    key: "clubs_transport",
    companyKey: "clubs",
    label: "Transport Squadron",
    description: "Reduce op timers",
    requiredCompanyTier: 1,
    maxLevel: 25,
    baseCost: { fuel: 50, supplies: 45 },
    growth: 1.17,
    effectsPerLevel: { timerMultiplier: 0.996, creditsMultiplier: 0.004 },
  },
  clubs_medevac: {
    key: "clubs_medevac",
    companyKey: "clubs",
    label: "MEDEVAC Unit",
    description: "Recover manpower on failures",
    requiredCompanyTier: 2,
    maxLevel: 20,
    baseCost: { fuel: 70, supplies: 60, manpower: 35 },
    growth: 1.19,
    effectsPerLevel: { manpowerLossMultiplier: 0.995, manpowerPerSecond: 0.08 },
  },
  clubs_gunship: {
    key: "clubs_gunship",
    companyKey: "clubs",
    label: "Gunship Crew",
    description: "Random air support success boost",
    requiredCompanyTier: 3,
    maxLevel: 18,
    baseCost: { fuel: 100, supplies: 80, manpower: 55 },
    growth: 1.22,
    effectsPerLevel: { offensivePower: 0.015, successRate: 0.0025, creditsMultiplier: 0.007 },
  },
  hearts_medic: {
    key: "hearts_medic",
    companyKey: "hearts",
    label: "Medic Corps",
    description: "Reduce manpower loss",
    requiredCompanyTier: 1,
    maxLevel: 25,
    baseCost: { supplies: 45, manpower: 40 },
    growth: 1.16,
    effectsPerLevel: { manpowerLossMultiplier: 0.995, manpowerPerSecond: 0.06 },
  },
  hearts_logistics: {
    key: "hearts_logistics",
    companyKey: "hearts",
    label: "Logistics Team",
    description: "+supplies/sec",
    requiredCompanyTier: 2,
    maxLevel: 20,
    baseCost: { supplies: 70, manpower: 50, fuel: 20 },
    growth: 1.18,
    effectsPerLevel: { suppliesPerSecond: 0.16, globalCostMultiplier: 0.996 },
  },
  hearts_rto: {
    key: "hearts_rto",
    companyKey: "hearts",
    label: "RTO Unit",
    description: "Department bonuses accelerate",
    requiredCompanyTier: 3,
    maxLevel: 18,
    baseCost: { supplies: 80, manpower: 60, intel: 35 },
    growth: 1.2,
    effectsPerLevel: { intelPerSecond: 0.08, moralePerSecond: 0.06, eventRollChance: 0.002 },
  },
};

const DEPARTMENT_DEFINITIONS: Record<IdleDepartmentKey, IdleDepartmentDefinition> = {
  doe: {
    key: "doe",
    label: "Department of Entertainment (DoE)",
    tiers: [
      {
        name: "Base Purchase",
        description: "Unlock Morale resource and small global generation boost.",
        cost: { intel: 90, supplies: 95 },
        buffs: ["Morale unlocked.", "Global generation buff."],
        effects: { moralePerSecond: 0.22, moraleMultiplier: 0.08, creditsMultiplier: 0.03 },
      },
      {
        name: "Tier 1",
        description: "Lore operations reward boost.",
        cost: { intel: 125, supplies: 115, morale: 40 },
        buffs: ["Lore operations bonus."],
        effects: { creditsMultiplier: 0.05, eventRewardMultiplier: 0.05 },
      },
      {
        name: "Tier 2",
        description: "Cross-faction events provide passive Intel.",
        cost: { intel: 170, supplies: 145, morale: 75 },
        buffs: ["Passive Intel trickle."],
        effects: { intelPerSecond: 0.28, eventRollChance: 0.02 },
      },
      {
        name: "Tier 3",
        description: "Approved operations gain stronger multipliers.",
        cost: { intel: 220, supplies: 190, morale: 110 },
        buffs: ["Approved operations multiplier."],
        effects: { creditsMultiplier: 0.08, suppliesMultiplier: 0.06, manpowerMultiplier: 0.06 },
      },
    ],
    subDepartments: ["doe_sdolo", "doe_sdoode", "doe_sdoa"],
  },
  dot: {
    key: "dot",
    label: "Department of Training (DoT)",
    tiers: [
      {
        name: "Base Purchase",
        description: "Global failure chance reduction.",
        cost: { intel: 85, supplies: 115 },
        buffs: ["Failure chance down."],
        effects: { successRate: 0.03, manpowerLossMultiplier: 0.96 },
      },
      {
        name: "Tier 1",
        description: "Recruits arrive pre-trained.",
        cost: { intel: 120, supplies: 145, manpower: 60 },
        buffs: ["Losses reduced."],
        effects: { manpowerPerSecond: 0.2, manpowerLossMultiplier: 0.94 },
      },
      {
        name: "Tier 2",
        description: "Specialization training for Spades/Diamonds.",
        cost: { intel: 165, supplies: 180, manpower: 80 },
        buffs: ["Specialization boost."],
        effects: { offensivePower: 0.1, successRate: 0.03 },
      },
      {
        name: "Tier 3",
        description: "NCO pipeline speeds tempo.",
        cost: { intel: 210, supplies: 210, manpower: 100, morale: 50 },
        buffs: ["Timer reduction and reward gain."],
        effects: { timerMultiplier: 0.95, creditsMultiplier: 0.08 },
      },
    ],
    subDepartments: ["dot_bct", "dot_ait", "dot_tl"],
  },
  doi: {
    key: "doi",
    label: "Department of Investigation (DoI)",
    tiers: [
      {
        name: "Base Purchase",
        description: "Threat suppression baseline.",
        cost: { intel: 110, supplies: 90 },
        buffs: ["Stability improved."],
        effects: { successRate: 0.02, manpowerLossMultiplier: 0.95, eventRollChance: 0.015 },
      },
      {
        name: "Tier 1",
        description: "Internal affairs reduce critical failures.",
        cost: { intel: 150, supplies: 125, fuel: 50 },
        buffs: ["Stability bonus."],
        effects: { successRate: 0.03, manpowerLossMultiplier: 0.92 },
      },
      {
        name: "Tier 2",
        description: "External ops reduce assault costs.",
        cost: { intel: 210, supplies: 150, fuel: 90 },
        buffs: ["Assault cost discount."],
        effects: { globalCostMultiplier: 0.92, intelPerSecond: 0.22 },
      },
      {
        name: "Tier 3",
        description: "Diplomatic channels trigger allied support.",
        cost: { intel: 260, supplies: 195, fuel: 120, morale: 60 },
        buffs: ["Allied support frequency up."],
        effects: { eventRollChance: 0.05, eventRewardMultiplier: 0.12 },
      },
    ],
    subDepartments: ["doi_sdoia", "doi_sdoea", "doi_sdofa"],
  },
  dorge: {
    key: "dorge",
    label: "Department of RGE (DoRGE)",
    tiers: [
      {
        name: "Base Purchase",
        description: "Zone development for passive bonuses.",
        cost: { intel: 95, supplies: 120, fuel: 55 },
        buffs: ["Zone development enabled."],
        effects: { suppliesPerSecond: 0.2, fuelPerSecond: 0.16, creditsMultiplier: 0.03 },
      },
      {
        name: "Tier 1",
        description: "Urban structures improve retention.",
        cost: { intel: 135, supplies: 165, fuel: 95 },
        buffs: ["Urban zone bonus."],
        effects: { successRate: 0.02, suppliesMultiplier: 0.05, creditsMultiplier: 0.04 },
      },
      {
        name: "Tier 2",
        description: "Rural routes generate terrain caches.",
        cost: { intel: 180, supplies: 205, fuel: 125 },
        buffs: ["Rural route cache bonus."],
        effects: { intelPerSecond: 0.2, fuelPerSecond: 0.2, eventRewardMultiplier: 0.06 },
      },
      {
        name: "Tier 3",
        description: "Full asset suite grants global passive value.",
        cost: { intel: 235, supplies: 250, fuel: 165, manpower: 80 },
        buffs: ["All-zone infrastructure bonus."],
        effects: { creditsMultiplier: 0.08, suppliesMultiplier: 0.06, fuelMultiplier: 0.06 },
      },
    ],
    subDepartments: ["dorge_sdout", "dorge_sdort", "dorge_sdom"],
  },
};

const SUB_DEPARTMENT_DEFINITIONS: Record<IdleSubDepartmentKey, IdleSubDepartmentDefinition> = {
  doe_sdolo: {
    key: "doe_sdolo",
    departmentKey: "doe",
    label: "Sub-Department of Lore/Operations",
    abbreviation: "SDoLO",
    description: "Lore events and reward spikes.",
    maxTier: 3,
    baseCost: { morale: 45, intel: 45 },
    growth: 1.34,
    effectsPerTier: { creditsMultiplier: 0.035, eventRewardMultiplier: 0.04 },
  },
  doe_sdoode: {
    key: "doe_sdoode",
    departmentKey: "doe",
    label: "Sub-Department of Off-Duty Entertainment",
    abbreviation: "SDoODE",
    description: "Morale acceleration and offline retention.",
    maxTier: 3,
    baseCost: { morale: 55 },
    growth: 1.36,
    effectsPerTier: { moralePerSecond: 0.22, offlineCapSeconds: 40 * 60, eventRollChance: 0.01 },
  },
  doe_sdoa: {
    key: "doe_sdoa",
    departmentKey: "doe",
    label: "Sub-Department of Advertisement",
    abbreviation: "SDoA",
    description: "Recruitment growth.",
    maxTier: 3,
    baseCost: { morale: 40, manpower: 65 },
    growth: 1.33,
    effectsPerTier: { manpowerPerSecond: 0.24, manpowerMultiplier: 0.05 },
  },
  dot_bct: {
    key: "dot_bct",
    departmentKey: "dot",
    label: "Sub-Department BCT",
    abbreviation: "BCT",
    description: "Basic combat intake quality.",
    maxTier: 3,
    baseCost: { supplies: 65 },
    growth: 1.3,
    effectsPerTier: { manpowerLossMultiplier: 0.988, suppliesPerSecond: 0.08 },
  },
  dot_ait: {
    key: "dot_ait",
    departmentKey: "dot",
    label: "Sub-Department AIT",
    abbreviation: "AIT",
    description: "Advanced specialization.",
    maxTier: 3,
    baseCost: { intel: 55, supplies: 60 },
    growth: 1.34,
    effectsPerTier: { successRate: 0.01, offensivePower: 0.03, intelPerSecond: 0.06 },
  },
  dot_tl: {
    key: "dot_tl",
    departmentKey: "dot",
    label: "Sub-Department TL Training",
    abbreviation: "TL",
    description: "Leadership doctrine.",
    maxTier: 3,
    baseCost: { intel: 70 },
    growth: 1.32,
    effectsPerTier: { timerMultiplier: 0.992, manpowerLossMultiplier: 0.99 },
  },
  doi_sdoia: {
    key: "doi_sdoia",
    departmentKey: "doi",
    label: "Sub-Department of Internal Affairs",
    abbreviation: "SDoIA",
    description: "Internal stability.",
    maxTier: 3,
    baseCost: { intel: 70 },
    growth: 1.31,
    effectsPerTier: { successRate: 0.012, manpowerLossMultiplier: 0.989 },
  },
  doi_sdoea: {
    key: "doi_sdoea",
    departmentKey: "doi",
    label: "Sub-Department of External Affairs",
    abbreviation: "SDoEA",
    description: "External intel and cost reductions.",
    maxTier: 3,
    baseCost: { intel: 75, fuel: 45 },
    growth: 1.33,
    effectsPerTier: { intelPerSecond: 0.14, globalCostMultiplier: 0.99 },
  },
  doi_sdofa: {
    key: "doi_sdofa",
    departmentKey: "doi",
    label: "Sub-Department of Foreign Affairs",
    abbreviation: "SDoFA",
    description: "Allied support bonuses.",
    maxTier: 3,
    baseCost: { morale: 55, supplies: 60 },
    growth: 1.35,
    effectsPerTier: { eventRollChance: 0.02, eventRewardMultiplier: 0.06, intelPerSecond: 0.08 },
  },
  dorge_sdout: {
    key: "dorge_sdout",
    departmentKey: "dorge",
    label: "Sub-Department Urban Terrain",
    abbreviation: "SDoUT",
    description: "Urban FOB and zone retention.",
    maxTier: 3,
    baseCost: { supplies: 70, fuel: 40 },
    growth: 1.31,
    effectsPerTier: { suppliesPerSecond: 0.16, successRate: 0.008, creditsMultiplier: 0.02 },
  },
  dorge_sdort: {
    key: "dorge_sdort",
    departmentKey: "dorge",
    label: "Sub-Department Rural Terrain",
    abbreviation: "SDoRT",
    description: "Rural route caches.",
    maxTier: 3,
    baseCost: { fuel: 65 },
    growth: 1.3,
    effectsPerTier: { fuelPerSecond: 0.16, intelPerSecond: 0.1, eventRewardMultiplier: 0.03 },
  },
  dorge_sdom: {
    key: "dorge_sdom",
    departmentKey: "dorge",
    label: "Sub-Department Misc",
    abbreviation: "SDoM",
    description: "Custom assets and branding.",
    maxTier: 3,
    baseCost: { intel: 60, manpower: 55 },
    growth: 1.32,
    effectsPerTier: { manpowerLossMultiplier: 0.99, moralePerSecond: 0.08, creditsMultiplier: 0.02 },
  },
};

const IDLE_EVENTS: IdleEventDefinition[] = [
  {
    key: "qrf_request",
    label: "QRF Request",
    description: "Emergency deployment improves mission tempo.",
    durationSeconds: 9 * 60,
    weight: 28,
    baseEffects: { creditsMultiplier: 0.15, offensivePower: 0.08, successRate: 0.03, eventRewardMultiplier: 0.08 },
    advantageResolver: (profile) => (getLevel(profile.departmentTiers, "doe") > 0 ? "DoE coordination improved this QRF payout." : undefined),
  },
  {
    key: "black_site_window",
    label: "Black Site Window",
    description: "Limited covert objective access.",
    durationSeconds: 8 * 60,
    weight: 18,
    baseEffects: { creditsMultiplier: 0.2, intelMultiplier: 0.35, successRate: 0.02, eventRewardMultiplier: 0.18 },
    requirement: (profile) => getLevel(profile.companyTiers, "diamonds") >= 5,
    advantageResolver: (profile) => (getLevel(profile.platoonLevels, "diamonds_raid") >= 6 ? "Raid Squad amplified black-site rewards." : undefined),
  },
  {
    key: "air_corridor_open",
    label: "Air Corridor Open",
    description: "Clubs routes are uncontested.",
    durationSeconds: 10 * 60,
    weight: 22,
    baseEffects: { timerMultiplier: 0.9, fuelMultiplier: 0.22, creditsMultiplier: 0.1 },
    advantageResolver: (profile) => (getLevel(profile.companyTiers, "clubs") >= 3 ? "MEDEVAC routing improved manpower recovery." : undefined),
  },
  {
    key: "allied_support",
    label: "Allied Support",
    description: "Affiliated factions send aid.",
    durationSeconds: 9 * 60,
    weight: 20,
    baseEffects: { suppliesMultiplier: 0.2, intelMultiplier: 0.2, manpowerMultiplier: 0.12, eventRewardMultiplier: 0.12 },
    advantageResolver: (profile) => (getLevel(profile.subDepartmentTiers, "doi_sdofa") > 0 ? "SDoFA diplomatic channels upgraded this support package." : undefined),
  },
  {
    key: "supply_shock",
    label: "Supply Shock",
    description: "Short disruption; high reward if managed.",
    durationSeconds: 7 * 60,
    weight: 12,
    baseEffects: { suppliesMultiplier: -0.18, creditsMultiplier: 0.25, successRate: -0.02, eventRewardMultiplier: 0.15 },
    advantageResolver: (profile) => (getLevel(profile.departmentTiers, "dorge") >= 2 ? "DoRGE network mitigated the supply shock." : undefined),
  },
];

const UPGRADE_KEYS: IdleUpgradeKey[] = Object.keys(IDLE_UPGRADES) as IdleUpgradeKey[];
const PLATOON_KEYS: IdlePlatoonKey[] = Object.keys(PLATOON_DEFINITIONS) as IdlePlatoonKey[];
const SUB_DEPARTMENT_KEYS: IdleSubDepartmentKey[] = Object.keys(SUB_DEPARTMENT_DEFINITIONS) as IdleSubDepartmentKey[];
const UPGRADE_SUPPORT_MATRIX: Record<IdleUpgradeKey, IdleUpgradeKey[]> = {
  command_grid: ["signal_encryption", "procurement_hub", "war_chest"],
  training_pipeline: ["morale_ops", "supply_broker", "fuel_contracts"],
  intel_fusion: ["signal_encryption", "drone_control", "morale_ops"],
  supply_broker: ["training_pipeline", "procurement_hub", "fuel_contracts"],
  fuel_contracts: ["supply_broker", "drone_control", "training_pipeline"],
  morale_ops: ["training_pipeline", "intel_fusion", "war_chest"],
  signal_encryption: ["intel_fusion", "command_grid", "morale_ops"],
  drone_control: ["intel_fusion", "war_chest", "command_grid"],
  procurement_hub: ["supply_broker", "war_chest", "command_grid"],
  war_chest: ["command_grid", "procurement_hub", "drone_control"],
};

const RANK_LADDER: string[] = [
  "PIT",
  "PVT",
  "PV2",
  "PFC",
  "SPC",
  "CPL",
  "SGT",
  "SSG",
  "SFC",
  "MSG",
  "1SG",
  "SGM",
  "CSM",
  "WO1",
  "CW2",
  "CW3",
  "CW4",
  "CW5",
  "OCDT",
  "2LT",
  "LT",
  "CPT",
  "MAJ",
  "LTC",
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function asNonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

function ensureRounded(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function getResource(profile: IIdleGameProfile, key: IdleResourceKey): number {
  return asNonNegative(profile[key]);
}

function setResource(profile: IIdleGameProfile, key: IdleResourceKey, value: number): void {
  profile[key] = asNonNegative(value);
}

function getResourceSnapshot(profile: IIdleGameProfile): IdleResourceSnapshot {
  return {
    credits: asNonNegative(profile.credits),
    manpower: asNonNegative(profile.manpower),
    supplies: asNonNegative(profile.supplies),
    intel: asNonNegative(profile.intel),
    fuel: asNonNegative(profile.fuel),
    morale: asNonNegative(profile.morale),
  };
}

function normalizeMapField(
  profile: IIdleGameProfile,
  key:
    | "upgradeLevels"
    | "companyTiers"
    | "platoonLevels"
    | "departmentTiers"
    | "subDepartmentTiers",
): void {
  const current = profile[key] as unknown;
  if (current instanceof Map) return;
  const map = new Map<string, number>();
  if (current && typeof current === "object") {
    Object.entries(current as Record<string, number>).forEach(([entryKey, entryValue]) => {
      map.set(entryKey, Number(entryValue) || 0);
    });
  }
  profile[key] = map as never;
}

function getLevel(map: Map<string, number>, key: string): number {
  return Math.max(0, Math.floor(map.get(key) ?? 0));
}

function setLevel(map: Map<string, number>, key: string, level: number): void {
  map.set(key, Math.max(0, Math.floor(level)));
}

function multiplyCost(cost: IdleResourceCost, multiplier: number): IdleResourceCost {
  const safe = clamp(multiplier, 0.15, 5);
  const out: IdleResourceCost = {};
  RESOURCE_KEYS.forEach((key) => {
    const value = cost[key];
    if (!value || value <= 0) return;
    out[key] = Math.max(1, Math.ceil(value * safe));
  });
  return out;
}

function computeScaledCost(
  baseCost: IdleResourceCost,
  growth: number,
  level: number,
  globalCostMultiplier: number,
): IdleResourceCost {
  const scaled: IdleResourceCost = {};
  RESOURCE_KEYS.forEach((key) => {
    const base = baseCost[key];
    if (!base || base <= 0) return;
    scaled[key] = Math.ceil(base * Math.pow(growth, Math.max(0, level)));
  });
  return multiplyCost(scaled, globalCostMultiplier);
}

function canAfford(profile: IIdleGameProfile, cost: IdleResourceCost): boolean {
  return RESOURCE_KEYS.every((resourceKey) => {
    const needed = cost[resourceKey] ?? 0;
    if (needed <= 0) return true;
    return getResource(profile, resourceKey) >= needed;
  });
}

function spendResources(profile: IIdleGameProfile, cost: IdleResourceCost): void {
  RESOURCE_KEYS.forEach((resourceKey) => {
    const needed = cost[resourceKey] ?? 0;
    if (needed <= 0) return;
    setResource(profile, resourceKey, getResource(profile, resourceKey) - needed);
  });
}

function addResourceGain(profile: IIdleGameProfile, gain: IdleResourceCost): void {
  RESOURCE_KEYS.forEach((resourceKey) => {
    const amount = gain[resourceKey] ?? 0;
    if (!amount) return;
    setResource(profile, resourceKey, getResource(profile, resourceKey) + amount);
  });
}

function formatCostLine(cost: IdleResourceCost, compact = true): string {
  const segments: string[] = [];
  RESOURCE_KEYS.forEach((resourceKey) => {
    const value = cost[resourceKey];
    if (!value || value <= 0) return;
    const label =
      resourceKey === "credits"
        ? "Credits"
        : resourceKey === "manpower"
          ? "Manpower"
          : resourceKey === "supplies"
            ? "Supplies"
            : resourceKey === "intel"
              ? "Intel"
              : resourceKey === "fuel"
                ? "Fuel"
                : "Morale";
    segments.push(`${label} ${formatIdleNumber(value, compact)}`);
  });
  return segments.join(" | ");
}

function getTierUnlockGate(
  gates: IdleProgressionGate[],
  targetTier: number,
): IdleProgressionGate {
  const index = clamp(targetTier - 1, 0, Math.max(0, gates.length - 1));
  return gates[index];
}

function meetsTierUnlockGate(profile: IIdleGameProfile, gate: IdleProgressionGate): boolean {
  return profile.rebirths >= gate.requiredRebirths || profile.ascensions >= gate.requiredAscensions;
}

function formatTierUnlockGate(gate: IdleProgressionGate): string {
  return `Rebirth ${gate.requiredRebirths}+ or Ascend ${gate.requiredAscensions}+`;
}

function normalizeRankToken(rank: string): string {
  return rank.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function getRankMultiplier(rank: string): IdleRankBonusSnapshot {
  const canonical = canonicalizeRank(rank);
  const normalized = normalizeRankToken(canonical);
  const rankIndex = RANK_LADDER.findIndex(
    (entry) => normalizeRankToken(entry) === normalized,
  );
  if (rankIndex < 0) {
    return {
      rank: canonical || "UNRANKED",
      label: canonical || "Unranked",
      bonus: 0,
      multiplier: 1,
    };
  }

  const progress = rankIndex / Math.max(1, RANK_LADDER.length - 1);
  const bonus = 0.03 + progress * 0.27;
  return {
    rank: canonical,
    label: canonical,
    bonus,
    multiplier: 1 + bonus,
  };
}

function createEffectAccumulator(): IdleEffectAccumulator {
  return {
    creditsPerSecond: 3,
    manpowerPerSecond: 0.12,
    suppliesPerSecond: 0.14,
    intelPerSecond: 0.1,
    fuelPerSecond: 0.09,
    moralePerSecond: 0,
    offensivePower: 1,
    successRate: 0.55,
    timerMultiplier: 1,
    globalCostMultiplier: 1,
    manpowerLossMultiplier: 1,
    offlineCapSeconds: BASE_OFFLINE_CAP_SECONDS,
    creditsMultiplier: 1,
    manpowerMultiplier: 1,
    suppliesMultiplier: 1,
    intelMultiplier: 1,
    fuelMultiplier: 1,
    moraleMultiplier: 1,
    eventRollChance: 0,
    eventRewardMultiplier: 1,
  };
}

function applyVector(target: IdleEffectAccumulator, vector: IdleEffectVector, scale = 1): void {
  if (vector.creditsPerSecond) target.creditsPerSecond += vector.creditsPerSecond * scale;
  if (vector.manpowerPerSecond) target.manpowerPerSecond += vector.manpowerPerSecond * scale;
  if (vector.suppliesPerSecond) target.suppliesPerSecond += vector.suppliesPerSecond * scale;
  if (vector.intelPerSecond) target.intelPerSecond += vector.intelPerSecond * scale;
  if (vector.fuelPerSecond) target.fuelPerSecond += vector.fuelPerSecond * scale;
  if (vector.moralePerSecond) target.moralePerSecond += vector.moralePerSecond * scale;
  if (vector.offensivePower) target.offensivePower += vector.offensivePower * scale;
  if (vector.successRate) target.successRate += vector.successRate * scale;
  if (vector.timerMultiplier) target.timerMultiplier *= Math.pow(vector.timerMultiplier, scale);
  if (vector.globalCostMultiplier) target.globalCostMultiplier *= Math.pow(vector.globalCostMultiplier, scale);
  if (vector.manpowerLossMultiplier) target.manpowerLossMultiplier *= Math.pow(vector.manpowerLossMultiplier, scale);
  if (vector.offlineCapSeconds) target.offlineCapSeconds += vector.offlineCapSeconds * scale;
  if (vector.creditsMultiplier) target.creditsMultiplier += vector.creditsMultiplier * scale;
  if (vector.manpowerMultiplier) target.manpowerMultiplier += vector.manpowerMultiplier * scale;
  if (vector.suppliesMultiplier) target.suppliesMultiplier += vector.suppliesMultiplier * scale;
  if (vector.intelMultiplier) target.intelMultiplier += vector.intelMultiplier * scale;
  if (vector.fuelMultiplier) target.fuelMultiplier += vector.fuelMultiplier * scale;
  if (vector.moraleMultiplier) target.moraleMultiplier += vector.moraleMultiplier * scale;
  if (vector.eventRollChance) target.eventRollChance += vector.eventRollChance * scale;
  if (vector.eventRewardMultiplier) target.eventRewardMultiplier += vector.eventRewardMultiplier * scale;
}

function getUpgradeLevelSummary(profile: IIdleGameProfile): {
  levels: Record<IdleUpgradeKey, number>;
  total: number;
  min: number;
  average: number;
} {
  const levels = {} as Record<IdleUpgradeKey, number>;
  let total = 0;
  let min = Number.POSITIVE_INFINITY;

  UPGRADE_KEYS.forEach((key) => {
    const level = getLevel(profile.upgradeLevels, key);
    levels[key] = level;
    total += level;
    min = Math.min(min, level);
  });

  const safeMin = Number.isFinite(min) ? min : 0;
  return {
    levels,
    total,
    min: safeMin,
    average: total / Math.max(1, UPGRADE_KEYS.length),
  };
}

function getUpgradeEffectScale(
  key: IdleUpgradeKey,
  level: number,
  summary: {
    levels: Record<IdleUpgradeKey, number>;
    total: number;
    min: number;
    average: number;
  },
): number {
  const supportKeys = UPGRADE_SUPPORT_MATRIX[key];
  const supportAverage =
    supportKeys.reduce((sum, supportKey) => sum + summary.levels[supportKey], 0) /
    Math.max(1, supportKeys.length);

  const masteryBoost = 1 + Math.pow(level, 1.08) / 55;
  const supportBoost = 1 + Math.pow(supportAverage, 1.05) / 70;
  const networkBoost = 1 + Math.pow(summary.total, 1.15) / 1400;
  const balanceBoost = 1 + Math.pow(summary.min, 1.1) / 180;

  return clamp(masteryBoost * supportBoost * networkBoost * balanceBoost, 1, 240);
}

function getActiveEventDefinition(profile: IIdleGameProfile): IdleEventDefinition | null {
  const now = Date.now();
  const key = profile.activeEventKey ?? "";
  const endsAt = profile.activeEventEndsAt?.getTime() ?? 0;
  if (!key || !endsAt) return null;
  if (endsAt <= now) {
    profile.activeEventKey = null;
    profile.activeEventEndsAt = null;
    return null;
  }
  return IDLE_EVENTS.find((eventDef) => eventDef.key === key) ?? null;
}

function getEventEffects(profile: IIdleGameProfile): IdleEffectVector {
  const activeEvent = getActiveEventDefinition(profile);
  if (!activeEvent) return {};

  const effects: IdleEffectVector = { ...activeEvent.baseEffects };
  if (activeEvent.key === "qrf_request" && getLevel(profile.departmentTiers, "doe") > 0) {
    effects.creditsMultiplier = (effects.creditsMultiplier ?? 0) + 0.1;
    effects.eventRewardMultiplier = (effects.eventRewardMultiplier ?? 0) + 0.08;
  }
  if (activeEvent.key === "air_corridor_open" && getLevel(profile.companyTiers, "clubs") >= 3) {
    effects.manpowerPerSecond = (effects.manpowerPerSecond ?? 0) + 0.18;
  }
  if (activeEvent.key === "allied_support" && getLevel(profile.subDepartmentTiers, "doi_sdofa") > 0) {
    effects.intelMultiplier = (effects.intelMultiplier ?? 0) + 0.15;
    effects.suppliesMultiplier = (effects.suppliesMultiplier ?? 0) + 0.12;
  }
  if (activeEvent.key === "supply_shock" && getLevel(profile.departmentTiers, "dorge") >= 2) {
    effects.suppliesMultiplier = (effects.suppliesMultiplier ?? 0) + 0.22;
    effects.successRate = (effects.successRate ?? 0) + 0.015;
  }
  return effects;
}

function buildEconomySnapshot(profile: IIdleGameProfile): IdleEconomySnapshot {
  const accum = createEffectAccumulator();
  const upgradeSummary = getUpgradeLevelSummary(profile);

  UPGRADE_KEYS.forEach((upgradeKey) => {
    const upgradeDefinition = IDLE_UPGRADES[upgradeKey];
    const level = upgradeSummary.levels[upgradeKey];
    if (level <= 0) return;
    const scale = getUpgradeEffectScale(upgradeKey, level, upgradeSummary);
    applyVector(accum, upgradeDefinition.effectPerLevel, level * scale);
  });

  if (upgradeSummary.total > 0) {
    const doctrineMultiplier = 1 + Math.pow(upgradeSummary.total, 1.22) / 1650;
    const parityMultiplier = 1 + Math.pow(upgradeSummary.min, 1.18) / 110;
    const breadthMultiplier = 1 + Math.pow(upgradeSummary.average, 1.14) / 90;

    accum.creditsMultiplier *= doctrineMultiplier * parityMultiplier;
    accum.offensivePower *= 1 + (doctrineMultiplier - 1) * 0.9;
    accum.eventRewardMultiplier *= 1 + (parityMultiplier - 1) * 0.35;
    accum.manpowerMultiplier *= breadthMultiplier;
    accum.suppliesMultiplier *= breadthMultiplier;
    accum.intelMultiplier *= breadthMultiplier;
    accum.fuelMultiplier *= breadthMultiplier;
  }

  COMPANY_KEYS.forEach((companyKey) => {
    const companyDefinition = COMPANY_DEFINITIONS[companyKey];
    const tier = getLevel(profile.companyTiers, companyKey);
    for (let index = 0; index < Math.min(tier, companyDefinition.tiers.length); index += 1) {
      applyVector(accum, companyDefinition.tiers[index].effects, 1);
    }
    if (tier > 0) {
      applyVector(accum, { creditsPerSecond: 0.8, successRate: 0.006, offensivePower: 0.02 });
    }
  });

  PLATOON_KEYS.forEach((platoonKey) => {
    const platoonDefinition = PLATOON_DEFINITIONS[platoonKey];
    const companyTier = getLevel(profile.companyTiers, platoonDefinition.companyKey);
    if (companyTier < platoonDefinition.requiredCompanyTier) return;
    const level = getLevel(profile.platoonLevels, platoonKey);
    if (level <= 0) return;
    applyVector(accum, platoonDefinition.effectsPerLevel, level);
  });

  DEPARTMENT_KEYS.forEach((departmentKey) => {
    const departmentDefinition = DEPARTMENT_DEFINITIONS[departmentKey];
    const tier = getLevel(profile.departmentTiers, departmentKey);
    for (let index = 0; index < Math.min(tier, departmentDefinition.tiers.length); index += 1) {
      applyVector(accum, departmentDefinition.tiers[index].effects, 1);
    }
  });

  SUB_DEPARTMENT_KEYS.forEach((subDepartmentKey) => {
    const definition = SUB_DEPARTMENT_DEFINITIONS[subDepartmentKey];
    const departmentTier = getLevel(profile.departmentTiers, definition.departmentKey);
    if (departmentTier <= 0) return;
    const level = getLevel(profile.subDepartmentTiers, subDepartmentKey);
    if (level <= 0) return;
    applyVector(accum, definition.effectsPerTier, level);
  });

  applyVector(accum, getEventEffects(profile), 1);

  accum.successRate = clamp(accum.successRate, 0.35, 0.97);
  accum.offensivePower = Math.max(0.65, accum.offensivePower);
  accum.timerMultiplier = clamp(accum.timerMultiplier, 0.35, 1.4);
  accum.globalCostMultiplier = clamp(accum.globalCostMultiplier, 0.4, 1.25);
  accum.manpowerLossMultiplier = clamp(accum.manpowerLossMultiplier, 0.4, 1);
  accum.offlineCapSeconds = clamp(accum.offlineCapSeconds, BASE_OFFLINE_CAP_SECONDS, 10 * 60 * 60);

  const moraleUnlocked = getLevel(profile.departmentTiers, "doe") > 0;
  const moralePerSecond = moraleUnlocked ? accum.moralePerSecond * accum.moraleMultiplier : 0;
  const creditsPerSecond =
    accum.creditsPerSecond *
    accum.offensivePower *
    (0.7 + accum.successRate) *
    (1 / accum.timerMultiplier) *
    accum.creditsMultiplier *
    accum.eventRewardMultiplier;

  return {
    creditsPerSecond: ensureRounded(Math.max(0, creditsPerSecond)),
    manpowerPerSecond: ensureRounded(Math.max(0, accum.manpowerPerSecond * accum.manpowerMultiplier)),
    suppliesPerSecond: ensureRounded(Math.max(0, accum.suppliesPerSecond * accum.suppliesMultiplier)),
    intelPerSecond: ensureRounded(Math.max(0, accum.intelPerSecond * accum.intelMultiplier)),
    fuelPerSecond: ensureRounded(Math.max(0, accum.fuelPerSecond * accum.fuelMultiplier)),
    moralePerSecond: ensureRounded(Math.max(0, moralePerSecond)),
    operationSuccessRate: accum.successRate,
    offensivePower: accum.offensivePower,
    globalCostMultiplier: accum.globalCostMultiplier,
    timerMultiplier: accum.timerMultiplier,
    manpowerLossMultiplier: accum.manpowerLossMultiplier,
    offlineCapSeconds: Math.floor(accum.offlineCapSeconds),
    eventRollChance: accum.eventRollChance,
  };
}

function maybeRollIdleEvent(profile: IIdleGameProfile): void {
  if (getActiveEventDefinition(profile)) return;

  const now = Date.now();
  const lastRollAt = profile.lastEventRollAt?.getTime();
  if (typeof lastRollAt !== "number") {
    profile.lastEventRollAt = new Date(now);
    return;
  }

  const elapsedSinceRoll = Math.floor((now - lastRollAt) / 1000);
  if (elapsedSinceRoll < EVENT_ROLL_INTERVAL_SECONDS) return;

  profile.lastEventRollAt = new Date(now);
  const economy = buildEconomySnapshot(profile);
  const rollChance = clamp(
    EVENT_BASE_ROLL_CHANCE +
      economy.operationSuccessRate * EVENT_SUCCESS_RATE_WEIGHT +
      economy.offlineCapSeconds * EVENT_OFFLINE_CAP_WEIGHT +
      economy.eventRollChance * EVENT_BONUS_ROLL_WEIGHT,
    EVENT_BASE_ROLL_CHANCE,
    EVENT_MAX_ROLL_CHANCE,
  );
  if (Math.random() > rollChance) return;

  const candidates = IDLE_EVENTS.filter((eventDef) => !eventDef.requirement || eventDef.requirement(profile));
  if (!candidates.length) return;

  const totalWeight = candidates.reduce((sum, entry) => sum + entry.weight, 0);
  let picker = Math.random() * totalWeight;
  let selected = candidates[0];
  for (const candidate of candidates) {
    picker -= candidate.weight;
    if (picker <= 0) {
      selected = candidate;
      break;
    }
  }

  profile.activeEventKey = selected.key;
  profile.activeEventEndsAt = new Date(now + selected.durationSeconds * 1000);
}

function getCostValue(cost: IdleResourceCost): number {
  const weights: Record<IdleResourceKey, number> = {
    credits: 1,
    manpower: 6,
    supplies: 7,
    intel: 8,
    fuel: 7,
    morale: 9,
  };
  return RESOURCE_KEYS.reduce((sum, resourceKey) => sum + (cost[resourceKey] ?? 0) * weights[resourceKey], 0);
}

function getGlobalCostMultiplier(profile: IIdleGameProfile): number {
  return buildEconomySnapshot(profile).globalCostMultiplier;
}

function resetRunState(profile: IIdleGameProfile): void {
  profile.credits = STARTER_STATE.credits;
  profile.manpower = STARTER_STATE.manpower;
  profile.supplies = STARTER_STATE.supplies;
  profile.intel = STARTER_STATE.intel;
  profile.fuel = STARTER_STATE.fuel;
  profile.morale = STARTER_STATE.morale;
  profile.recruitmentLevel = 0;
  profile.trainingLevel = 0;
  profile.logisticsLevel = 0;
  profile.currentRunSpent = 0;
  profile.upgradeLevels = new Map<string, number>();
  profile.companyTiers = new Map<string, number>();
  profile.platoonLevels = new Map<string, number>();
  profile.departmentTiers = new Map<string, number>();
  profile.subDepartmentTiers = new Map<string, number>();
  profile.totalSpent = 0;
  profile.totalEarned = 0;
  profile.activeEventKey = null;
  profile.activeEventEndsAt = null;
  profile.lastEventRollAt = null;
  profile.lastTickAt = new Date();
}

export function isIdleUpgradeKey(value: string): value is IdleUpgradeKey {
  return value in IDLE_UPGRADES;
}

export function isIdleCompanyKey(value: string): value is IdleCompanyKey {
  return COMPANY_KEYS.includes(value as IdleCompanyKey);
}

export function isIdlePlatoonKey(value: string): value is IdlePlatoonKey {
  return PLATOON_KEYS.includes(value as IdlePlatoonKey);
}

export function isIdleDepartmentKey(value: string): value is IdleDepartmentKey {
  return DEPARTMENT_KEYS.includes(value as IdleDepartmentKey);
}

export function isIdleSubDepartmentKey(value: string): value is IdleSubDepartmentKey {
  return SUB_DEPARTMENT_KEYS.includes(value as IdleSubDepartmentKey);
}

export function getIdleUpgradeLabel(key: IdleUpgradeKey): string {
  return IDLE_UPGRADES[key].label;
}

export function getIdleUpgradeShortLabel(key: IdleUpgradeKey): string {
  return IDLE_UPGRADES[key].shortLabel;
}

export function getIdleCompanyLabel(key: IdleCompanyKey): string {
  return COMPANY_DEFINITIONS[key].label;
}

export function getIdlePlatoonLabel(key: IdlePlatoonKey): string {
  return PLATOON_DEFINITIONS[key].label;
}

export function getIdleDepartmentLabel(key: IdleDepartmentKey): string {
  return DEPARTMENT_DEFINITIONS[key].label;
}

export function getIdleSubDepartmentLabel(key: IdleSubDepartmentKey): string {
  return SUB_DEPARTMENT_DEFINITIONS[key].abbreviation;
}

export async function getOrCreateIdleProfile(
  guildId: string,
  userId: string,
): Promise<IIdleGameProfile> {
  const profile = await IdleGameProfileModel.findOneAndUpdate(
    { guildId, userId },
    {
      $setOnInsert: {
        guildId,
        userId,
        credits: STARTER_STATE.credits,
        manpower: STARTER_STATE.manpower,
        supplies: STARTER_STATE.supplies,
        intel: STARTER_STATE.intel,
        fuel: STARTER_STATE.fuel,
        morale: STARTER_STATE.morale,
        recruitmentLevel: 0,
        trainingLevel: 0,
        logisticsLevel: 0,
        upgradeLevels: {},
        companyTiers: {},
        platoonLevels: {},
        departmentTiers: {},
        subDepartmentTiers: {},
        rebirths: 0,
        ascensions: 0,
        ascensionShards: 0,
        currentRunSpent: 0,
        compactNumbers: true,
        confirmResets: true,
        showUpgradeDescriptions: true,
        totalEarned: 0,
        totalSpent: 0,
        lastTickAt: new Date(),
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  normalizeMapField(profile, "upgradeLevels");
  normalizeMapField(profile, "companyTiers");
  normalizeMapField(profile, "platoonLevels");
  normalizeMapField(profile, "departmentTiers");
  normalizeMapField(profile, "subDepartmentTiers");
  if (!profile.lastTickAt) profile.lastTickAt = new Date();
  return profile;
}

export async function getIdleStatsSnapshot(
  guildId: string,
  userId: string,
): Promise<IdleStatsSnapshot> {
  const doc = await UserStatsModel.findOne({ guildId, userId })
    .select({ messageAllTime: 1, voiceSecondsAllTime: 1, eventAllTime: 1 })
    .lean();

  return {
    messageAllTime: asNonNegative(Number(doc?.messageAllTime ?? 0)),
    voiceSecondsAllTime: asNonNegative(Number(doc?.voiceSecondsAllTime ?? 0)),
    eventAllTime: asNonNegative(Number(doc?.eventAllTime ?? 0)),
  };
}

export function getIdleServerBonus(
  stats: IdleStatsSnapshot,
  context: IdleRuntimeContext = {},
): IdleServerBonusSnapshot {
  const premiumTier = clamp(Math.floor(context.guildPremiumTier ?? 0), 0, 3);
  const premiumSubscriptions = Math.max(0, Math.floor(context.guildBoostCount ?? 0));
  const hasServerBoostBonus = Boolean(context.isServerBooster);

  const messageBonus = clamp(stats.messageAllTime / 60000, 0, 0.22);
  const voiceBonus = clamp(stats.voiceSecondsAllTime / (3600 * 260), 0, 0.2);
  const eventBonus = clamp(stats.eventAllTime / 260, 0, 0.2);
  const tierBonus = premiumTier === 0 ? 0 : premiumTier === 1 ? 0.03 : premiumTier === 2 ? 0.07 : 0.12;
  const countBonus = clamp(premiumSubscriptions * 0.0018, 0, 0.06);
  const serverBoostBonus = hasServerBoostBonus ? tierBonus + countBonus : 0;

  return {
    messageBonus,
    voiceBonus,
    eventBonus,
    serverBoostBonus,
    hasServerBoostBonus,
    premiumTier,
    premiumSubscriptions,
    multiplier: 1 + messageBonus + voiceBonus + eventBonus + serverBoostBonus,
  };
}

export async function getIdleRankBonus(userId: string): Promise<IdleRankBonusSnapshot> {
  const roster = await RosterEntryModel.findOne({ discordId: userId }).select({ rank: 1 }).lean();
  return getRankMultiplier(String(roster?.rank ?? ""));
}

export function getIdleSettings(profile: IIdleGameProfile): IdleSettings {
  return {
    compactNumbers: Boolean(profile.compactNumbers),
    confirmResets: Boolean(profile.confirmResets),
    showUpgradeDescriptions: Boolean(profile.showUpgradeDescriptions),
  };
}

export function toggleIdleSetting(profile: IIdleGameProfile, key: IdleSettingKey): boolean {
  profile[key] = !Boolean(profile[key]);
  return Boolean(profile[key]);
}

export function getIdleEconomySnapshot(profile: IIdleGameProfile): IdleEconomySnapshot {
  return buildEconomySnapshot(profile);
}

export function getIdleBaseIncomePerSecond(profile: IIdleGameProfile): number {
  return buildEconomySnapshot(profile).creditsPerSecond;
}

export function getIdleResourcesSnapshot(profile: IIdleGameProfile): IdleResourceSnapshot {
  return getResourceSnapshot(profile);
}

export function getIdleUpgradeSnapshots(profile: IIdleGameProfile): IdleUpgradeSnapshot[] {
  const globalCostMultiplier = getGlobalCostMultiplier(profile);
  return UPGRADE_KEYS.map((key) => {
    const definition = IDLE_UPGRADES[key];
    const level = getLevel(profile.upgradeLevels, key);
    const maxed = level >= definition.maxLevel;
    const cost = maxed ? 0 : Math.ceil(definition.baseCost * Math.pow(definition.growth, level) * globalCostMultiplier);
    return {
      key,
      label: definition.label,
      shortLabel: definition.shortLabel,
      description: definition.description,
      level,
      cost,
      perSecondGain: definition.perSecondGain,
      canAfford: !maxed && profile.credits >= cost,
    };
  });
}

export function applyIdleUpgrade(
  profile: IIdleGameProfile,
  key: IdleUpgradeKey,
): IdleActionResult {
  const definition = IDLE_UPGRADES[key];
  const level = getLevel(profile.upgradeLevels, key);
  if (level >= definition.maxLevel) {
    return { ok: false, error: `${definition.label} is already maxed.` };
  }

  const cost = Math.ceil(definition.baseCost * Math.pow(definition.growth, level) * getGlobalCostMultiplier(profile));
  if (profile.credits < cost) {
    return { ok: false, error: `Need ${formatIdleNumber(cost)} credits.` };
  }

  profile.credits -= cost;
  setLevel(profile.upgradeLevels, key, level + 1);
  profile.totalSpent += cost;
  profile.currentRunSpent += cost;
  return { ok: true };
}

export function getIdleCompanySnapshots(profile: IIdleGameProfile): IdleCompanySnapshot[] {
  const globalCostMultiplier = getGlobalCostMultiplier(profile);
  return COMPANY_KEYS.map((companyKey) => {
    const definition = COMPANY_DEFINITIONS[companyKey];
    const tier = getLevel(profile.companyTiers, companyKey);
    const maxTier = definition.tiers.length;
    const currentTier = tier > 0 ? definition.tiers[tier - 1] : null;
    const nextTier = tier < maxTier ? definition.tiers[tier] : null;
    const nextTierCost = nextTier ? multiplyCost(nextTier.cost, globalCostMultiplier) : undefined;
    const nextTierUnlockGate = nextTier
      ? getTierUnlockGate(COMPANY_TIER_UNLOCK_GATES, tier + 1)
      : undefined;
    const nextTierUnlocked = nextTierUnlockGate
      ? meetsTierUnlockGate(profile, nextTierUnlockGate)
      : false;

    return {
      key: definition.key,
      label: definition.label,
      focus: definition.focus,
      tier,
      maxTier,
      hqElementActive: tier > 0,
      buffs: currentTier ? currentTier.buffs : ["Company not active."],
      currentTierName: currentTier?.name,
      nextTierName: nextTier?.name,
      nextTierDescription: nextTier?.description,
      nextTierCost,
      nextTierUnlockRequirement:
        nextTierUnlockGate && !nextTierUnlocked
          ? formatTierUnlockGate(nextTierUnlockGate)
          : undefined,
      canTierUp:
        Boolean(nextTier && nextTierCost && canAfford(profile, nextTierCost)) &&
        nextTierUnlocked,
      tiers: definition.tiers.map((entry, index) => ({
        tier: index + 1,
        name: entry.name,
        description: entry.description,
        unlocked: tier >= index + 1,
      })),
    };
  });
}

export function getIdlePlatoonSnapshots(profile: IIdleGameProfile): IdlePlatoonSnapshot[] {
  const globalCostMultiplier = getGlobalCostMultiplier(profile);
  return PLATOON_KEYS.map((platoonKey) => {
    const definition = PLATOON_DEFINITIONS[platoonKey];
    const companyTier = getLevel(profile.companyTiers, definition.companyKey);
    const level = getLevel(profile.platoonLevels, platoonKey);
    const canUnlock = companyTier >= definition.requiredCompanyTier;
    const maxed = level >= definition.maxLevel;
    const nextCost = canUnlock && !maxed
      ? computeScaledCost(definition.baseCost, definition.growth, level, globalCostMultiplier)
      : undefined;

    return {
      key: definition.key,
      companyKey: definition.companyKey,
      label: definition.label,
      description: definition.description,
      level,
      maxLevel: definition.maxLevel,
      requiredCompanyTier: definition.requiredCompanyTier,
      nextCost,
      canUpgrade: Boolean(nextCost && canAfford(profile, nextCost)),
    };
  });
}

export function getIdleDepartmentSnapshots(profile: IIdleGameProfile): IdleDepartmentSnapshot[] {
  const globalCostMultiplier = getGlobalCostMultiplier(profile);
  return DEPARTMENT_KEYS.map((departmentKey) => {
    const definition = DEPARTMENT_DEFINITIONS[departmentKey];
    const tier = getLevel(profile.departmentTiers, departmentKey);
    const maxTier = definition.tiers.length;
    const currentTier = tier > 0 ? definition.tiers[tier - 1] : null;
    const nextTier = tier < maxTier ? definition.tiers[tier] : null;
    const nextTierCost = nextTier ? multiplyCost(nextTier.cost, globalCostMultiplier) : undefined;
    const nextTierUnlockGate = nextTier
      ? getTierUnlockGate(DEPARTMENT_TIER_UNLOCK_GATES, tier + 1)
      : undefined;
    const nextTierUnlocked = nextTierUnlockGate
      ? meetsTierUnlockGate(profile, nextTierUnlockGate)
      : false;

    const subDepartments = definition.subDepartments.map((subKey) => {
      const sub = SUB_DEPARTMENT_DEFINITIONS[subKey];
      const subTier = getLevel(profile.subDepartmentTiers, subKey);
      const nextSubCost =
        tier > 0 && subTier < sub.maxTier
          ? computeScaledCost(sub.baseCost, sub.growth, subTier, globalCostMultiplier)
          : undefined;
      return {
        key: sub.key,
        departmentKey: sub.departmentKey,
        label: sub.label,
        abbreviation: sub.abbreviation,
        description: sub.description,
        tier: subTier,
        maxTier: sub.maxTier,
        nextCost: nextSubCost,
        canUpgrade: Boolean(nextSubCost && canAfford(profile, nextSubCost)),
      };
    });

    return {
      key: definition.key,
      label: definition.label,
      tier,
      maxTier,
      currentTierName: currentTier?.name,
      buffs: currentTier ? currentTier.buffs : ["Department not established."],
      nextTierName: nextTier?.name,
      nextTierDescription: nextTier?.description,
      nextTierCost,
      nextTierUnlockRequirement:
        nextTierUnlockGate && !nextTierUnlocked
          ? formatTierUnlockGate(nextTierUnlockGate)
          : undefined,
      canTierUp: Boolean(nextTierCost && canAfford(profile, nextTierCost)) && nextTierUnlocked,
      subDepartments,
    };
  });
}

export function getIdleActiveEventSnapshot(profile: IIdleGameProfile): IdleEventSnapshot | null {
  const active = getActiveEventDefinition(profile);
  if (!active || !profile.activeEventEndsAt) return null;
  const endsInSeconds = Math.max(0, Math.floor((profile.activeEventEndsAt.getTime() - Date.now()) / 1000));
  return {
    key: active.key,
    label: active.label,
    description: active.description,
    endsAt: profile.activeEventEndsAt,
    endsInSeconds,
    advantage: active.advantageResolver(profile),
  };
}

export function applyIdleCompanyTier(
  profile: IIdleGameProfile,
  key: IdleCompanyKey,
): IdleActionResult {
  const definition = COMPANY_DEFINITIONS[key];
  const currentTier = getLevel(profile.companyTiers, key);
  if (currentTier >= definition.tiers.length) return { ok: false, error: `${definition.label} is max tier.` };

  const nextTierNumber = currentTier + 1;
  const unlockGate = getTierUnlockGate(COMPANY_TIER_UNLOCK_GATES, nextTierNumber);
  if (!meetsTierUnlockGate(profile, unlockGate)) {
    return { ok: false, error: `${definition.label} tier ${nextTierNumber} requires ${formatTierUnlockGate(unlockGate)}.` };
  }

  const nextTier = definition.tiers[currentTier];
  const cost = multiplyCost(nextTier.cost, getGlobalCostMultiplier(profile));
  if (!canAfford(profile, cost)) return { ok: false, error: `Need ${formatCostLine(cost)}.` };

  spendResources(profile, cost);
  setLevel(profile.companyTiers, key, currentTier + 1);
  const spent = getCostValue(cost);
  profile.totalSpent += spent;
  profile.currentRunSpent += spent;

  if (key === "hearts" && currentTier + 1 === 5) {
    profile.credits += Math.floor(profile.currentRunSpent * 0.05);
  }

  return { ok: true };
}

export function applyIdlePlatoonUpgrade(
  profile: IIdleGameProfile,
  key: IdlePlatoonKey,
): IdleActionResult {
  const definition = PLATOON_DEFINITIONS[key];
  const companyTier = getLevel(profile.companyTiers, definition.companyKey);
  if (companyTier < definition.requiredCompanyTier) {
    return { ok: false, error: `${definition.label} requires ${COMPANY_DEFINITIONS[definition.companyKey].label} tier ${definition.requiredCompanyTier}.` };
  }

  const level = getLevel(profile.platoonLevels, key);
  if (level >= definition.maxLevel) return { ok: false, error: `${definition.label} is max level.` };

  const cost = computeScaledCost(definition.baseCost, definition.growth, level, getGlobalCostMultiplier(profile));
  if (!canAfford(profile, cost)) return { ok: false, error: `Need ${formatCostLine(cost)}.` };

  spendResources(profile, cost);
  setLevel(profile.platoonLevels, key, level + 1);
  const spent = getCostValue(cost);
  profile.totalSpent += spent;
  profile.currentRunSpent += spent;
  return { ok: true };
}

export function applyIdleDepartmentTier(
  profile: IIdleGameProfile,
  key: IdleDepartmentKey,
): IdleActionResult {
  const definition = DEPARTMENT_DEFINITIONS[key];
  const tier = getLevel(profile.departmentTiers, key);
  if (tier >= definition.tiers.length) return { ok: false, error: `${definition.label} is max tier.` };

  const nextTierNumber = tier + 1;
  const unlockGate = getTierUnlockGate(DEPARTMENT_TIER_UNLOCK_GATES, nextTierNumber);
  if (!meetsTierUnlockGate(profile, unlockGate)) {
    return { ok: false, error: `${definition.label} tier ${nextTierNumber} requires ${formatTierUnlockGate(unlockGate)}.` };
  }

  const nextTier = definition.tiers[tier];
  const cost = multiplyCost(nextTier.cost, getGlobalCostMultiplier(profile));
  if (!canAfford(profile, cost)) return { ok: false, error: `Need ${formatCostLine(cost)}.` };

  spendResources(profile, cost);
  setLevel(profile.departmentTiers, key, tier + 1);
  const spent = getCostValue(cost);
  profile.totalSpent += spent;
  profile.currentRunSpent += spent;
  return { ok: true };
}

export function applyIdleSubDepartmentTier(
  profile: IIdleGameProfile,
  key: IdleSubDepartmentKey,
): IdleActionResult {
  const definition = SUB_DEPARTMENT_DEFINITIONS[key];
  const departmentTier = getLevel(profile.departmentTiers, definition.departmentKey);
  if (departmentTier <= 0) {
    return { ok: false, error: `${DEPARTMENT_DEFINITIONS[definition.departmentKey].label} must be established first.` };
  }

  const tier = getLevel(profile.subDepartmentTiers, key);
  if (tier >= definition.maxTier) return { ok: false, error: `${definition.abbreviation} is max tier.` };

  const cost = computeScaledCost(definition.baseCost, definition.growth, tier, getGlobalCostMultiplier(profile));
  if (!canAfford(profile, cost)) return { ok: false, error: `Need ${formatCostLine(cost)}.` };

  spendResources(profile, cost);
  setLevel(profile.subDepartmentTiers, key, tier + 1);
  const spent = getCostValue(cost);
  profile.totalSpent += spent;
  profile.currentRunSpent += spent;
  return { ok: true };
}

export function applyIdleAccrual(
  profile: IIdleGameProfile,
  multiplier: number,
): IdleAccrualResult {
  maybeRollIdleEvent(profile);
  const now = Date.now();
  const lastTickAtMs = profile.lastTickAt?.getTime() ?? now;
  const elapsedRaw = Math.max(0, Math.floor((now - lastTickAtMs) / 1000));
  const economy = buildEconomySnapshot(profile);
  const elapsedSeconds = Math.min(elapsedRaw, economy.offlineCapSeconds);

  if (elapsedSeconds <= 0) {
    profile.lastTickAt = new Date(now);
    return {
      gained: 0,
      elapsedSeconds: 0,
      resourcesGained: { credits: 0, manpower: 0, supplies: 0, intel: 0, fuel: 0, morale: 0 },
    };
  }

  const activeEvent = getActiveEventDefinition(profile);
  const eventBonus = activeEvent ? 0.04 : 0;
  const finalMultiplier = Math.max(0.05, multiplier + eventBonus);

  const creditsGain = Math.max(0, economy.creditsPerSecond * elapsedSeconds * finalMultiplier);
  const resourceMultiplier = 0.75 + finalMultiplier * 0.25;
  const manpowerGain = Math.max(0, economy.manpowerPerSecond * elapsedSeconds * resourceMultiplier);
  const suppliesGain = Math.max(0, economy.suppliesPerSecond * elapsedSeconds * resourceMultiplier);
  const intelGain = Math.max(0, economy.intelPerSecond * elapsedSeconds * resourceMultiplier);
  const fuelGain = Math.max(0, economy.fuelPerSecond * elapsedSeconds * resourceMultiplier);
  const moraleGain = Math.max(0, economy.moralePerSecond * elapsedSeconds * resourceMultiplier);

  profile.credits += creditsGain;
  profile.manpower += manpowerGain;
  profile.supplies += suppliesGain;
  profile.intel += intelGain;
  profile.fuel += fuelGain;
  profile.morale += moraleGain;

  if (getLevel(profile.subDepartmentTiers, "doe_sdoode") >= 3) {
    const randomDrops = Math.floor(elapsedSeconds / (4 * 60));
    for (let index = 0; index < randomDrops; index += 1) {
      if (Math.random() < 0.3) {
        addResourceGain(profile, {
          supplies: 18 + Math.floor(Math.random() * 22),
          intel: 10 + Math.floor(Math.random() * 15),
          morale: 8 + Math.floor(Math.random() * 10),
        });
      }
    }
  }

  profile.totalEarned += creditsGain;
  profile.lastTickAt = new Date(now);

  return {
    gained: creditsGain,
    elapsedSeconds,
    resourcesGained: {
      credits: creditsGain,
      manpower: manpowerGain,
      supplies: suppliesGain,
      intel: intelGain,
      fuel: fuelGain,
      morale: moraleGain,
    },
  };
}

export function getIdleNetWorth(profile: IIdleGameProfile): number {
  const economy = buildEconomySnapshot(profile);
  const resourcesValue =
    profile.credits +
    profile.manpower * 6 +
    profile.supplies * 7 +
    profile.intel * 8 +
    profile.fuel * 7 +
    profile.morale * 10;
  const progressionValue = profile.totalSpent * 0.45 + profile.currentRunSpent * 0.25 + economy.creditsPerSecond * 150;
  return asNonNegative(resourcesValue + progressionValue);
}

export function getIdleRebirthRequirement(profile: IIdleGameProfile): IdleRebirthRequirement {
  const currentNetWorth = getIdleNetWorth(profile);
  const requiredNetWorth = Math.floor(18000 * Math.pow(profile.rebirths + 1, 1.35) * (1 + profile.ascensions * 0.18));
  return {
    requiredNetWorth,
    currentNetWorth,
    eligible: currentNetWorth >= requiredNetWorth,
  };
}

export function getIdleAscendRequirement(profile: IIdleGameProfile): IdleAscendRequirement {
  const currentNetWorth = getIdleNetWorth(profile);
  const requiredNetWorth = Math.floor(220000 * Math.pow(profile.ascensions + 1, 1.7) * (1 + profile.rebirths * 0.08));
  const requiredRebirths = Math.max(4, 6 + profile.ascensions * 2);
  return {
    requiredNetWorth,
    requiredRebirths,
    currentNetWorth,
    currentRebirths: profile.rebirths,
    eligible: currentNetWorth >= requiredNetWorth && profile.rebirths >= requiredRebirths,
  };
}

export function applyIdleRebirth(profile: IIdleGameProfile): IdleActionResult {
  const requirement = getIdleRebirthRequirement(profile);
  if (!requirement.eligible) return { ok: false, error: "Rebirth requirements are not met." };

  profile.rebirths += 1;
  resetRunState(profile);
  profile.credits += 150 + profile.rebirths * 40;
  return { ok: true };
}

export function applyIdleAscend(profile: IIdleGameProfile): IdleActionResult {
  const requirement = getIdleAscendRequirement(profile);
  if (!requirement.eligible) return { ok: false, error: "Ascend requirements are not met." };

  const shardGain = Math.max(
    1,
    Math.floor(getIdleNetWorth(profile) / requirement.requiredNetWorth) + Math.floor(profile.rebirths / 2),
  );

  profile.ascensions += 1;
  profile.ascensionShards += shardGain;
  profile.rebirths = 0;
  resetRunState(profile);
  profile.credits += 400 + profile.ascensions * 100;
  return { ok: true };
}

export function getIdlePrestigeSnapshot(profile: IIdleGameProfile): IdlePrestigeSnapshot {
  const rebirthMultiplier = 1 + profile.rebirths * 0.12;
  const ascensionMultiplier = 1 + profile.ascensions * 0.35;
  const shardMultiplier = 1 + profile.ascensionShards * 0.035;
  return {
    rebirths: profile.rebirths,
    ascensions: profile.ascensions,
    ascensionShards: profile.ascensionShards,
    rebirthMultiplier,
    ascensionMultiplier,
    shardMultiplier,
    multiplier: rebirthMultiplier * ascensionMultiplier * shardMultiplier,
  };
}

export async function getIdleLeaderboard(
  guildId: string,
  limit = 10,
): Promise<IdleLeaderboardEntry[]> {
  const docs = await IdleGameProfileModel.find({ guildId })
    .sort({ totalEarned: -1 })
    .limit(Math.max(limit * 4, 40));

  return docs
    .map((doc) => ({
      userId: doc.userId,
      netWorth: getIdleNetWorth(doc),
      rebirths: doc.rebirths,
      ascensions: doc.ascensions,
    }))
    .sort((a, b) => b.netWorth - a.netWorth)
    .slice(0, limit);
}

export function formatIdleNumber(value: number, compact = true): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (!compact) return Math.round(safe).toLocaleString("en-US");

  const abs = Math.abs(safe);
  if (abs >= 1_000_000_000_000) return `${(safe / 1_000_000_000_000).toFixed(2).replace(/\.00$/, "")}T`;
  if (abs >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2).replace(/\.00$/, "")}B`;
  if (abs >= 1_000_000) return `${(safe / 1_000_000).toFixed(2).replace(/\.00$/, "")}M`;
  if (abs >= 1_000) return `${(safe / 1_000).toFixed(2).replace(/\.00$/, "")}K`;
  return Math.round(safe).toString();
}

export function getIdleCostLine(cost: IdleResourceCost, compact = true): string {
  return formatCostLine(cost, compact);
}
