/**
 * @file src/events/guild/InviteCreateCache.ts
 * @description Handles the invite create cache event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Invite } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";

export default class InviteCreateCache extends Event {
    /**
 * @description Initializes InviteCreateCache with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.InviteCreate,
      description: "Updates invite cache on invite creation.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param invite - Input invite required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(invite: Invite) {
    const client = this.client as CustomClient;
    const guild = invite.guild;
    if (!guild) return;

    const cached = client.inviteCache.get(guild.id) ?? new Map();
    cached.set(invite.code, invite.uses ?? 0);
    client.inviteCache.set(guild.id, cached);
  }
}
