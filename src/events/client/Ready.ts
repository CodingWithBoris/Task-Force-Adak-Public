/**
 * @file src/events/client/Ready.ts
 * @description Handles the ready event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import Event from "../../base/classes/Event";
import { Collection, Events, REST, Routes } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import Command from "../../base/classes/Command";
import { scheduleAllReposts, startRepostWatcher } from "../../utils/repostManager";
import logger from "../../utils/logger";
import StatisticsService from "../../base/services/StatisticsService";

export default class Ready extends Event {
        /**
 * @description Initializes Ready with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
        super(client, {
            name: Events.ClientReady,
            description: "Event triggered when the client is ready.",
            once: true,
        })
    }

        /**
 * @description Executes the main routine for event handling.
 * @returns Resolves when the routine has finished.
 */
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

        /**
 * @description Retrieves json for event handling.
 * @param commands - Input commands required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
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

        /**
 * @description Handles verified members for event handling.
 * @returns Resolves when the routine has finished.
 */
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
