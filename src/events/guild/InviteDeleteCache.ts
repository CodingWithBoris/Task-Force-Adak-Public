import { Events, Invite } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";

export default class InviteDeleteCache extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.InviteDelete,
      description: "Updates invite cache on invite deletion.",
      once: false,
    });
  }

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
