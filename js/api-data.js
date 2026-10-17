(function (global) {
    "use strict";

    function normalizeUser(raw) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            throw new Error("INVALID_JSON");
        }

        if (!raw.username || !raw.profile || typeof raw.profile !== "object") {
            throw new Error("INVALID_USER_DATA");
        }

        const images = raw.profile.images && typeof raw.profile.images === "object"
            ? raw.profile.images
            : {};

        return {
            id: raw.id || null,
            username: String(raw.username),
            scratchteam: Boolean(raw.scratchteam),
            history: {
                joined: raw.history && raw.history.joined ? raw.history.joined : ""
            },
            profile: {
                id: raw.profile.id || null,
                images: images,
                avatar: images["90x90"] || images["60x60"] || "",
                status: typeof raw.profile.status === "string" ? raw.profile.status : "",
                bio: typeof raw.profile.bio === "string" ? raw.profile.bio : "",
                country: typeof raw.profile.country === "string" ? raw.profile.country : "",
                membership_avatar_badge: raw.profile.membership_avatar_badge || 0
            }
        };
    }

    async function fetchUser(username) {
        const clean = String(username || "").trim();
        if (!clean) {
            throw new Error("EMPTY_USERNAME");
        }

        const raw = await global.ScratchAPI.getUser(clean);
        return {
            user: normalizeUser(raw),
            raw: raw
        };
    }

    global.ScratchData = {
        normalizeUser: normalizeUser,
        fetchUser: fetchUser
    };
})(window);
