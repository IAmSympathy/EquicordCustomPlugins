import { definePluginSettings } from "@api/Settings";
import { GuildStore } from "@api/Stores";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";
import { DynamicStyle } from "../userShared/dynamicStyle";
import { openImageModal, pictureCss } from "../userShared/images";
import { TNSSL_BANNER, TNSSL_GUILD_ID } from "../userShared/tnssl";

const settings = definePluginSettings({
    dimming: {
        type: OptionType.SLIDER,
        description: "How much the banner is darkened so the server name stays readable.",
        markers: [0, 20, 40, 60, 80],
        default: 20,
        stickToMarkers: false,
        onChange: () => style.refresh(),
    },
    tnsslBanner: {
        type: OptionType.BOOLEAN,
        displayName: "TNSSL Banner",
        description: "Use the ready-made banner in The Not So Serious Lands.",
        default: true,
        onChange: () => style.refresh(),
    },
    banners: {
        type: OptionType.COMPONENT,
        default: {} as Record<string, string>,
        render: renderBanners,
        onAction: guildId => setBanner(guildId),
    },
});

function setBanner(guildId: string, url?: string) {
    const banners = { ...settings.store.banners };
    if (url) banners[guildId] = url;
    else delete banners[guildId];
    settings.store.banners = banners;
    style.refresh();
}

const guildName = (id: string): string => GuildStore.getGuild(id)?.name || id;

function renderBanners(): Equicord.UiNode {
    return {
        type: "stack",
        gap: 8,
        children: [
            { type: "heading", title: "Saved banners", description: "Right click a server to add one." },
            ...Object.entries(settings.store.banners).map(([id, url]): Equicord.UiNode => ({
                type: "row",
                gap: 10,
                justify: "between",
                children: [
                    { type: "image", src: url, width: 96, height: 54, radius: 4 },
                    { type: "text", text: guildName(id), flexGrow: 1 },
                    { type: "button", id: `remove-${id}`, label: "Remove", variant: "danger_secondary", size: "small", action: id },
                ],
            })),
        ],
    };
}

function bannerOf(guildId: string | undefined): string | undefined {
    if (!guildId) return;
    return settings.store.banners[guildId]
        ?? (guildId === TNSSL_GUILD_ID && settings.store.tnsslBanner ? TNSSL_BANNER : undefined);
}

const style = new DynamicStyle("custom-server-banners", ({ guildId }) => {
    const url = bannerOf(guildId);
    return url ? `#guild-header { ${pictureCss({ url, tint: `rgba(0, 0, 0, ${settings.store.dimming / 100})` })} }` : "";
});

definePlugin({
    name: "CustomServerBanners",
    description: "Shows a banner of your choice at the top of a server's channel list.",
    tags: ["Appearance", "Customisation", "Servers"],
    authors: [IAmSympathy],
    enabledByDefault: true,
    settings,

    contextMenus: {
        "guild-context"(children, { guildId }) {
            if (!guildId) return;
            children.push([{
                id: "custom-server-banner",
                label: "Set Server Banner",
                onClick: () => openImageModal({
                    title: `Server Banner: ${guildName(guildId)}`,
                    current: settings.store.banners[guildId],
                    onSave: url => setBanner(guildId, url),
                    onRemove: () => setBanner(guildId),
                }),
            }]);
        },
    },

    gateway: {
        READY: () => style.refresh(),
        "equicord:channel-select": style.select,
    },

    start: () => style.start(),
    stop: () => style.stop(),
});
