import { refreshMemberListDecorators } from "@api/MemberListDecorators";
import { definePluginSettings } from "@api/Settings";
import { UserStore } from "@api/Stores";
import { addUserAreaButton, openUserAreaButtonMenu, updateUserAreaButton } from "@api/UserArea";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";
import { isHexColor } from "../userShared/colors";

const BUTTON_ID = "stream-watchers";
const EYE_ICON = "icons/Eye.svg";

const settings = definePluginSettings({
    showInMemberList: {
        type: OptionType.BOOLEAN,
        description: "Show an eye next to people who are watching your stream.",
        default: true,
        onChange: () => refreshMemberListDecorators(),
    },
    showButton: {
        type: OptionType.BOOLEAN,
        description: "Show a button next to your mute button while you stream, with the list of watchers.",
        default: true,
        onChange: () => syncButton(),
    },
    eyeColor: {
        type: OptionType.STRING,
        description: "Color of the eye in the member list.",
        default: "#ffffff",
        isValid: isHexColor,
        onChange: () => refreshMemberListDecorators(),
    },
});

let streamKey: string | undefined;
let watchers = new Set<string>();
let removeButton: (() => void) | undefined;

function nameOf(userId: string): string {
    const user = UserStore.getUser(userId);
    return user?.global_name || user?.username || userId;
}

function syncButton() {
    if (!streamKey || !settings.store.showButton) {
        removeButton?.();
        removeButton = undefined;
        return;
    }
    const tooltip = watchers.size === 1 ? "1 person is watching" : `${watchers.size} people are watching`;
    if (removeButton) {
        updateUserAreaButton(BUTTON_ID, { tooltip, active: watchers.size > 0 });
        return;
    }
    removeButton = addUserAreaButton(BUTTON_ID, {
        icon: EYE_ICON,
        tooltip,
        active: watchers.size > 0,
        onClick: () => openUserAreaButtonMenu(BUTTON_ID, watchers.size
            ? [...watchers].map(id => ({ id, label: nameOf(id) }))
            : [{ id: "nobody", label: "Nobody is watching", disabled: true }]),
    });
}

function setWatchers(key: string | undefined, ids: string[]) {
    const previous = watchers;
    streamKey = key;
    watchers = new Set(ids);
    for (const id of new Set([...previous, ...watchers])) {
        if (previous.has(id) !== watchers.has(id)) refreshMemberListDecorators(id);
    }
    syncButton();
}

function onStream({ stream_key, viewer_ids }: { stream_key?: string; viewer_ids?: string[]; }) {
    const me = UserStore.getCurrentUser()?.id;
    if (!me || !stream_key?.endsWith(`:${me}`)) return;
    setWatchers(stream_key, (viewer_ids ?? [...watchers]).filter(id => id !== me));
}

definePlugin({
    name: "StreamWatchers",
    description: "Shows who is watching your stream, in the member list and next to your mute button.",
    tags: ["Voice", "Activity"],
    authors: [IAmSympathy],
    settings,

    renderMemberListDecorator({ user }) {
        if (!settings.store.showInMemberList || !watchers.has(user?.id)) return null;
        return { icon: EYE_ICON, color: settings.store.eyeColor, tooltip: "Watching your stream" };
    },

    gateway: {
        STREAM_CREATE: onStream,
        STREAM_UPDATE: onStream,
        STREAM_DELETE({ stream_key }: { stream_key?: string; }) {
            if (stream_key && stream_key === streamKey) setWatchers(undefined, []);
        },
    },

    stop: () => setWatchers(undefined, []),
});
