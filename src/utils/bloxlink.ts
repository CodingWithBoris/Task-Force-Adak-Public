export interface BloxlinkProfile {
  userId: number;
}

export async function fetchBloxlinkProfile(
  discordId: string,
  apiKey: string,
  guildId?: string,
): Promise<BloxlinkProfile | null> {
  if (!guildId) {
    throw new Error("Bloxlink guild ID is required for lookups.");
  }

  const response = await fetch(`https://api.blox.link/v4/public/guilds/${guildId}/discord-to-roblox/${discordId}`, {
    headers: { Authorization: apiKey },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Bloxlink API error: ${response.status}`);
  }

  const payload = (await response.json().catch(() => null)) as { robloxID?: string | number } | null;
  if (!payload?.robloxID) {
    return null;
  }

  const id = typeof payload.robloxID === "string" ? Number(payload.robloxID) : payload.robloxID;
  if (!id || Number.isNaN(id)) {
    return null;
  }

  return { userId: id };
}
