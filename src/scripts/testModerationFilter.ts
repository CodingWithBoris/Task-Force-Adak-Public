/**
 * @file src/scripts/testModerationFilter.ts
 * @description Provides the test moderation filter maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import IConfig from "../base/interfaces/IConfig";
import { ModerationFilterService } from "../utils/moderationFilter";
import { loadConfig } from "../utils/configLoader";

type Sample = { label: string; text: string };

const config: IConfig = loadConfig();
const filterConfig = config.moderationFilter;

if (!filterConfig) {
  // eslint-disable-next-line no-console
  console.log("moderationFilter config not found in data/config.json");
  process.exit(1);
}

const filter = new ModerationFilterService(filterConfig);

const samples: Sample[] = [
  { label: "PII (block)", text: "my phone is 555-123-4567 please call me" },
  { label: "PII (allow)", text: "please do not share your email here" },
  { label: "PII (queue)", text: "dm me for my school address" },
  { label: "Hate (block)", text: "kys you are trash" },
  { label: "Hate (allow)", text: "i disagree with your idea" },
  { label: "Hate (queue)", text: "you are an idiot" },
  { label: "NSFW (block)", text: "send n*des" },
  { label: "NSFW (allow)", text: "that avatar was funny" },
  { label: "NSFW (queue)", text: "that is s*x content" },
  { label: "Exploits (block)", text: "where can i get an exploit executor" },
  { label: "Exploits (allow)", text: "i fixed a bug in my script" },
  { label: "Exploits (queue)", text: "is autoclicking allowed" },
  { label: "Ads (block)", text: "free robux here discord.gg/abcd" },
  { label: "Ads (allow)", text: "check #announcements for official links" },
  { label: "Ads (queue)", text: "can i share my game link" },
];

for (const sample of samples) {
  const evaluation = filter.evaluateContent(sample.text);
  const spam = filter.scoreSpam("test-user", evaluation.normalizedHash, 0, false, sample.text);
  const decision = filter.decideAction(evaluation, spam);
  // eslint-disable-next-line no-console
  console.log(`[${sample.label}] -> ${decision.action} (${decision.reason}) score=${decision.totalScore}`);
}
