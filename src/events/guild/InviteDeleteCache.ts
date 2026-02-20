/**
 * @file src/events/guild/InviteDeleteCache.ts
 * @description Handles the invite delete cache event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Invite } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";

export default class InviteDeleteCache extends Event {
    /**
 * @description Initializes InviteDeleteCache with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.InviteDelete,
      description: "Updates invite cache on invite deletion.",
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

    const cached = client.inviteCache.get(guild.id);
    if (!cached) return;
    cached.delete(invite.code);
    client.inviteCache.set(guild.id, cached);
  }
}
