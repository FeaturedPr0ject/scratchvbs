import { randomInt } from "crypto";

const SESSION_EPOCH = "scratchvbs-global-reset-2027-01-01-cloud-signin";
const PROJECT_ID = "1455347247";
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{1,30}$/;
const CODE_PATTERN = /^\d{8}$/;

function json(res, status, body) {
    res.status(status);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.json(body);
}

function timestampValue(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value < 1000000000000 ? value * 1000 : value;
    }
    if (typeof value === "string") {
        const numeric = Number(value);
        if (value.trim() && Number.isFinite(numeric)) {
            return numeric < 1000000000000 ? numeric * 1000 : numeric;
        }
        const parsed = Date.parse(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return json(res, 405, { error: "METHOD_NOT_ALLOWED" });
    }

    const action = typeof req.query.action === "string" ? req.query.action : "";

    if (action === "session-version") {
        return json(res, 200, { epoch: SESSION_EPOCH });
    }

    if (action === "start") {
        const code = String(randomInt(10000000, 100000000));
        return json(res, 200, { code, createdAt: Date.now(), expiresIn: 300000 });
    }

    if (action === "verify") {
        const code = typeof req.query.code === "string" ? req.query.code : "";
        const since = Number(req.query.since);
        const now = Date.now();

        if (!CODE_PATTERN.test(code) || !Number.isFinite(since) || since > now || now - since > 300000) {
            return json(res, 400, { error: "INVALID_OR_EXPIRED_CODE" });
        }

        try {
            const logsUrl = new URL("https://clouddata.scratch.mit.edu/logs");
            logsUrl.searchParams.set("projectid", PROJECT_ID);
            logsUrl.searchParams.set("limit", "100");
            logsUrl.searchParams.set("offset", "0");

            const upstream = await fetch(logsUrl.toString(), {
                headers: {
                    "Accept": "application/json",
                    "User-Agent": "ScratchVBS/1.0"
                },
                cache: "no-store"
            });

            if (!upstream.ok) return json(res, 502, { error: "SCRATCH_CLOUD_UNAVAILABLE" });

            const logs = await upstream.json();
            if (!Array.isArray(logs)) return json(res, 502, { error: "INVALID_CLOUD_RESPONSE" });

            const match = logs.find(function (entry) {
                if (!entry || String(entry.value) !== code) return false;
                const loggedAt = timestampValue(entry.timestamp);
                return loggedAt >= since && loggedAt <= now + 30000;
            });

            if (!match) return json(res, 404, { error: "CODE_NOT_FOUND" });
            if (typeof match.user !== "string" || !USERNAME_PATTERN.test(match.user)) {
                return json(res, 422, { error: "INVALID_SCRATCH_USER" });
            }

            return json(res, 200, {
                username: match.user,
                variable: typeof match.name === "string" ? match.name : "",
                verifiedAt: timestampValue(match.timestamp)
            });
        } catch (error) {
            return json(res, 502, { error: "SCRATCH_CLOUD_UNAVAILABLE" });
        }
    }

    return json(res, 400, { error: "UNKNOWN_ACTION" });
}
