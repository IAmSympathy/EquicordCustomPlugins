import { showNotification } from "@api/Notifications";
import { definePluginSettings } from "@api/Settings";
import * as Storage from "@api/Storage";
import { log } from "@utils/Logger";
import { openModal } from "@utils/modal";
import { openExternal, showToast } from "@utils/native";
import definePlugin, { OptionType } from "@utils/types";

import { IAmSympathy } from "../userShared/author";

const INSTALLED_KEY = "installedCommit";
const STARTUP_DELAY = 15_000;

interface Commit {
    sha: string;
    message: string;
    date: string;
}

const settings = definePluginSettings({
    repository: {
        type: OptionType.STRING,
        description: "Public GitHub repository of your plugins, as owner/name.",
        default: "IAmSympathy/EquicordCustomPlugins",
        isValid: value => /^[\w.-]+\/[\w.-]+$/.test(value) || "Enter the repository as owner/name.",
    },
    branch: {
        type: OptionType.STRING,
        description: "Branch to watch.",
        default: "main",
    },
    checkOnStartup: {
        type: OptionType.BOOLEAN,
        description: "Check when Phoenix starts.",
        default: true,
    },
    checkInterval: {
        type: OptionType.SELECT,
        description: "How often to check while Phoenix runs.",
        options: [
            { label: "Never", value: 0 },
            { label: "Every 30 minutes", value: 30, default: true },
            { label: "Every hour", value: 60 },
            { label: "Every 6 hours", value: 360 },
        ],
        onChange: () => schedule(),
    },
    actions: {
        type: OptionType.COMPONENT,
        render: () => ({
            type: "row",
            gap: 8,
            children: [
                { type: "button", id: "check", label: "Check Now", variant: "primary", size: "small", action: "check" },
                { type: "button", id: "forget", label: "Forget Installed Version", variant: "secondary", size: "small", action: "forget" },
            ],
        }),
        onAction(action) {
            if (action === "check") void check(true);
            if (action === "forget") {
                Storage.delete(INSTALLED_KEY);
                announced = undefined;
                showToast?.("The next check records the current version.", "success");
            }
        },
    },
});

let startupTimer: ReturnType<typeof setTimeout> | undefined;
let intervalTimer: ReturnType<typeof setInterval> | undefined;
let announced: string | undefined;
let running = false;

async function github<T>(path: string): Promise<T> {
    const response = await fetch(`https://api.github.com/repos/${settings.store.repository}/${path}`, {
        headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return response.json<T>();
}

async function commitsSince(sha: string, latest: string): Promise<Commit[]> {
    const { commits = [] } = await github<{ commits?: any[]; }>(`compare/${sha}...${latest}`);
    return commits.reverse().map(({ sha, commit }) => ({
        sha,
        message: String(commit?.message ?? "").split("\n")[0],
        date: String(commit?.author?.date ?? "").slice(0, 10),
    }));
}

function openChangelog(installed: string, latest: string, commits: Commit[]) {
    const byDate = new Map<string, Commit[]>();
    for (const commit of commits) byDate.set(commit.date, [...byDate.get(commit.date) ?? [], commit]);
    const modal = openModal({
        title: "Custom Plugins Update",
        size: "md",
        body: {
            type: "scroll",
            maxHeight: 320,
            gap: 10,
            children: [
                { type: "text", text: "Pull the repository and rebuild Equicord, then mark the update as installed.", color: "muted" },
                ...[...byDate].map(([date, entries]): Equicord.UiNode => ({
                    type: "stack",
                    gap: 4,
                    children: [
                        { type: "text", text: date || "Unknown date", weight: 600 },
                        ...entries.map(({ message }): Equicord.UiNode => ({ type: "text", text: message, size: 13 })),
                    ],
                })),
            ],
        },
        footer: [
            { label: "Open on GitHub", variant: "secondary", action: "open" },
            { label: "Mark as Installed", variant: "primary", action: "installed" },
        ],
        onAction(action) {
            if (action === "open") openExternal?.(`https://github.com/${settings.store.repository}/compare/${installed}...${latest}`);
            if (action === "installed") {
                Storage.set(INSTALLED_KEY, latest);
                modal.close();
            }
        },
    });
}

async function check(manual = false) {
    try {
        const { sha: latest } = await github<{ sha: string; }>(`commits/${encodeURIComponent(settings.store.branch || "main")}`);
        if (!running) return;
        const installed = Storage.get<string>(INSTALLED_KEY);
        if (!installed) Storage.set(INSTALLED_KEY, latest);
        if (!installed || installed === latest) {
            if (manual) showToast?.("Your custom plugins are up to date.", "success");
            return;
        }
        if (!manual && announced === latest) return;
        const commits = await commitsSince(installed, latest);
        if (!running) return;
        announced = latest;
        if (manual) return openChangelog(installed, latest, commits);
        showNotification({
            title: "Custom plugins update",
            body: `${commits.length || "New"} ${commits.length === 1 ? "change" : "changes"} available. Click to see them.`,
            permanent: true,
            onClick: () => openChangelog(installed, latest, commits),
        });
    } catch (error) {
        log.warn("Could not check for updates.", error);
        if (manual) showToast?.("Could not check for updates.", "danger");
    }
}

function schedule() {
    clearInterval(intervalTimer);
    const minutes = settings.store.checkInterval as number;
    intervalTimer = running && minutes ? setInterval(() => void check(), minutes * 60_000) : undefined;
}

definePlugin({
    name: "CustomPluginsUpdateNotifier",
    description: "Tells you when the GitHub repository of your own plugins has new commits.",
    tags: ["Utility", "Developers"],
    authors: [IAmSympathy],
    settings,

    start() {
        running = true;
        if (settings.store.checkOnStartup) startupTimer = setTimeout(() => void check(), STARTUP_DELAY);
        schedule();
    },

    stop() {
        running = false;
        clearTimeout(startupTimer);
        clearInterval(intervalTimer);
    },
});
