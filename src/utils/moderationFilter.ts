/**
 * @file src/utils/moderationFilter.ts
 * @description Provides reusable moderation filter utilities that centralize shared helper behavior used throughout TF-A features.
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import IConfig from "../base/interfaces/IConfig";

export type ModerationFilterConfig = NonNullable<IConfig["moderationFilter"]>;

export type ModFilterAction = "allow" | "delete" | "warn" | "timeout" | "mod-queue";

export interface ModerationFilterHits {
  pii: string[];
  hate: string[];
  nsfw: string[];
  exploits: string[];
  ads: string[];
  regex: {
    email: number;
    phone: number;
    ipv4: number;
    invite: number;
    address: number;
    scam: number;
  };
  englishOnly: boolean;
}

export interface ModerationFilterEvaluation {
  score: number;
  hits: ModerationFilterHits;
  normalizedHash: string;
  redacted: string;
  isEnglish: boolean;
  contextMatches: string[];
  flags: {
    nsfw: boolean;
    pii: boolean;
  };
}

export interface SpamScoreResult {
  score: number;
  reasons: string[];
  recentCount: number;
  repeatCount: number;
  mentionCount: number;
  hasMassMention: boolean;
  gibberish: boolean;
}

export interface ModerationDecision extends ModerationFilterEvaluation {
  action: ModFilterAction;
  reason: string;
  spam: SpamScoreResult;
  totalScore: number;
}

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u2060]/g;
const CODE_BLOCK_RE = /```[\s\S]*?```/g;
const DISCORD_TIMESTAMP_RE = /<t:\d{1,12}(?::[tTdDfFR])?>/gi;
const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  "$": "s",
};

const INVITE_CODE_RE =
  /(?:https?:\/\/)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/([A-Za-z0-9-]+)/gi;

/**
 * @description Handles list for shared utility behavior.
 * @param values - Input values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeList(values: string[] | undefined): string[] {
  return (values ?? [])
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 0);
}

/**
 * @description Checks whether placeholder term meets expected conditions for shared utility behavior.
 * @param term - Input term required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isPlaceholderTerm(term: string): boolean {
  if (!term) return true;
  if (term.includes("*")) return true;
  if (/^slur_\d+$/i.test(term)) return true;
  if (/^nsfw_\d+$/i.test(term)) return true;
  return false;
}

/**
 * @description Handles keyword list for shared utility behavior.
 * @param values - Input values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeKeywordList(values: string[] | undefined): string[] {
  return normalizeList(values).filter((term) => !isPlaceholderTerm(term));
}

/**
 * @description Loads private list for shared utility behavior.
 * @param filePath - Input file path required to load required data.
 * @returns Returns the computed result for this routine.
 */
function loadPrivateList(filePath?: string): string[] {
  if (!filePath) return [];
  const resolved = path.isAbsolute(filePath)
    ? filePath
    : path.join(process.cwd(), filePath);
  if (!fs.existsSync(resolved)) return [];
  return fs
    .readFileSync(resolved, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.toLowerCase());
}

