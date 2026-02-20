import {
  ButtonInteraction,
  ContainerBuilder,
  GuildMember,
  MessageFlagsBitField,
  TextDisplayBuilder,
} from "discord.js";
import {
  IdleCompanyKey,
  IdleDepartmentKey,
  IdleSettingKey,
  IdleSubDepartmentKey,
  IdleUpgradeKey,
  getIdleCompanyLabel,
  getIdleDepartmentLabel,
  getIdlePlatoonLabel,
  getIdleSubDepartmentLabel,
  getIdleUpgradeLabel,
  isIdleCompanyKey,
  isIdleDepartmentKey,
  isIdlePlatoonKey,
  isIdleSubDepartmentKey,
  isIdleUpgradeKey,
} from "../../utils/idleGame";
import {
  IdleShopTab,
  IdlePanelMode,
  applyIdlePanelAscend,
  applyIdlePanelCompanyTier,
  applyIdlePanelDepartmentTier,
  applyIdlePanelPlatoonUpgrade,
  applyIdlePanelRebirth,
  applyIdlePanelSettingToggle,
  applyIdlePanelSubDepartmentTier,
  applyIdlePanelUpgrade,
  buildIdlePanelRender,
  canUseIdlePanelSession,
  closeIdlePanelSession,
  getIdlePanelSession,
  getIdlePanelState,
  setIdlePanelCompany,
  setIdlePanelDepartment,
  setIdlePanelMode,
  setIdlePanelShopPage,
  setIdlePanelShopTab,
  touchIdlePanelSession,
} from "../../utils/idlePanel";

const IDLE_REPLY_DELETE_MS = 1000;
const PANEL_MODES: IdlePanelMode[] = [
  "dashboard",
  "shop",
  "settings",
  "leaderboard",
];
const SHOP_TABS: IdleShopTab[] = [
  "upgrades",
  "companies",
  "departments",
  "rebirth",
  "ascend",
];
const SETTING_KEYS: IdleSettingKey[] = [
  "compactNumbers",
  "confirmResets",
  "showUpgradeDescriptions",
];

function autoDeleteIdleButtonReply(interaction: ButtonInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, IDLE_REPLY_DELETE_MS);
}

function isIdlePanelMode(value: string): value is IdlePanelMode {
  return PANEL_MODES.includes(value as IdlePanelMode);
}

function isIdleSettingKey(value: string): value is IdleSettingKey {
  return SETTING_KEYS.includes(value as IdleSettingKey);
}

function isIdleShopTab(value: string): value is IdleShopTab {
  return SHOP_TABS.includes(value as IdleShopTab);
}

function getRuntimeContext(interaction: ButtonInteraction) {
  const isServerBooster =
    interaction.member instanceof GuildMember
      ? Boolean(interaction.member.premiumSince)
      : false;

  return {
    guildPremiumTier: interaction.guild?.premiumTier ?? 0,
    guildBoostCount: interaction.guild?.premiumSubscriptionCount ?? 0,
    isServerBooster,
  };
}

async function updateIdleInteraction(
  interaction: ButtonInteraction,
  render: Awaited<ReturnType<typeof buildIdlePanelRender>>,
): Promise<void> {
  await interaction.update({
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: render.components,
    allowedMentions: { parse: [] },
  });
}

