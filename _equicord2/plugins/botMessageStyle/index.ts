import { definePluginSettings } from "@api/Settings";
import { MessageStore, UserStore } from "@api/Stores";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";
import { isHexColor, mix, parseHex, toHex } from "../userShared/colors";
import { DynamicStyle } from "../userShared/dynamicStyle";
import { isOptionalImageUrl, normalizeImageUrl, pictureCss } from "../userShared/images";
import { TNSSL_BOTS, TNSSL_EMBED_BACKGROUND } from "../userShared/tnssl";

const MAX_MESSAGES = 100;
const refresh = () => style.refresh();

const settings = definePluginSettings({
    colorIntensity: {
        type: OptionType.SLIDER,
        description: "How strongly message text takes the bot's color.",
        markers: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        default: 20,
        stickToMarkers: false,
        onChange: refresh,
    },
    baseTextColor: {
        type: OptionType.STRING,
        description: "Your theme's normal text color, which the bot's color is mixed into.",
        default: "#dcddde",
        isValid: isHexColor,
        onChange: refresh,
    },
    embedBackground: {
        type: OptionType.STRING,
        description: "Image behind the embeds of the bots that have it turned on.",
        placeholder: "https://example.com/image.png",
        default: TNSSL_EMBED_BACKGROUND,
        isValid: isOptionalImageUrl,
        onChange: refresh,
    },
    bots: {
        type: OptionType.COMPONENT,
        default: TNSSL_BOTS,
        render: renderBots,
        onAction: editBot,
    },
});

function renderBots(): Equicord.UiNode {
    return {
        type: "stack",
        gap: 8,
        children: [
            { type: "heading", title: "Bots", description: "Right click a bot to add it." },
            ...Object.entries(settings.store.bots).map(([id, bot]): Equicord.UiNode => ({
                type: "card",
                gap: 8,
                bordered: true,
                children: [
                    {
                        type: "row",
                        gap: 8,
                        justify: "between",
                        children: [
                            { type: "text", text: bot.name, flexGrow: 1 },
                            { type: "color", id: `color-${id}`, value: bot.color, action: `color:${id}` },
                            { type: "button", id: `remove-${id}`, label: "Remove", variant: "danger_secondary", size: "small", action: `remove:${id}` },
                        ],
                    },
                    { type: "switch", id: `embed-${id}`, label: "Image behind embeds", value: bot.embedBackground, action: `embed:${id}` },
                ],
            })),
        ],
    };
}

function editBot(action: string, value?: string) {
    const [kind, id] = action.split(":");
    const { [id]: bot, ...others } = settings.store.bots;
    if (!bot) return;
    if (kind === "remove") {
        settings.store.bots = others;
    } else if (kind === "embed") {
        settings.store.bots = { ...settings.store.bots, [id]: { ...bot, embedBackground: !bot.embedBackground } };
    } else if (kind === "color") {
        const color = parseHex(value);
        if (!color) return;
        settings.store.bots = { ...settings.store.bots, [id]: { ...bot, color: toHex(color) } };
    }
    refresh();
}

const style = new DynamicStyle("bot-message-style", ({ channelId }) => {
    const { bots, colorIntensity, baseTextColor, embedBackground } = settings.store;
    const base = parseHex(baseTextColor) ?? [220, 221, 222] as const;
    const image = normalizeImageUrl(embedBackground);

    const messagesByBot = new Map<string, string[]>();
    for (const { id, author } of MessageStore.getMessages(channelId, MAX_MESSAGES)) {
        if (!bots[author?.id]) continue;
        const ids = messagesByBot.get(author.id);
        if (ids) ids.push(id);
        else messagesByBot.set(author.id, [id]);
    }

    const rules: string[] = [];
    for (const [botId, ids] of messagesByBot) {
        const bot = bots[botId];
        const color = parseHex(bot.color);
        const embeds = ids.map(id => `#embed-article-${id}-*`);
        if (color && colorIntensity > 0) {
            const text = [...ids.map(id => `#message-content-${id}`), ...embeds].map(selector => `${selector}::text`);
            rules.push(`${text.join(", ")} { color: ${toHex(mix(base, color, colorIntensity))}; }`);
        }
        if (image && bot.embedBackground) rules.push(`${embeds.join(", ")} { ${pictureCss({ url: image })} }`);
    }
    return rules.join("\n");
});

function onMessage({ channel_id, author }: { channel_id?: string; author?: { id?: string; }; }) {
    if (channel_id === style.channelId && author?.id && settings.store.bots[author.id]) refresh();
}

definePlugin({
    name: "BotMessageStyle",
    description: "Colors the messages of the bots you pick and puts an image behind their embeds.",
    tags: ["Appearance", "Chat", "Customisation"],
    authors: [IAmSympathy],
    enabledByDefault: true,
    settings,

    contextMenus: {
        "user-context"(children, { userId }) {
            const user = userId && UserStore.getUser(userId);
            if (!user || !user.bot) return;
            const styled = Boolean(settings.store.bots[user.id]);
            children.push([{
                id: "bot-message-style",
                label: "Color This Bot's Messages",
                checked: styled,
                onClick() {
                    if (styled) return editBot(`remove:${user.id}`);
                    settings.store.bots = {
                        ...settings.store.bots,
                        [user.id]: { name: user.global_name || user.username, color: "#5865f2", embedBackground: false },
                    };
                    refresh();
                },
            }]);
        },
    },

    gateway: {
        MESSAGE_CREATE: onMessage,
        MESSAGE_UPDATE: onMessage,
        "equicord:channel-select": style.select,
        "equicord:messages-loaded"({ channelId }: { channelId: string; }) {
            if (channelId === style.channelId) refresh();
        },
    },

    start: () => style.start(),
    stop: () => style.stop(),
});
