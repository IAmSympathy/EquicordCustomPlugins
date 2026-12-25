import * as Storage from "@api/Storage";

import { parseHex, toInt } from "../userShared/colors";
import type { RoleGradient } from "../userShared/tnssl";

/** Only what changes how a server looks. Perks the server enforces would fail anyway. */
const VISUAL_FEATURES = ["ROLE_ICONS", "ENHANCED_ROLE_COLORS", "BANNER", "ANIMATED_BANNER", "ANIMATED_ICON", "INVITE_SPLASH"];
const ART_FEATURES = { banner: "BANNER", splash: "INVITE_SPLASH" } as const;
const ART_KEYS = Object.keys(ART_FEATURES) as (keyof typeof ART_FEATURES)[];

interface RoleColors {
    primary_color: number;
    secondary_color?: number | null;
    tertiary_color?: number | null;
}

interface Role {
    id: string;
    color?: number;
    colors?: RoleColors | null;
}

interface Saved {
    roles: Record<string, RoleColors>;
    art: Record<string, Partial<Record<keyof typeof ART_FEATURES, string>>>;
}

export interface PerkOptions {
    unlockFeatures: boolean;
    showMaxLevel: boolean;
    keepLostPerks: boolean;
    gradients: Record<string, RoleGradient>;
}

const same = (a: RoleColors | null | undefined, b: RoleColors | null | undefined) =>
    a?.primary_color === b?.primary_color
    && (a?.secondary_color ?? null) === (b?.secondary_color ?? null)
    && (a?.tertiary_color ?? null) === (b?.tertiary_color ?? null);

/** Rewrites guild payloads before Phoenix reads them, and undoes it in what Phoenix sends back. */
export class PerkRewriter {
    private saved: Saved = { roles: {}, art: {} };
    private dirty = false;
    private readonly features = new Map<string, Set<string>>();
    private readonly rewritten = new Map<string, { color?: number; colors?: RoleColors | null; shown: RoleColors; }>();

    constructor(private readonly options: () => PerkOptions) {}

    load() {
        const saved = Storage.get<Partial<Saved>>("saved", {});
        this.saved = { roles: { ...saved.roles }, art: { ...saved.art } };
    }

    clear() {
        this.features.clear();
        this.rewritten.clear();
    }

    guild(guild: any): boolean {
        if (typeof guild?.id !== "string" || guild.unavailable) return false;
        const props = guild.properties ?? guild;
        const real = Array.isArray(props.features) ? new Set<string>(props.features) : undefined;
        if (real) this.features.set(guild.id, real);

        let changed = false;
        for (const roles of [guild.roles, guild.partial_updates?.roles]) {
            if (!Array.isArray(roles)) continue;
            for (const role of roles) changed = this.role(guild.id, role) || changed;
        }
        if (real) {
            changed = this.art(guild.id, props, real) || changed;
            changed = this.unlock(props, real) || changed;
        }
        return changed;
    }

    role(guildId: string, role: Role | undefined): boolean {
        if (!role?.id) return false;
        if (role.colors?.secondary_color != null) {
            this.rewritten.delete(role.id);
            if (!same(this.saved.roles[role.id], role.colors)) {
                this.saved.roles[role.id] = { ...role.colors };
                this.dirty = true;
            }
            return false;
        }

        const shown = this.gradient(role.id) ?? this.lostGradient(guildId, role.id);
        if (!shown) {
            this.rewritten.delete(role.id);
            return false;
        }
        this.rewritten.set(role.id, { color: role.color, colors: role.colors, shown });
        role.color = shown.primary_color;
        role.colors = { ...shown };
        return true;
    }

    /** Writes at most once per event, a READY holds every role of every server. */
    save() {
        if (!this.dirty) return;
        this.dirty = false;
        Storage.set("saved", this.saved as unknown as Equicord.Json);
    }

    outgoing(request: Equicord.OutgoingRestRequest) {
        const body = request.body;
        if (request.method !== "PATCH" || !body || typeof body !== "object") return;
        const [, guildId, roleId] = /^\/guilds\/(\d+)(?:\/roles\/(\d+))?(?:\?|$)/.exec(request.url) ?? [];
        if (roleId) {
            const role = this.rewritten.get(roleId);
            if (!role) return;
            if (body.colors && same(body.colors, role.shown)) body.colors = role.colors;
            if (body.color === role.shown.primary_color) body.color = role.color;
        } else if (guildId && Array.isArray(body.features)) {
            const real = this.features.get(guildId);
            if (real) body.features = body.features.filter((f: string) => real.has(f) || !VISUAL_FEATURES.includes(f));
        }
    }

    private gradient(roleId: string): RoleColors | undefined {
        const gradient = this.options().gradients[roleId];
        const primary = parseHex(gradient?.primary);
        const secondary = parseHex(gradient?.secondary);
        if (primary && secondary) return { primary_color: toInt(primary), secondary_color: toInt(secondary), tertiary_color: null };
    }

    private lostGradient(guildId: string, roleId: string): RoleColors | undefined {
        const colors = this.saved.roles[roleId];
        if (!colors) return;
        // The server can still have gradients, so someone removed this one on purpose.
        if (this.features.get(guildId)?.has("ENHANCED_ROLE_COLORS")) {
            delete this.saved.roles[roleId];
            this.dirty = true;
            return;
        }
        return this.options().keepLostPerks ? colors : undefined;
    }

    private art(guildId: string, props: any, real: Set<string>): boolean {
        const saved = { ...this.saved.art[guildId] };
        let changed = false;
        let savedChanged = false;
        for (const key of ART_KEYS) {
            const hasPerk = real.has(ART_FEATURES[key]);
            if (props[key] || hasPerk) {
                if ((saved[key] ?? null) === (props[key] ?? null)) continue;
                if (props[key]) saved[key] = props[key];
                else delete saved[key];
                savedChanged = true;
            } else if (saved[key] && this.options().keepLostPerks) {
                props[key] = saved[key];
                changed = true;
            }
        }
        if (savedChanged) {
            this.saved.art[guildId] = saved;
            this.dirty = true;
        }
        return changed;
    }

    private unlock(props: any, real: Set<string>): boolean {
        const { unlockFeatures, showMaxLevel } = this.options();
        const missing = unlockFeatures ? VISUAL_FEATURES.filter(f => !real.has(f)) : [];
        if (missing.length) props.features = [...props.features, ...missing];
        const raise = showMaxLevel && props.premium_tier !== 3;
        if (raise) props.premium_tier = 3;
        return missing.length > 0 || raise;
    }
}
