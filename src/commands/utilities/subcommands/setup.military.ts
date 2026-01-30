import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import { handleEidSetup } from "../../../utils/eid/eidSetup";

export default class SetupMilitary extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "setup.military" });
  }

  async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    await handleEidSetup(interaction, "military");
  }
}