/**
 * @description Handles reg exp for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @description Handles separators for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function collapseSeparators(text: string): string {
  return text
    .replace(/([a-z0-9])[^a-z0-9]+(?=[a-z0-9])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @description Handles text for shared utility behavior.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeText(input: string) {
  const nfkc = input.normalize("NFKC").replace(ZERO_WIDTH_RE, "");
  const lower = nfkc.toLowerCase();
  const leet = lower.replace(/[013457@$]/g, (c) => LEET_MAP[c] ?? c);

  const codeBlocks = leet.match(CODE_BLOCK_RE) ?? [];
  const codeText = codeBlocks.join(" ");
  const withoutCode = leet.replace(CODE_BLOCK_RE, " ");

  const normalized = withoutCode.replace(/\s+/g, " ").trim();
  const collapsed = collapseSeparators(withoutCode);
  const codeNormalized = codeText.replace(/\s+/g, " ").trim();
  const rawNormalized = lower.replace(/\s+/g, " ").trim();

  return { normalized, collapsed, codeNormalized, rawNormalized };
}

/**
 * @description Builds word regex for shared utility behavior.
 * @param term - Input term required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildWordRegex(term: string): RegExp {
  const escaped = escapeRegExp(term);
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
}

/**
 * @description Handles logic for shared utility behavior.
 * @param values - Input values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function unique(values: string[]): string[] {
  return Array.from(new Set(values));
}

/**
 * @description Handles keywords for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param terms - Input terms required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function matchKeywords(text: string, terms: string[]): string[] {
  const hits: string[] = [];
  for (const term of terms) {
    if (!term) continue;
    const regex = buildWordRegex(term);
    if (regex.test(text)) hits.push(term);
  }
  return hits;
}

/**
 * @description Handles partial for shared utility behavior.
 * @param collapsedText - Input collapsed text required to run this routine.
 * @param terms - Input terms required to run this routine.
 * @param minLength - Input min length required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function matchPartial(collapsedText: string, terms: string[], minLength = 4): string[] {
  const hits: string[] = [];
  for (const term of terms) {
    if (!term) continue;
    const collapsedTerm = term.replace(/[^a-z0-9]/g, "");
    if (collapsedTerm.length >= minLength && collapsedText.includes(collapsedTerm)) {
      hits.push(term);
    }
  }
  return hits;
}

/**
 * @description Handles regex matches for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param pattern - Input pattern required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function countRegexMatches(text: string, pattern?: RegExp): number {
  if (!pattern) return 0;
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  let count = 0;
  for (const _ of text.matchAll(regex)) {
    count += 1;
  }
  return count;
}

/**
 * @description Handles invite codes for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractInviteCodes(text: string): string[] {
  const codes: string[] = [];
  for (const match of text.matchAll(INVITE_CODE_RE)) {
    if (match[1]) codes.push(match[1].toLowerCase());
  }
  return codes;
}

/**
 * @description Handles valid i pv4 for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param pattern - Input pattern required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function matchValidIPv4(text: string, pattern?: RegExp): number {
  if (!pattern) return 0;
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  let count = 0;
  for (const match of text.matchAll(regex)) {
    const candidate = match[0];
    const parts = candidate.split(".");
    if (parts.length !== 4) continue;
    const valid = parts.every((part) => {
      if (!/^\d{1,3}$/.test(part)) return false;
      const num = Number(part);
      return num >= 0 && num <= 255;
    });
    if (valid) count += 1;
  }
  return count;
}

/**
 * @description Handles discord timestamps for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function maskDiscordTimestamps(text: string): { masked: string; replacements: string[] } {
  const replacements: string[] = [];
  const masked = text.replace(DISCORD_TIMESTAMP_RE, (match) => {
    const token = `__TS_${replacements.length}__`;
    replacements.push(match);
    return token;
  });
  return { masked, replacements };
}

/**
 * @description Handles run for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function longestRun(text: string): number {
  let max = 1;
  let current = 1;
  for (let i = 1; i < text.length; i += 1) {
    if (text[i] === text[i - 1]) {
      current += 1;
      if (current > max) max = current;
    } else {
      current = 1;
    }
  }
  return max;
}

/**
 * @description Checks whether gibberish meets expected conditions for shared utility behavior.
 * @param content - Input content required to evaluate the current condition.
 * @param spamCfg - Input spam cfg required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isGibberish(content: string, spamCfg: NormalizedConfig["spam"]): boolean {
  const cleaned = content
    .normalize("NFKC")
    .toLowerCase()
    .replace(/<@!?\d+>|<@&\d+>|<#\d+>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return false;

  const tokens = cleaned.split(" ").filter(Boolean);
  const longTokens = tokens.filter((token) => token.length >= spamCfg.gibberishMinLength);
  if (!longTokens.length) return false;

  for (const token of longTokens) {
    const vowels = (token.match(/[aeiouy]/g) ?? []).length;
    const vowelRatio = vowels / token.length;
    const runRatio = longestRun(token) / token.length;

    if (
      vowelRatio < spamCfg.gibberishVowelRatio ||
      runRatio >= spamCfg.gibberishMaxRunRatio
    ) {
      return true;
    }
  }

  return false;
}

/**
 * @description Handles pii for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param patterns - Input patterns required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function redactPII(text: string, patterns: CompiledRegex): string {
  const { masked, replacements } = maskDiscordTimestamps(text);
  let redacted = masked;
  const list = [
    patterns.email,
    patterns.phone,
    patterns.ipv4,
    patterns.invite,
    patterns.address,
  ].filter(Boolean) as RegExp[];

  for (const pattern of list) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const regex = new RegExp(pattern.source, flags);
    redacted = redacted.replace(regex, "[REDACTED]");
  }

  for (let i = 0; i < replacements.length; i += 1) {
    redacted = redacted.replace(`__TS_${i}__`, replacements[i]);
  }

  return redacted;
}

/**
 * @description Checks whether likely english meets expected conditions for shared utility behavior.
 * @param text - Input text required to evaluate the current condition.
 * @param englishWords - Input english words required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isLikelyEnglish(text: string, englishWords: Set<string>): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 12) return true;

  const cleaned = trimmed.replace(/[^a-z\s]/gi, " ");
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 4) return true;

  const commonHits = words.filter((word) => englishWords.has(word.toLowerCase())).length;
  const asciiLetters = (trimmed.match(/[a-z]/gi) || []).length;
  const nonAsciiLetters = (trimmed.match(/[^\x00-\x7F]/g) || []).length;
  const asciiRatio = asciiLetters / Math.max(1, asciiLetters + nonAsciiLetters);

  return commonHits >= 2 || asciiRatio > 0.6;
}

interface CompiledRegex {
  email?: RegExp;
  phone?: RegExp;
  ipv4?: RegExp;
  invite?: RegExp;
  address?: RegExp;
  scamPhrases: RegExp[];
}

interface NormalizedConfig {
  enabled: boolean;
  modQueueChannelId?: string;
  logChannelId?: string;
  ignoreChannelIds: string[];
  ignoreRoleIds: string[];
  allowInviteCodes: string[];
  actions: {
    deleteThreshold: number;
    modQueueThreshold: number;
    warnThreshold: number;
    timeoutMinutes: number;
    repeatOffenseThreshold: number;
  };
  scoring: {
    nsfw: number;
    hate: number;
    pii: number;
    exploits: number;
    ads: number;
    spam: number;
    english: number;
  };
  spam: {
    repeatWindowMs: number;
    repeatCountThreshold: number;
    burstWindowMs: number;
    burstCountThreshold: number;
    mentionThreshold: number;
    highRateScore: number;
    repeatScore: number;
    mentionScore: number;
    gibberishScore: number;
    gibberishMinLength: number;
    gibberishVowelRatio: number;
    gibberishMaxRunRatio: number;
  };
  keywords: {
    pii: string[];
    hate: string[];
    nsfw: string[];
    exploits: string[];
    ads: string[];
  };
  regex: CompiledRegex;
  allowList: {
    englishWords: Set<string>;
    context: string[];
    contextScoreReduction: number;
  };
  privateLists?: ModerationFilterConfig["privateLists"];
}

export class SpamTracker {
  private userHistory = new Map<
    string,
    { timestamps: number[]; hashes: { hash: string; time: number }[] }
  >();

    /**
 * @description Handles logic for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @param messageHash - Input message hash required to run this routine.
 * @param now - Input now required to run this routine.
 * @param cfg - Input cfg required to run this routine.
 * @returns Returns the computed result for this routine.
 */
