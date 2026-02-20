/**
 * @file src/events/client/RainbowRoleEvent.ts
 * @description Starts an infinite rainbow role loop when the client is ready.
 */
import { Events, Role } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

const RAINBOW_GUILD_ID = "1371898163446808577";
const RAINBOW_ROLE_IDS = ["1371939141176262819", "1372164601659129907"];
const UPDATE_INTERVAL_MS = 2000;

/**
 * @description Waits for the requested delay.
 * @param ms - Input ms required to delay execution.
 * @returns Resolves when the routine has finished.
 */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @description Converts HSL hue into a Discord color integer.
 * @param hue - Input hue required to compute output.
 * @returns Returns the computed result for this routine.
 */
function hslToDiscordColor(hue: number): number {
  const h = hue / 360;
  const s = 1;
  const l = 0.5;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = hueToRgb(p, q, h + 1 / 3);
  const g = hueToRgb(p, q, h);
  const b = hueToRgb(p, q, h - 1 / 3);
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}

/**
 * @description Converts hue segment to RGB channel.
 * @param p - Input p required to compute output.
 * @param q - Input q required to compute output.
 * @param t - Input t required to compute output.
 * @returns Returns the computed result for this routine.
 */
function hueToRgb(p: number, q: number, t: number): number {
  let value = t;
  if (value < 0) value += 1;
  if (value > 1) value -= 1;
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
}

export default class RainbowRoleEvent extends Event {
    /**
 * @description Initializes RainbowRoleEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Start rainbow role color cycle when client is ready",
      once: true,
    });
  }

    /**
 * @description Executes rainbow role loop for configured roles.
 * @returns Resolves when the routine has finished.
 */
async Execute(): Promise<void> {
    try {
      const guild = await this.client.guilds.fetch(RAINBOW_GUILD_ID);
      const roles: Role[] = [];

      for (const roleId of RAINBOW_ROLE_IDS) {
        const role = await guild.roles.fetch(roleId);
        if (role) {
          roles.push(role);
        } else {
          logger.warn("[RainbowRoleEvent] Could not find role", { roleId });
        }
      }

      if (!roles.length) {
        logger.error("[RainbowRoleEvent] No valid roles found.");
        return;
      }

      logger.info(`[RainbowRoleEvent] Started rainbow loop for ${roles.length} role(s).`);

      let hue = 0;
      let roleIndex = 0;

      while (true) {
        const role = roles[roleIndex];
        const color = hslToDiscordColor(hue);

        try {
          await role.edit({ color, reason: "Rainbow loop" });
        } catch (err) {
          logger.error("[RainbowRoleEvent] Failed to update role color", {
            roleId: role.id,
            error: err,
          });
        }

        roleIndex = (roleIndex + 1) % roles.length;
        if (roleIndex === 0) {
          hue = (hue + 1) % 360;
        }

        await wait(UPDATE_INTERVAL_MS);
      }
    } catch (err) {
      logger.error("[RainbowRoleEvent] Rainbow loop failed to start", err);
    }
  }
}
