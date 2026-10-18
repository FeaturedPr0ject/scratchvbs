export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=180");
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawId = req.query.id;
    const id = String(Array.isArray(rawId) ? rawId[0] : rawId || "").trim();
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : 24;
    const rawOffset = Number(req.query.offset);
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(Math.floor(rawOffset), 10000) : 0;

    if (!/^\d{1,20}$/.test(id)) return res.status(400).json({ error: "INVALID_STUDIO_ID" });

    try {
        const upstreamUrl = "https://api.scratch.mit.edu/studios/" + encodeURIComponent(id) +
            "/managers?limit=" + limit + "&offset=" + offset;
        const upstream = await fetch(upstreamUrl, {
            headers: { "Accept": "application/json", "User-Agent": "Scratch-Explorer/1.0" }
        });
        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        if (!upstream.ok) return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_STUDIO_MANAGERS_ERROR" }));
        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_STUDIO_MANAGERS_UNAVAILABLE" });
    }
}