public record(userId: string, messageHash: string, now: number, cfg: NormalizedConfig["spam"]) {
    const entry = this.userHistory.get(userId) ?? { timestamps: [], hashes: [] };

    entry.timestamps = entry.timestamps.filter((t) => now - t < cfg.burstWindowMs);
    entry.hashes = entry.hashes.filter((h) => now - h.time < cfg.repeatWindowMs);

    entry.timestamps.push(now);
    entry.hashes.push({ hash: messageHash, time: now });

    this.userHistory.set(userId, entry);

    const recentCount = entry.timestamps.length;
    const repeatCount = entry.hashes.filter((h) => h.hash === messageHash).length;

    return { recentCount, repeatCount };
  }
}

export class OffenseTracker {
  private offenses = new Map<string, number>();

    /**
 * @description Handles logic for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @returns Returns the computed result for this routine.
 */
public bump(userId: string): number {
    const current = this.offenses.get(userId) ?? 0;
    const next = current + 1;
    this.offenses.set(userId, next);
    return next;
  }
}

export class ModerationFilterService {
  private config: NormalizedConfig | null;
  private spamTracker = new SpamTracker();
  private offenseTracker = new OffenseTracker();

    /**
 * @description Initializes ModerationFilterService with dependencies required for shared utility behavior.
 * @param rawConfig - Input raw config required to run this routine.
 */
constructor(rawConfig?: ModerationFilterConfig) {
    this.config = rawConfig ? this.normalizeConfig(rawConfig) : null;
  }

