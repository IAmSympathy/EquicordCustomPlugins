import { definePluginSettings } from "@api/Settings";
import { ChannelStore, GuildStore } from "@api/Stores";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";
import { parseHex, toHex } from "../userShared/colors";
import { TNSSL_ROLE_GRADIENTS } from "../userShared/tnssl";
import { PerkRewriter } from "./perks";

let newRoleId = "";

const settings = definePluginSettings({
    unlockFeatures: {
        type: OptionType.BOOLEAN,
        description: "Show role icons, role gradients, banners and animated icons in servers without the boosts for them.",
        default: true,
        restartNeeded: true,
    },
    showMaxLevel: {
        type: OptionType.BOOLEAN,
        description: "Treat every server as boost level 3. Discord still enforces the real upload limit.",
        default: true,
        restartNeeded: true,
    },
    keepLostPerks: {
        type: OptionType.BOOLEAN,
        description: "Remember role gradients, banners and invite backgrounds, and keep showing them after a server loses its boosts.",
        default: true,
        restartNeeded: true,
    },
    roleGradients: {
        type: OptionType.COMPONENT,
        default: TNSSL_ROLE_GRADIENTS,
        restartNeeded: true,
        render: renderGradients,
        onAction: editGradient,
    },
});

function renderGradients(): Equicord.UiNode {
    return {
        type: "stack",
        gap: 8,
        children: [
            {
                type: "heading",
                title: "Role gradients",
                description: "Shown for roles that have no gradient of their own. Restart Phoenix to apply changes.",
            },
            ...Object.entries(settings.store.roleGradients).map(([id, { name, primary, secondary }]): Equicord.UiNode => ({
                type: "row",
                gap: 8,
                justify: "between",
                children: [
                    { type: "text", text: name, width: 160 },
                    { type: "color", id: `primary-${id}`, value: primary, action: `primary:${id}` },
                    { type: "color", id: `secondary-${id}`, value: secondary, action: `secondary:${id}` },
                    { type: "button", id: `remove-${id}`, label: "Remove", variant: "danger_secondary", size: "small", action: `remove:${id}` },
                ],
            })),
            {
                type: "row",
                gap: 8,
                children: [
                    { type: "input", id: "new-role", value: newRoleId, placeholder: "Role ID", action: "new-role" },
                    { type: "button", id: "add-role", label: "Add Role", variant: "secondary", size: "small", action: "add-role" },
                ],
            },
        ],
    };
}

function findRole(roleId: string): Record<string, any> | undefined {
    for (const guild of GuildStore.getGuilds()) {
        const role = guild.roles?.find((r: any) => r.id === roleId);
        if (role) return role;
    }
}

function addGradient(roleId: string) {
    if (settings.store.roleGradients[roleId]) return;
    const role = findRole(roleId);
    const color = `#${Number(role?.color || 0x99aab5).toString(16).padStart(6, "0")}`;
    settings.store.roleGradients = {
        ...settings.store.roleGradients,
        [roleId]: { name: role?.name ?? roleId, primary: color, secondary: color },
    };
}

function removeGradient(roleId: string) {
    const { [roleId]: _, ...rest } = settings.store.roleGradients;
    settings.store.roleGradients = rest;
}

function editGradient(action: string, value?: string) {
    if (action === "new-role") {
        newRoleId = value?.trim() ?? "";
        return;
    }
    if (action === "add-role") {
        if (!/^\d{17,20}$/.test(newRoleId)) return;
        addGradient(newRoleId);
        newRoleId = "";
        return;
    }
    const [kind, id] = action.split(":");
    const gradient = settings.store.roleGradients[id];
    if (!gradient) return;
    if (kind === "remove") return removeGradient(id);
    const color = parseHex(value);
    if (!color || (kind !== "primary" && kind !== "secondary")) return;
    settings.store.roleGradients = { ...settings.store.roleGradients, [id]: { ...gradient, [kind]: toHex(color) } };
}

const perks = new PerkRewriter(() => ({
    unlockFeatures: settings.store.unlockFeatures,
    showMaxLevel: settings.store.showMaxLevel,
    keepLostPerks: settings.store.keepLostPerks,
    gradients: settings.store.roleGradients,
}));

function rewriteGuild(guild: any) {
    const changed = perks.guild(guild);
    perks.save();
    if (changed) return guild;
}

function rewriteRole(data: any) {
    const changed = perks.role(data?.guild_id, data?.role);
    perks.save();
    if (changed) return data;
}

definePlugin({
    name: "LocalBoostPerks",
    description: "Shows the visual perks of server boosts in every server, only for you, and keeps role gradients when boosts run out.",
    tags: ["Appearance", "Roles", "Servers"],
    authors: [IAmSympathy],
    enabledByDefault: true,
    settings,

    contextMenus: {
        "dev-context"(children, { roleId, guildId, channelId }) {
            if (!roleId || !(guildId ?? (channelId && ChannelStore.getChannel(channelId)?.guild_id))) return;
            const exists = Boolean(settings.store.roleGradients[roleId]);
            children.push([{
                id: "local-boost-perks-gradient",
                label: exists ? "Remove Local Gradient" : "Add Local Gradient",
                onClick: () => exists ? removeGradient(roleId) : addGradient(roleId),
            }]);
        },
    },

    gatewayBefore: {
        READY(data: any) {
            if (!Array.isArray(data?.guilds)) return;
            let changed = false;
            for (const guild of data.guilds) changed = perks.guild(guild) || changed;
            perks.save();
            if (changed) return data;
        },
        GUILD_CREATE: rewriteGuild,
        GUILD_UPDATE: rewriteGuild,
        GUILD_ROLE_CREATE: rewriteRole,
        GUILD_ROLE_UPDATE: rewriteRole,
    },

    onBeforeRestRequest: request => perks.outgoing(request),

    start: () => perks.load(),
    stop: () => perks.clear(),
});
