import { ChannelStore, SelectedChannelStore } from "@api/Stores";
import { registerStyle } from "@api/Styles";

export interface ActiveChannel {
    channelId: string;
    guildId?: string;
    channel?: Record<string, any>;
}

type ChannelSelect = { channelId?: string; guildId?: string | null; };

/** A stylesheet rebuilt for the open channel. It is only registered again when its text changes. */
export class DynamicStyle {
    private active: ActiveChannel | undefined;
    private css = "";
    private remove: (() => void) | undefined;
    private running = false;

    constructor(private readonly id: string, private readonly build: (active: ActiveChannel) => string) {}

    get channelId() {
        return this.active?.channelId;
    }

    start() {
        this.running = true;
        this.select({ channelId: SelectedChannelStore.getChannelId() ?? undefined });
    }

    stop() {
        this.running = false;
        this.active = undefined;
        this.apply("");
    }

    readonly select = ({ channelId, guildId }: ChannelSelect) => {
        this.active = channelId ? { channelId, guildId: guildId ?? undefined } : undefined;
        this.refresh();
    };

    readonly refresh = () => {
        if (!this.running) return;
        if (!this.active) return this.apply("");
        const channel = ChannelStore.getChannel(this.active.channelId);
        this.apply(this.build({ ...this.active, channel, guildId: this.active.guildId ?? channel?.guild_id }));
    };

    private apply(css: string) {
        if (css === this.css) return;
        this.css = css;
        if (css) {
            this.remove = registerStyle(this.id, css);
        } else {
            this.remove?.();
            this.remove = undefined;
        }
    }
}