    /**
 * @description Retrieves config for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
public getConfig(): NormalizedConfig | null {
    return this.config;
  }

    /**
 * @description Checks whether enabled meets expected conditions for shared utility behavior.
 * @returns True when the check passes; otherwise false.
 */
public isEnabled(): boolean {
    return Boolean(this.config?.enabled);
  }

    /**
 * @description Handles content for shared utility behavior.
 * @param content - Input content required to run this routine.
 * @returns Returns the computed result for this routine.
 */
public evaluateContent(content: string): ModerationFilterEvaluation {
    const cfg = this.config;
    if (!cfg) {
      return {
        score: 0,
        hits: {
          pii: [],
          hate: [],
          nsfw: [],
          exploits: [],
          ads: [],
          regex: {
            email: 0,
            phone: 0,
            ipv4: 0,
            invite: 0,
            address: 0,
            scam: 0,
          },
          englishOnly: false,
        },
        normalizedHash: "",
        redacted: content,
        isEnglish: true,
        contextMatches: [],
        flags: { nsfw: false, pii: false },
      };
    }

    const { normalized, collapsed, codeNormalized, rawNormalized } = normalizeText(content);
    const normalizedHash = crypto
      .createHash("sha256")
      .update(normalized)
      .digest("hex");

    const allowContext = cfg.allowList.context.filter((phrase) =>
      rawNormalized.includes(phrase)
    );

    const baseHits = {
      pii: matchKeywords(normalized, cfg.keywords.pii),
      hate: matchKeywords(normalized, cfg.keywords.hate),
      nsfw: matchKeywords(normalized, cfg.keywords.nsfw),
      exploits: matchKeywords(normalized, cfg.keywords.exploits),
      ads: matchKeywords(normalized, cfg.keywords.ads),
    };

    const partialHits = {
      nsfw: matchPartial(collapsed, cfg.keywords.nsfw, 5),
      exploits: matchPartial(collapsed, cfg.keywords.exploits),
      hate: matchPartial(collapsed, cfg.keywords.hate),
    };

    const codeHits = {
      pii: matchKeywords(codeNormalized, cfg.keywords.pii),
      hate: matchKeywords(codeNormalized, cfg.keywords.hate),
      nsfw: matchKeywords(codeNormalized, cfg.keywords.nsfw),
      exploits: matchKeywords(codeNormalized, cfg.keywords.exploits),
      ads: matchKeywords(codeNormalized, cfg.keywords.ads),
    };

    const allHits = {
      pii: unique([...baseHits.pii, ...codeHits.pii]),
      hate: unique([...baseHits.hate, ...partialHits.hate, ...codeHits.hate]),
      nsfw: unique([...baseHits.nsfw, ...partialHits.nsfw, ...codeHits.nsfw]),
      exploits: unique([
        ...baseHits.exploits,
        ...partialHits.exploits,
        ...codeHits.exploits,
      ]),
      ads: unique([...baseHits.ads, ...codeHits.ads]),
    };

    const regex = cfg.regex;
    const rawMasked = maskDiscordTimestamps(rawNormalized).masked;
    const regexCounts = {
      email: countRegexMatches(rawMasked, regex.email),
      phone: countRegexMatches(rawMasked, regex.phone),
      ipv4: matchValidIPv4(rawMasked, regex.ipv4),
      invite: countRegexMatches(rawMasked, regex.invite),
      address: countRegexMatches(rawMasked, regex.address),
      scam: regex.scamPhrases.reduce(
        (sum, pattern) => sum + countRegexMatches(rawMasked, pattern),
        0
      ),
    };

    const allowedInvites = cfg.allowInviteCodes;
    if (regex.invite && allowedInvites.length > 0) {
      const codes = extractInviteCodes(rawMasked);
      const blockedCodes = codes.filter((code) => !allowedInvites.includes(code));
      regexCounts.invite = blockedCodes.length;
    }

    const hits: ModerationFilterHits = {
      pii: allHits.pii,
      hate: allHits.hate,
      nsfw: allHits.nsfw,
      exploits: allHits.exploits,
      ads: allHits.ads,
      regex: regexCounts,
      englishOnly: false,
    };

    let score = 0;
    if (hits.nsfw.length) score += cfg.scoring.nsfw;
    if (hits.hate.length) score += cfg.scoring.hate;
    if (
      hits.pii.length ||
      regexCounts.email > 0 ||
      regexCounts.phone > 0 ||
      regexCounts.ipv4 > 0 ||
      regexCounts.address > 0
    ) {
      score += cfg.scoring.pii;
    }
    if (hits.exploits.length) score += cfg.scoring.exploits;
    if (hits.ads.length || regexCounts.invite > 0 || regexCounts.scam > 0) {
      score += cfg.scoring.ads;
    }

    const isEnglish = isLikelyEnglish(rawNormalized, cfg.allowList.englishWords);
    if (!isEnglish) {
      hits.englishOnly = true;
      score += cfg.scoring.english;
    }

    if (allowContext.length > 0 && cfg.allowList.contextScoreReduction > 0) {
      score = Math.max(0, score - cfg.allowList.contextScoreReduction);
    }

    const hasNonCodeHits =
      baseHits.pii.length ||
      baseHits.hate.length ||
      baseHits.nsfw.length ||
      baseHits.exploits.length ||
      baseHits.ads.length ||
      regexCounts.email > 0 ||
      regexCounts.phone > 0 ||
      regexCounts.address > 0 ||
      regexCounts.invite > 0 ||
      regexCounts.scam > 0;

    const hasCodeHits =
      codeHits.pii.length ||
      codeHits.hate.length ||
      codeHits.nsfw.length ||
      codeHits.exploits.length ||
      codeHits.ads.length;

    if (!hasNonCodeHits && hasCodeHits) {
      score = Math.floor(score * 0.5);
    }

    const redacted = redactPII(content, regex);

    const flags = {
      nsfw: hits.nsfw.length > 0,
      pii:
        hits.pii.length > 0 ||
        regexCounts.email > 0 ||
        regexCounts.phone > 0 ||
        regexCounts.ipv4 > 0 ||
        regexCounts.address > 0,
    };

    return {
      score,
      hits,
      normalizedHash,
      redacted,
      isEnglish,
      contextMatches: allowContext,
      flags,
    };
  }