export async function handleIdleButton(interaction: ButtonInteraction): Promise<void> {
  const [prefix, action, sessionId, rawArg] = interaction.customId.split(":");
  if (prefix !== "idle" || !action || !sessionId) return;

  if (interaction.user.bot) {
    await interaction.reply({ content: "Bots cannot use idle controls.", ephemeral: true });
    autoDeleteIdleButtonReply(interaction);
    return;
  }

  const session = getIdlePanelSession(sessionId);
  if (!session) {
    await interaction.reply({ content: "This idle panel expired. Start a new one with /idle.", ephemeral: true });
    autoDeleteIdleButtonReply(interaction);
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({ content: "This idle panel is no longer active.", ephemeral: true });
    autoDeleteIdleButtonReply(interaction);
    return;
  }

  const permissionError = canUseIdlePanelSession(session, interaction.user.id);
  if (permissionError) {
    await interaction.reply({ content: permissionError, ephemeral: true });
    autoDeleteIdleButtonReply(interaction);
    return;
  }

  const guildName = interaction.guild?.name ?? "Server";
  const runtime = getRuntimeContext(interaction);

  if (action === "end") {
    closeIdlePanelSession(session.id);
    const endedContainer = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        ["# Idle Operations V2", `Operator: <@${session.playerUserId}>`, "Status: Session ended."].join("\n"),
      ),
    );
    await interaction.update({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [endedContainer],
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "view") {
    if (!rawArg) {
      await interaction.reply({ content: "Unsupported idle view.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);

    if (
      rawArg === "companies" ||
      rawArg === "departments" ||
      rawArg === "rebirth" ||
      rawArg === "ascend"
    ) {
      const tab = rawArg as IdleShopTab;
      setIdlePanelMode(session, "shop");
      setIdlePanelShopTab(session, tab);

      if ((tab === "rebirth" || tab === "ascend")) {
        const liveState = await getIdlePanelState(session.guildId, session.playerUserId, runtime);
        if (!liveState.settings.confirmResets) {
          const resetResult =
            tab === "rebirth"
              ? await applyIdlePanelRebirth(session.guildId, session.playerUserId, runtime)
              : await applyIdlePanelAscend(session.guildId, session.playerUserId, runtime);

          if (resetResult.ok) {
            setIdlePanelMode(session, "dashboard");
            setIdlePanelShopTab(session, "upgrades");
          }

          const render = await buildIdlePanelRender(session, {
            guildName,
            state: resetResult.state,
            runtime,
            notice: resetResult.ok
              ? `${tab === "rebirth" ? "Rebirth" : "Ascend"} complete.`
              : (resetResult.error ?? `${tab === "rebirth" ? "Rebirth" : "Ascend"} failed.`),
          });
          await updateIdleInteraction(interaction, render);
          return;
        }
      }

      const render = await buildIdlePanelRender(session, {
        guildName,
        runtime,
        notice:
          tab === "companies"
            ? "Shop tab: Companies."
            : tab === "departments"
              ? "Shop tab: Departments."
              : tab === "rebirth"
                ? "Shop tab: Rebirth."
                : "Shop tab: Ascend.",
      });
      await updateIdleInteraction(interaction, render);
      return;
    }

    if (!isIdlePanelMode(rawArg)) {
      await interaction.reply({ content: "Unsupported idle view.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    if (rawArg === "shop") {
      setIdlePanelShopTab(session, session.shopTab ?? "upgrades");
    }

    if (rawArg === "shop" && (session.shopTab === "rebirth" || session.shopTab === "ascend")) {
      const liveState = await getIdlePanelState(session.guildId, session.playerUserId, runtime);
      if (!liveState.settings.confirmResets) {
        const resetResult =
          session.shopTab === "rebirth"
            ? await applyIdlePanelRebirth(session.guildId, session.playerUserId, runtime)
            : await applyIdlePanelAscend(session.guildId, session.playerUserId, runtime);

        if (resetResult.ok) {
          setIdlePanelMode(session, "dashboard");
          setIdlePanelShopTab(session, "upgrades");
        } else {
          setIdlePanelMode(session, "shop");
        }

        const render = await buildIdlePanelRender(session, {
          guildName,
          state: resetResult.state,
          runtime,
          notice: resetResult.ok
            ? `${session.shopTab === "rebirth" ? "Rebirth" : "Ascend"} complete.`
            : (resetResult.error ?? `${session.shopTab === "rebirth" ? "Rebirth" : "Ascend"} failed.`),
        });

        await updateIdleInteraction(interaction, render);
        return;
      }
    }

    setIdlePanelMode(session, rawArg);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      notice:
        rawArg === "dashboard"
          ? "Dashboard view."
          : rawArg === "shop"
            ? "Shop view."
            : rawArg === "settings"
              ? "Settings view."
              : "Leaderboard view.",
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "hero") {
    touchIdlePanelSession(session);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      notice: "Collected idle income.",
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "shop_page") {
    if (!rawArg || (rawArg !== "next" && rawArg !== "prev")) {
      await interaction.reply({ content: "Invalid shop page action.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "upgrades");
    const state = await getIdlePanelState(session.guildId, session.playerUserId, runtime);
    const nextPage = rawArg === "next" ? session.shopPage + 1 : session.shopPage - 1;
    setIdlePanelShopPage(session, nextPage, state.upgrades.length);
    const render = await buildIdlePanelRender(session, { guildName, runtime, state });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "shop_tab") {
    if (!rawArg || !isIdleShopTab(rawArg)) {
      await interaction.reply({ content: "Invalid shop tab.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, rawArg);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      notice: `Shop tab: ${rawArg}.`,
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "upgrade") {
    if (!rawArg || !isIdleUpgradeKey(rawArg)) {
      await interaction.reply({ content: "That upgrade is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "upgrades");
    const upgrade = await applyIdlePanelUpgrade(
      session.guildId,
      session.playerUserId,
      rawArg as IdleUpgradeKey,
      runtime,
    );
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: upgrade.state,
      notice: upgrade.ok
        ? `Upgraded ${getIdleUpgradeLabel(rawArg)}.`
        : (upgrade.error ?? "Upgrade failed."),
    });

    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "company_select") {
    if (!rawArg || !isIdleCompanyKey(rawArg)) {
      await interaction.reply({ content: "That company is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "companies");
    setIdlePanelCompany(session, rawArg as IdleCompanyKey);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      notice: `${getIdleCompanyLabel(rawArg)} selected.`,
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "company_tier") {
    if (!rawArg || !isIdleCompanyKey(rawArg)) {
      await interaction.reply({ content: "That company is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "companies");
    setIdlePanelCompany(session, rawArg as IdleCompanyKey);
    const tier = await applyIdlePanelCompanyTier(
      session.guildId,
      session.playerUserId,
      rawArg as IdleCompanyKey,
      runtime,
    );
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: tier.state,
      notice: tier.ok
        ? `${getIdleCompanyLabel(rawArg)} tier upgraded.`
        : (tier.error ?? "Company upgrade failed."),
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "platoon_buy") {
    if (!rawArg || !isIdlePlatoonKey(rawArg)) {
      await interaction.reply({ content: "That platoon is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "companies");
    const platoon = await applyIdlePanelPlatoonUpgrade(session.guildId, session.playerUserId, rawArg, runtime);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: platoon.state,
      notice: platoon.ok
        ? `${getIdlePlatoonLabel(rawArg)} upgraded.`
        : (platoon.error ?? "Platoon upgrade failed."),
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "department_select") {
    if (!rawArg || !isIdleDepartmentKey(rawArg)) {
      await interaction.reply({ content: "That department is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "departments");
    setIdlePanelDepartment(session, rawArg as IdleDepartmentKey);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      notice: `${getIdleDepartmentLabel(rawArg)} selected.`,
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "department_tier") {
    if (!rawArg || !isIdleDepartmentKey(rawArg)) {
      await interaction.reply({ content: "That department is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "departments");
    setIdlePanelDepartment(session, rawArg as IdleDepartmentKey);
    const tier = await applyIdlePanelDepartmentTier(
      session.guildId,
      session.playerUserId,
      rawArg as IdleDepartmentKey,
      runtime,
    );
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: tier.state,
      notice: tier.ok
        ? `${getIdleDepartmentLabel(rawArg)} upgraded.`
        : (tier.error ?? "Department upgrade failed."),
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "subdept_buy") {
    if (!rawArg || !isIdleSubDepartmentKey(rawArg)) {
      await interaction.reply({ content: "That sub-department is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "shop");
    setIdlePanelShopTab(session, "departments");
    const sub = await applyIdlePanelSubDepartmentTier(
      session.guildId,
      session.playerUserId,
      rawArg as IdleSubDepartmentKey,
      runtime,
    );
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: sub.state,
      notice: sub.ok
        ? `${getIdleSubDepartmentLabel(rawArg)} upgraded.`
        : (sub.error ?? "Sub-department upgrade failed."),
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "setting") {
    if (!rawArg || !isIdleSettingKey(rawArg)) {
      await interaction.reply({ content: "That setting is invalid.", ephemeral: true });
      autoDeleteIdleButtonReply(interaction);
      return;
    }

    touchIdlePanelSession(session);
    setIdlePanelMode(session, "settings");
    const setting = await applyIdlePanelSettingToggle(session.guildId, session.playerUserId, rawArg, runtime);
    const settingName =
      rawArg === "compactNumbers"
        ? "Compact numbers"
        : rawArg === "confirmResets"
          ? "Reset confirmations"
          : "Upgrade descriptions";
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: setting.state,
      notice: `${settingName} ${setting.value ? "enabled" : "disabled"}.`,
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "rebirth_confirm") {
    touchIdlePanelSession(session);
    const rebirth = await applyIdlePanelRebirth(session.guildId, session.playerUserId, runtime);
    setIdlePanelMode(session, rebirth.ok ? "dashboard" : "shop");
    setIdlePanelShopTab(session, "rebirth");

    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: rebirth.state,
      notice: rebirth.ok ? "Rebirth complete." : (rebirth.error ?? "Rebirth failed."),
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "ascend_confirm") {
    touchIdlePanelSession(session);
    const ascend = await applyIdlePanelAscend(session.guildId, session.playerUserId, runtime);
    setIdlePanelMode(session, ascend.ok ? "dashboard" : "shop");
    setIdlePanelShopTab(session, "ascend");

    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      state: ascend.state,
      notice: ascend.ok ? "Ascend complete." : (ascend.error ?? "Ascend failed."),
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  if (action === "collect" || action === "refresh") {
    touchIdlePanelSession(session);
    const render = await buildIdlePanelRender(session, {
      guildName,
      runtime,
      notice: action === "collect" ? "Collected idle income." : "Panel refreshed.",
    });
    await updateIdleInteraction(interaction, render);
    return;
  }

  await interaction.reply({ content: "Unsupported idle action.", ephemeral: true });
  autoDeleteIdleButtonReply(interaction);
}
