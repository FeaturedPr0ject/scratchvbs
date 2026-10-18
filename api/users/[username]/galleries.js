export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=180");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawUsername = req.query.username;
    const username = String(Array.isArray(rawUsername) ? rawUsername[0] : rawUsername || "").trim();
    const rawType = req.query.type;
    const type = String(Array.isArray(rawType) ? rawType[0] : rawType || "").trim();

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }
    if (type !== "following" && type !== "curate") {
        return res.status(400).json({ error: "INVALID_STUDIO_LIST_TYPE" });
    }

    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : 20;
    const rawOffset = Number(req.query.offset);
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(Math.floor(rawOffset), 10000) : 0;
    const upstreamUrl = "https://api.scratch.mit.edu/users/" + encodeURIComponent(username) +
        "/galleries/" + type + "?limit=" + limit + "&offset=" + offset;

    try {
        const upstream = await fetch(upstreamUrl, {
            headers: {
                "Accept": "application/json",
                "User-Agent": "Scratch-Explorer/1.0"
            }
        });
        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_STUDIOS_API_ERROR" }));
        }
        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_STUDIOS_API_UNAVAILABLE" });
    }
}