    /**
 * @description Handles spam for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @param messageHash - Input message hash required to run this routine.
 * @param mentionCount - Input mention count required to run this routine.
 * @param hasMassMention - Input has mass mention required to run this routine.
 * @param content - Input content required to run this routine.
 * @returns Returns the computed result for this routine.
 */
public scoreSpam(
    userId: string,
    messageHash: string,
    mentionCount: number,
    hasMassMention: boolean,
    content: string
  ): SpamScoreResult {
    const cfg = this.config;
    if (!cfg) {
      return {
        score: 0,
        reasons: [],
        recentCount: 0,
        repeatCount: 0,
        mentionCount,
        hasMassMention,
        gibberish: false,
      };
    }

    const now = Date.now();
    const { recentCount, repeatCount } = this.spamTracker.record(
      userId,
      messageHash,
      now,
      cfg.spam
    );

    const reasons: string[] = [];
    let score = 0;

    if (cfg.spam.repeatScore > 0 && repeatCount >= cfg.spam.repeatCountThreshold) {
      score += cfg.spam.repeatScore;
      reasons.push("Repeated messages");
    }

    if (cfg.spam.highRateScore > 0 && recentCount >= cfg.spam.burstCountThreshold) {
      score += cfg.spam.highRateScore;
      reasons.push("High message rate");
    }

    if (
      cfg.spam.mentionScore > 0 &&
      (mentionCount >= cfg.spam.mentionThreshold || hasMassMention)
    ) {
      score += cfg.spam.mentionScore;
      reasons.push("Mass mentions");
    }

    const gibberish = cfg.spam.gibberishScore > 0 && isGibberish(content, cfg.spam);
    if (gibberish) {
      score += cfg.spam.gibberishScore;
      reasons.push("Incoherent message");
    }

    return {
      score,
      reasons,
      recentCount,
      repeatCount,
      mentionCount,
      hasMassMention,
      gibberish,
    };
  }

