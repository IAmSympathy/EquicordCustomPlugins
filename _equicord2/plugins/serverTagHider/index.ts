import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";
import { DynamicStyle } from "../userShared/dynamicStyle";
import { TNSSL_GUILD_ID } from "../userShared/tnssl";

const refresh = () => style.refresh();

const settings = definePluginSettings({
    hideAppTag: {
        type: OptionType.BOOLEAN,
        description: "Hide the APP tag next to bots.",
        default: true,
        onChange: refresh,
    },
    hideServerTag: {
        type: OptionType.BOOLEAN,
        description: "Hide the server tags people wear next to their name.",
        default: true,
        onChange: refresh,
    },
    hideBoostIcon: {
        type: OptionType.BOOLEAN,
        description: "Hide the booster icon in the member list. Shows after the member list reloads.",
        default: true,
    },
    servers: {
        type: OptionType.STRING,
        description: "IDs of the servers this applies to, separated by commas. You can also right click a server.",
        default: TNSSL_GUILD_ID,
        isValid: value => /^[\d\s,]*$/.test(value) || "Enter server IDs separated by commas.",
        onChange: refresh,
    },
});

const serverIds = () => settings.store.servers.split(/[\s,]+/).filter(Boolean);
const applies = (guildId: string | undefined) => Boolean(guildId) && serverIds().includes(guildId!);

// Phoenix lays the row out around these nodes, so they are collapsed and not removed.
const COLLAPSED = "{ opacity: 0; width: 0px; max-width: 0px; pointer-events: none; }";

const style = new DynamicStyle("server-tag-hider", ({ guildId }) => {
    if (!applies(guildId)) return "";
    const { hideAppTag, hideServerTag } = settings.store;
    return [
        hideAppTag && `#msg #app-tag, #member-list #app-tag ${COLLAPSED}`,
        hideServerTag && `#member-list #member-tag, #msg #mana-tracked-hover, #msg #el[data-native-hover-content] ${COLLAPSED}`,
    ].filter(Boolean).join("\n");
});

/** Phoenix draws the icon for members with a boost date. */
function stripBoost(guildId: string | undefined, members: any[]): boolean {
    if (!settings.store.hideBoostIcon || !applies(guildId)) return false;
    let changed = false;
    for (const member of members) {
        if (!member?.premium_since) continue;
        member.premium_since = null;
        changed = true;
    }
    return changed;
}

definePlugin({
    name: "ServerTagHider",
    description: "Hides APP tags, server tags and booster icons in the servers you pick.",
    tags: ["Appearance", "Servers"],
    authors: [IAmSympathy],
    enabledByDefault: true,
    settings,

    contextMenus: {
        "guild-context"(children, { guildId }) {
            if (!guildId) return;
            const active = applies(guildId);
            children.push([{
                id: "server-tag-hider",
                label: "Hide Tags in This Server",
                checked: active,
                onClick() {
                    const ids = serverIds().filter(id => id !== guildId);
                    settings.store.servers = (active ? ids : [...ids, guildId]).join(", ");
                    refresh();
                },
            }]);
        },
    },

    gatewayBefore: {
        GUILD_MEMBER_LIST_UPDATE(data: any) {
            const ops: any[] = Array.isArray(data?.ops) ? data.ops : [];
            const members = ops.flatMap(op => [op?.item, ...Array.isArray(op?.items) ? op.items : []]).map(item => item?.member);
            if (stripBoost(data?.guild_id, members)) return data;
        },
        GUILD_MEMBERS_CHUNK(data: any) {
            if (Array.isArray(data?.members) && stripBoost(data.guild_id, data.members)) return data;
        },
        GUILD_MEMBER_UPDATE(data: any) {
            if (stripBoost(data?.guild_id, [data])) return data;
        },
    },

    gateway: {
        READY: refresh,
        "equicord:channel-select": style.select,
    },

    start: () => style.start(),
    stop: () => style.stop(),
});
