import Event from "../../base/classes/Event";
import { Collection, Events, REST, Routes } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import Command from "../../base/classes/Command";
import { scheduleAllReposts, startRepostWatcher } from "../../utils/repostManager";
import logger from "../../utils/logger";
import StatisticsService from "../../base/services/StatisticsService";

export default class Ready extends Event {
    constructor(client: CustomClient) {
        super(client, {
            name: Events.ClientReady,
            description: "Event triggered when the client is ready.",
            once: true,
        })
    }

    async Execute(){
        logger.info(`${this.client.user?.tag} is now ready!`);

        const commands: object[] = this.GetJson(this.client.commands);

        const rest = new REST().setToken(this.client.config.token);

        const setCommands: any = await rest.put(
            Routes.applicationGuildCommands(this.client.config.clientId, this.client.config.guildId),
            { body: commands }
        );

        logger.info(`Successfully registered ${setCommands.length} application commands.`);

        // Clear any global commands to prevent duplicate entries in the guild.
        const globalCommands = (await rest.get(
            Routes.applicationCommands(this.client.config.clientId)
        )) as Array<{ id?: string }> | undefined;
        if (globalCommands && globalCommands.length > 0) {
            await rest.put(Routes.applicationCommands(this.client.config.clientId), { body: [] });
            logger.warn(`[Ready] Cleared ${globalCommands.length} global commands to avoid duplicates.`);
        }

        await this.cleanupVerifiedMembers();
        await scheduleAllReposts(this.client);
        startRepostWatcher(this.client);
        await StatisticsService.reconcileVoiceSessions(this.client);
    }

    private GetJson(commands: Collection<string, Command>): object[] {
        const data: object[] = [];

        commands.forEach(command => {
            data.push({
                name: command.name,
                description: command.description,
                options: command.options,
                default_member_permissions: command.default_member_permissions.toString(),
                dm_permission: command.dm_permission,
            })
        })

        return data;
    }

    private async cleanupVerifiedMembers() {
        const cfg = this.client.config;
        if (!cfg.guildId || !cfg.VerifiedRoleId || !cfg.UnverifiedRoleId) {
            return;
        }

        const guild = await this.client.guilds.fetch(cfg.guildId).catch(() => null);
        if (!guild) {
            logger.warn("[Ready] Unable to fetch guild for verified role cleanup.");
            return;
        }

        await guild.members.fetch().catch(() => null);

        const dirtyMembers = guild.members.cache.filter((member) =>
            member.roles.cache.has(cfg.UnverifiedRoleId) && member.roles.cache.has(cfg.VerifiedRoleId),
        );

        if (dirtyMembers.size === 0) {
            return;
        }

        logger.info(`[Ready] Cleaning ${dirtyMembers.size} member(s) who still have the unverified role.`);

        for (const member of dirtyMembers.values()) {
            try {
                await member.roles.remove(cfg.UnverifiedRoleId, "Verified role detected");
            } catch (err) {
                logger.warn(`[Ready] Failed to remove unverified role from ${member.id}`, err);
            }
        }
    }
}
