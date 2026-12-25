import { definePluginSettings } from "@api/Settings";
import { ChannelStore, GuildStore } from "@api/Stores";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";
import { isHexColor, parseHex, withOpacity } from "../userShared/colors";
import { ActiveChannel, DynamicStyle } from "../userShared/dynamicStyle";
import { isOptionalImageUrl, normalizeImageUrl, openImageModal, pictureCss } from "../userShared/images";
import { tnsslChannelImage, TnsslSeason, tnsslSidebarImage } from "../userShared/tnssl";

type Scope = "channels" | "servers" | "sidebars";
type Backgrounds = Record<Scope, Record<string, string>>;

const SCOPES: Record<Scope, string> = { channels: "Channel", servers: "Whole server", sidebars: "Channel list" };
const refresh = () => style.refresh();

const settings = definePluginSettings({
    defaultBackground: {
        type: OptionType.STRING,
        description: "Image for every channel that has no background of its own.",
        placeholder: "https://example.com/image.jpg",
        default: "",
        isValid: isOptionalImageUrl,
        onChange: refresh,
    },
    overlayColor: {
        type: OptionType.STRING,
        description: "Color drawn over the images so text stays readable.",
        default: "#000000",
        isValid: isHexColor,
        onChange: refresh,
    },
    overlayOpacity: {
        type: OptionType.SLIDER,
        description: "Overlay opacity in chats.",
        markers: [0, 25, 50, 75, 100],
        default: 50,
        stickToMarkers: false,
        onChange: refresh,
    },
    callOverlayOpacity: {
        type: OptionType.SLIDER,
        description: "Overlay opacity in calls.",
        markers: [0, 25, 50, 75, 100],
        default: 75,
        stickToMarkers: false,
        onChange: refresh,
    },
    sidebarOverlayOpacity: {
        type: OptionType.SLIDER,
        description: "Overlay opacity on the channel list.",
        markers: [0, 25, 50, 75, 100],
        default: 60,
        stickToMarkers: false,
        onChange: refresh,
    },
    imageFit: {
        type: OptionType.SELECT,
        description: "How images fill their area.",
        options: [
            { label: "Cover", value: "cover", default: true },
            { label: "Contain", value: "contain" },
        ],
        onChange: refresh,
    },
    serverBanners: {
        type: OptionType.BOOLEAN,
        description: "Show a server's own Discord banner behind its channel list when you have not picked an image.",
        default: true,
        onChange: refresh,
    },
    tnsslBackgrounds: {
        type: OptionType.BOOLEAN,
        displayName: "TNSSL Backgrounds",
        description: "Use the ready-made backgrounds in The Not So Serious Lands.",
        default: true,
        onChange: refresh,
    },
    tnsslSeason: {
        type: OptionType.SELECT,
        displayName: "TNSSL Season",
        description: "Channel list image used in The Not So Serious Lands.",
        options: [
            { label: "Spring", value: "Spring" },
            { label: "Summer", value: "Summer", default: true },
            { label: "Winter", value: "Winter" },
        ],
        onChange: refresh,
    },
    backgrounds: {
        type: OptionType.COMPONENT,
        default: { channels: {}, servers: {}, sidebars: {} } as Backgrounds,
        render: renderBackgrounds,
        onAction(action) {
            const [scope, id] = action.split(":");
            if (scope in SCOPES && id) setBackground(scope as Scope, id);
        },
    },
});

function setBackground(scope: Scope, id: string, url?: string) {
    const all = settings.store.backgrounds;
    const entries = { ...all[scope] };
    if (url) entries[id] = url;
    else delete entries[id];
    settings.store.backgrounds = { ...all, [scope]: entries };
    refresh();
}

function nameOf(scope: Scope, id: string): string {
    return (scope === "channels" ? ChannelStore.getChannel(id)?.name : GuildStore.getGuild(id)?.name) || id;
}

function renderBackgrounds(): Equicord.UiNode {
    const rows = (Object.keys(SCOPES) as Scope[]).flatMap(scope =>
        Object.entries(settings.store.backgrounds[scope]).map(([id, url]): Equicord.UiNode => ({
            type: "row",
            gap: 10,
            justify: "between",
            children: [
                { type: "image", src: url, width: 64, height: 36, radius: 4 },
                { type: "text", text: `${nameOf(scope, id)} (${SCOPES[scope]})`, flexGrow: 1 },
                { type: "button", id: `remove-${scope}-${id}`, label: "Remove", variant: "danger_secondary", size: "small", action: `${scope}:${id}` },
            ],
        })));
    return {
        type: "stack",
        gap: 8,
        children: [
            { type: "heading", title: "Saved backgrounds", description: "Right click a channel or a server to add one." },
            ...rows,
        ],
    };
}

