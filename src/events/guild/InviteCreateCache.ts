import { Events, Invite } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";

export default class InviteCreateCache extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.InviteCreate,
      description: "Updates invite cache on invite creation.",
      once: false,
    });
  }

  public async Execute(invite: Invite) {
    const client = this.client as CustomClient;
    const guild = invite.guild;
    if (!guild) return;

    const cached = client.inviteCache.get(guild.id) ?? new Map();
    cached.set(invite.code, invite.uses ?? 0);
    client.inviteCache.set(guild.id, cached);
  }
}
