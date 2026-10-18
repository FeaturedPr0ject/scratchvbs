export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=90");
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawId = req.query.id;
    const id = String(Array.isArray(rawId) ? rawId[0] : rawId || "").trim();
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : 20;
    const rawDateLimit = req.query.dateLimit;
    const dateLimit = String(Array.isArray(rawDateLimit) ? rawDateLimit[0] : rawDateLimit || "").trim();

    if (!/^\d{1,20}$/.test(id)) return res.status(400).json({ error: "INVALID_STUDIO_ID" });

    const params = new URLSearchParams();
    params.set("limit", String(limit));
    if (dateLimit) params.set("dateLimit", dateLimit);

    try {
        const upstreamUrl = "https://api.scratch.mit.edu/studios/" + encodeURIComponent(id) +
            "/activity/?" + params.toString();
        const upstream = await fetch(upstreamUrl, {
            headers: { "Accept": "application/json", "User-Agent": "Scratch-Explorer/1.0" }
        });
        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        if (!upstream.ok) return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_STUDIO_ACTIVITY_ERROR" }));
        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_STUDIO_ACTIVITY_UNAVAILABLE" });
    }
}