    /**
 * @description Handles action for shared utility behavior.
 * @param evaluation - Input evaluation required to run this routine.
 * @param spam - Input spam required to run this routine.
 * @returns Returns the computed result for this routine.
 */
public decideAction(
    evaluation: ModerationFilterEvaluation,
    spam: SpamScoreResult
  ): ModerationDecision {
    const cfg = this.config;
    if (!cfg) {
      return {
        ...evaluation,
        action: "allow",
        reason: "Filter disabled",
        spam,
        totalScore: evaluation.score,
      };
    }

    let action: ModFilterAction = "allow";
    let reason = "Clean";
    const totalScore = evaluation.score + spam.score;

    if (evaluation.flags.nsfw) {
      action = "delete";
      reason = "NSFW";
    } else if (evaluation.flags.pii) {
      action = "delete";
      reason = "PII";
    } else if (totalScore >= cfg.actions.deleteThreshold) {
      action = "delete";
      reason = "High score";
    } else if (totalScore >= cfg.actions.modQueueThreshold) {
      action = "mod-queue";
      reason = "Needs review";
    } else if (totalScore >= cfg.actions.warnThreshold) {
      action = "warn";
      reason = "Low score";
    }

    if (action === "allow" && spam.score > 0) {
      action = totalScore >= cfg.actions.modQueueThreshold ? "mod-queue" : "warn";
      reason = "Spam";
    }

    return {
      ...evaluation,
      action,
      reason,
      spam,
      totalScore,
    };
  }

    /**
 * @description Handles offense for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @returns Returns the computed result for this routine.
 */
public bumpOffense(userId: string): number {
    return this.offenseTracker.bump(userId);
  }

    /**
 * @description Handles config for shared utility behavior.
 * @param raw - Input raw required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private normalizeConfig(raw: ModerationFilterConfig): NormalizedConfig {
    const defaultActions = {
      deleteThreshold: 90,
      modQueueThreshold: 50,
      warnThreshold: 30,
      timeoutMinutes: 10,
      repeatOffenseThreshold: 3,
    };
    const defaultScoring = {
      nsfw: 100,
      hate: 90,
      pii: 80,
      exploits: 70,
      ads: 45,
      spam: 35,
      english: 10,
    };
    const defaultSpam = {
      repeatWindowMs: 30000,
      repeatCountThreshold: 2,
      burstWindowMs: 60000,
      burstCountThreshold: 8,
      mentionThreshold: 5,
      highRateScore: 0,
      repeatScore: 0,
      mentionScore: 0,
      gibberishScore: 0,
      gibberishMinLength: 8,
      gibberishVowelRatio: 0.2,
      gibberishMaxRunRatio: 0.6,
    };

    const privateSlurs = loadPrivateList(raw.privateLists?.slursPath);
    const privateNsfw = loadPrivateList(raw.privateLists?.nsfwPath);

    const keywords = {
      pii: normalizeKeywordList(raw.keywords?.pii),
      hate: unique([...normalizeKeywordList(raw.keywords?.hate), ...privateSlurs]),
      nsfw: unique([...normalizeKeywordList(raw.keywords?.nsfw), ...privateNsfw]),
      exploits: normalizeKeywordList(raw.keywords?.exploits),
      ads: normalizeKeywordList(raw.keywords?.ads),
    };

    const regex = {
      email: raw.regex?.email ? new RegExp(raw.regex.email, "i") : undefined,
      phone: raw.regex?.phone ? new RegExp(raw.regex.phone, "i") : undefined,
      ipv4: raw.regex?.ipv4 ? new RegExp(raw.regex.ipv4, "i") : undefined,
      invite: raw.regex?.invite ? new RegExp(raw.regex.invite, "i") : undefined,
      address: raw.regex?.address ? new RegExp(raw.regex.address, "i") : undefined,
      scamPhrases: (raw.regex?.scamPhrases ?? []).map((value) => new RegExp(value, "i")),
    };

    const englishWords = new Set(normalizeList(raw.allowList?.englishWords));
    const context = normalizeList(raw.allowList?.context);

    const scoring = { ...defaultScoring, ...raw.scoring };
    const spam = { ...defaultSpam, ...raw.spam };

    if (raw.spam?.repeatScore === undefined && spam.repeatScore === 0) {
      spam.repeatScore = scoring.spam;
    }
    if (raw.spam?.gibberishScore === undefined && spam.gibberishScore === 0) {
      spam.gibberishScore = scoring.spam;
    }

    return {
      enabled: raw.enabled !== false,
      modQueueChannelId: raw.modQueueChannelId,
      logChannelId: raw.logChannelId,
      ignoreChannelIds: (raw.ignoreChannelIds ?? []).map(String),
      ignoreRoleIds: (raw.ignoreRoleIds ?? []).map(String),
      allowInviteCodes: normalizeList(raw.allowInviteCodes),
      actions: { ...defaultActions, ...raw.actions },
      scoring,
      spam,
      keywords,
      regex,
      allowList: {
        englishWords,
        context,
        contextScoreReduction: raw.allowList?.contextScoreReduction ?? 15,
      },
      privateLists: raw.privateLists,
    };
  }
}
