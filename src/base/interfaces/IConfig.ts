/**
 * @file src/base/interfaces/IConfig.ts
 * @description Declares the i config interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
export default interface IConfig {
  token: string;
  clientId: string;
  guildId: string;
  OPENAI_API_KEY: string;
  mongoURI: string;
  muteRoleId: string;
  warningReasons: string[];
  warningReasonsServer?: string[];
  warningReasonsEvent?: string[];
  warningReasonsOfficer?: string[];
  waitingRoom: string;
  offices: string[];
  Departments: {
    [key: string]: string | { [sub: string]: string };
  };
  departments?: Record<string, string>;
  subDepartments?: Record<string, Record<string, string>>;
  departmentRanks?: Record<
    string,
    {
      lead?: string;
      senior?: string;
      officers?: string;
      junior?: string;
      subDepartments?: Record<
        string,
        {
          senior?: string;
          officers?: string;
          junior?: string;
        }
      >;
    }
  >;
  departmentSheetName?: string;
  roleOrder: string[];
  roleRoles: Record<string, string | string[]>;
  classRoles: Record<string, string>;
  trainingRoles?: Record<string, string>;
  trainingSheetName?: string;
  trainingSyncCron?: string;
  promotionPaths: Record<string, string[]>;
  sheetDbId: string;
  importSheetName: string;
  googleServiceAccountFile?: string;
  sheetDbBaseUrl: string;

  /** New lowercase versions from config.json */
  rankOrder?: string[];
  rankRoles?: Record<string, string>;
  /** Legacy uppercase variants kept for backward compatibility */
  RankOrder?: string[];
  RankSystem?: Record<string, string>;
  VerifiedRoleId: string;
  MemberRoleId: string;
  RankGenre?: {
    Hicom?: string;
    Commissioned?: string;
    SeniorNCO?: string;
    NCO?: string;
    Enlisted?: string;
  };
  UnverifiedRoleId: string;

  Companies?: Record<string, string>;
  companies: Record<string, string>;
  platoons?: Record<string, Record<string, string>>;
  // Optional leadership roles per company: platoonRoles[Commander|Sergeant][Company] = roleId
  platoonRoles?: {
    Commander?: Record<string, string>;
    Sergeant?: Record<string, string>;
  };

  Moderation: {
    Channels: {
      internalCase: string;
      punishmentLogs: string | string[];
      blacklistLogs: string;
    };
  };

  // Ticket system additions:
  supportChannelId?: string;
  ticketCategoryId?: string;
  transcriptionChannelId?: string;
  rulesChannelId: string;
  informationChannelId?: string;
  officerDocumentsChannelId?: string;
  applicationChannelId?: string;
  applicationReviewChannelId?: string;
  eventRequestChannelId?: string;
  loreTheaterChannelId?: string;
  chefFoodChannelId?: string;
  ticketHelpers?: string;
  welcomeChannelId?: string;
  goodbyeChannelId?: string;
  private: string;

  announcementRoles?: {
    misc: string;
    minor: string;
    server: string;
    bunkerRaid: string;
    bunkerHelper: string;
    chef: string;
  };
  logChannelIds: string[];
  modLogChannelIds?: {
    qoutaLog?: string;
    messageLog?: string;
    nicknameLog?: string;
    channelLog?: string;
    moderationLog?: string;
    voiceLog?: string;
    joinLeaveLog?: string;
  };
  guildBackup?: {
    enabled?: boolean;
    cron?: string;
    retentionDays?: number;
    runOnStart?: boolean;
    includeBots?: boolean;
    includeThreads?: boolean;
    includeEmojis?: boolean;
    includeStickers?: boolean;
  };
  moderationFilter?: {
    enabled?: boolean;
    modQueueChannelId?: string;
    logChannelId?: string;
    ignoreChannelIds?: string[];
    ignoreRoleIds?: string[];
    allowInviteCodes?: string[];
    actions?: {
      deleteThreshold?: number;
      modQueueThreshold?: number;
      warnThreshold?: number;
      timeoutMinutes?: number;
      repeatOffenseThreshold?: number;
    };
    scoring?: {
      nsfw?: number;
      hate?: number;
      pii?: number;
      exploits?: number;
      ads?: number;
      spam?: number;
      english?: number;
    };
    spam?: {
      repeatWindowMs?: number;
      repeatCountThreshold?: number;
      burstWindowMs?: number;
      burstCountThreshold?: number;
      mentionThreshold?: number;
      highRateScore?: number;
      repeatScore?: number;
      mentionScore?: number;
      gibberishScore?: number;
      gibberishMinLength?: number;
      gibberishVowelRatio?: number;
      gibberishMaxRunRatio?: number;
    };
    keywords?: {
      pii?: string[];
      hate?: string[];
      nsfw?: string[];
      exploits?: string[];
      ads?: string[];
    };
    regex?: {
      email?: string;
      phone?: string;
      ipv4?: string;
      invite?: string;
      address?: string;
      scamPhrases?: string[];
    };
    allowList?: {
      englishWords?: string[];
      context?: string[];
      contextScoreReduction?: number;
    };
    privateLists?: {
      slursPath?: string;
      nsfwPath?: string;
    };
  };
  logRoleIds?: string[];
  eventChannels?: Record<string, string>;
  autoReactChannels?: string[];
  eventQuota?: {
    reportChannelId: string;
    requiredPerWeek?: number;
    cron?: string;
    timezone?: string;
    weekStartsOn?: "monday" | "sunday";
    autoLogEnabled?: boolean;
    autoLogChannelIds?: string[];
  };
  aiChannels?: string[];
  gifResponder?: {
    enabled?: boolean;
    channelId?: string;
    randomGifs?: string[];
    triggers?: Record<string, string | string[]>;
    stickerTriggers?: Record<string, string | string[]>;
  };
  stickerCounters?: Array<{
    channelId: string;
    stickerId: string;
    messageId?: string;
    label?: string;
    enabled?: boolean;
  }>;
  RanksSeperator: string;
  CompanySeperator: string;
  TrainingSeperator: string;
  MiscellaneousSeperator: string;
  FactionSeperator?: string;
  ClassesSeperator?: string;
  Reserves: string;
  alliedFactionPostfixes?: Record<string, string>;

  // Utility repost channel
  repostChannelId?: string;
  RepostChannelId?: string;
  spamChannel: string;

  stt?: {
    provider?: "deepgram" | "openai" | "google" | "null";
    apiKey?: string;
    language?: string;
    model?: string;
  };

  rgeRequests?: {
    requestChannelId: string;
    forumChannelId: string;
    forumTagIds: {
      completed: string;
      inConstruction: string;
      urban: string;
      rural: string;
      misc: string;
    };
  };

  caseSystem?: {
    reviewChannelId: string;
    externalForumChannelId: string;
    foreignForumChannelId: string;
    logChannelId: string;
    tagIds: {
      completed: string;
      underCase: string;
      halted: string;
      reported: string;
    };
    weeklySyncCron?: string;
    docTemplateId?: string;
    externalDocTemplateId?: string;
    foreignDocTemplateId?: string;
    docFolderId?: string;
    externalDocFolderId?: string;
    foreignDocFolderId?: string;
    supportsAllDrives?: boolean;
  };

  loreTheaterSystem?: {
    docTemplateId?: string;
    docFolderId?: string;
    supportsAllDrives?: boolean;
  };

  googleOAuth?: {
    clientFile?: string;
    refreshToken?: string;
  };

  formsAutoGrade?: {
    pollCron?: string;
    logChannelId: string;
    forms: Array<{
      name: string;
      formId: string;
      responseSheetId?: string;
      responseSheetName?: string;
      respondentColumn?: number | string;
      scoreColumn?: string;
      passThreshold?: number;
      aiMaxScore?: number;
      autoScoreMax?: number;
      freeResponseQuestions?: string[];
    }>;
  };

  configEditorsRoleIds?: string[];
  configEditLogChannelId?: string;

  events?: {
    dateOrder?: "DMY" | "MDY";
    formatOptions?: {
      eventTypes?: string[];
      genres?: string[];
      strictness?: string[];
      maps?: string[];
    };
    attendanceReminders?: {
      enabled?: boolean;
      leadMinutes?: number;
      pollIntervalMs?: number;
    };
    googleCalendar?: {
      enabled?: boolean;
      defaultDurationMinutes?: number;
    };
    pingRoles?:
      | Array<{
          label: string;
          roleId: string;
        }>
      | {
          global?: Array<{
            label: string;
            roleId: string;
          }>;
          event?: Array<{
            label: string;
            roleId: string;
          }>;
          training?: Array<{
            label: string;
            roleId: string;
          }>;
          operation?: Array<{
            label: string;
            roleId: string;
          }>;
        };
  };
}