function chatImage({ channelId, guildId, channel }: ActiveChannel): string | undefined {
    const { tnsslBackgrounds, defaultBackground, backgrounds: { channels, servers } } = settings.store;
    const lineage = [channelId, channel?.parent_id].filter((id): id is string => Boolean(id));
    const find = (lookup: (id: string) => string | undefined) => lineage.map(lookup).find(Boolean);
    return find(id => channels[id])
        ?? (guildId && servers[guildId] || undefined)
        ?? (tnsslBackgrounds ? find(tnsslChannelImage) : undefined)
        ?? normalizeImageUrl(defaultBackground);
}

/** GuildStore does not keep banners, so they are read from the gateway. */
const discordBanners = new Map<string, string>();

function rememberBanner(guild: any) {
    const props = guild?.properties ?? guild;
    if (typeof guild?.id !== "string" || props?.banner === undefined) return;
    if (props.banner) discordBanners.set(guild.id, props.banner);
    else discordBanners.delete(guild.id);
}

function onGuild(guild: any) {
    rememberBanner(guild);
    refresh();
}

function discordBanner(guildId: string): string | undefined {
    const banner = discordBanners.get(guildId);
    return banner ? `https://cdn.discordapp.com/banners/${guildId}/${banner}.png?size=512` : undefined;
}

function sidebarImage(guildId: string | undefined): string | undefined {
    if (!guildId) return;
    const { tnsslBackgrounds, tnsslSeason, serverBanners, backgrounds: { sidebars } } = settings.store;
    return sidebars[guildId]
        ?? (tnsslBackgrounds ? tnsslSidebarImage(guildId, tnsslSeason as TnsslSeason) : undefined)
        ?? (serverBanners ? discordBanner(guildId) : undefined);
}

const style = new DynamicStyle("channel-backgrounds", active => {
    const { overlayColor, overlayOpacity, callOverlayOpacity, sidebarOverlayOpacity, imageFit } = settings.store;
    const overlay = parseHex(overlayColor) ?? [0, 0, 0] as const;
    const rule = (selector: string, url: string, opacity: number) =>
        `${selector} { ${pictureCss({ url, size: imageFit as "cover" | "contain", tint: withOpacity(overlay, opacity) })} }`;

    const chat = chatImage(active);
    const sidebar = sidebarImage(active.guildId);
    return [
        chat && rule("#chat-pane", chat, overlayOpacity),
        chat && rule("#call-view", chat, callOverlayOpacity),
        chat && "#chat-messages, #chat-messages-section, #chat-messages-document { background-color: transparent; }",
        sidebar && rule("#channels", sidebar, sidebarOverlayOpacity),
    ].filter(Boolean).join("\n");
});

function menuRow(scope: Scope, id: string, label: string): Equicord.ContextMenuRow {
    return {
        id: `channel-backgrounds-${scope}`,
        label,
        onClick: () => openImageModal({
            title: `${label}: ${nameOf(scope, id)}`,
            current: settings.store.backgrounds[scope][id],
            onSave: url => setBackground(scope, id, url),
            onRemove: () => setBackground(scope, id),
        }),
    };
}

const channelMenu: Equicord.NavContextMenuPatchCallback = (children, { channelId }) => {
    if (channelId) children.push([menuRow("channels", channelId, "Set Channel Background")]);
};

definePlugin({
    name: "ChannelBackgrounds",
    description: "Shows your own images behind channels, calls and channel lists.",
    tags: ["Appearance", "Customisation", "Servers"],
    authors: [IAmSympathy],
    enabledByDefault: true,
    settings,

    contextMenus: {
        "channel-context": channelMenu,
        "thread-context": channelMenu,
        "gdm-context": channelMenu,
        "guild-context"(children, { guildId }) {
            if (!guildId) return;
            children.push([
                menuRow("servers", guildId, "Set Server Background"),
                menuRow("sidebars", guildId, "Set Channel List Background"),
            ]);
        },
    },

    gateway: {
        READY({ guilds }: { guilds?: any[]; }) {
            guilds?.forEach(rememberBanner);
            refresh();
        },
        GUILD_CREATE: onGuild,
        GUILD_UPDATE: onGuild,
        "equicord:channel-select": style.select,
    },

    start: () => style.start(),
    stop: () => style.stop(),
});
