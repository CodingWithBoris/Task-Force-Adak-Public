/**
 * @file src/utils/roblox.ts
 * @description Provides reusable roblox utilities that centralize shared helper behavior used throughout TF-A features.
 */
export interface RobloxProfile {
  id: number;
  name?: string;
  displayName?: string;
  description?: string;
  created?: string;
}

/**
 * @description Fetches roblox user id for shared utility behavior.
 * @param username - Input username required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
export async function fetchRobloxUserId(username: string): Promise<number> {
  const response = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: false }),
  });

  if (!response.ok) {
    throw new Error(`Roblox username lookup failed: ${response.status}`);
  }

  const data = (await response.json()) as { data: Array<{ id: number; name: string }> };
  const entry = data.data?.[0];
  if (!entry) {
    throw new Error("Roblox user not found");
  }
  return entry.id;
}

/**
 * @description Fetches roblox profile for shared utility behavior.
 * @param userId - Input user id required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
export async function fetchRobloxProfile(userId: number): Promise<RobloxProfile> {
  const response = await fetch(`https://users.roblox.com/v1/users/${userId}`);
  if (!response.ok) {
    throw new Error(`Roblox profile fetch failed: ${response.status}`);
  }
  const data = (await response.json()) as Partial<RobloxProfile>;
  return {
    id: userId,
    name: data.name,
    displayName: data.displayName,
    description: data.description,
    created: data.created,
  };
}
