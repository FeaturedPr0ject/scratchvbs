export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "METHOD_NOT_ALLOWED" }); }
    const type = String(req.query.type || "projects");
    if (type !== "projects" && type !== "studios") return res.status(400).json({ error: "INVALID_SEARCH_TYPE" });
    const rawQuery = req.query.q;
    const query = String(Array.isArray(rawQuery) ? rawQuery[0] : rawQuery || "").trim();
    if (!query || query.length > 200) return res.status(400).json({ error: "INVALID_QUERY", message: "Enter a search phrase of 1–200 characters." });
    const rawLimit = Number(req.query.limit);
    const rawOffset = Number(req.query.offset);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : 20;
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(Math.floor(rawOffset), 10000) : 0;
    const upstreamUrl = "https://api.scratch.mit.edu/search/" + type + "?q=" + encodeURIComponent(query) + "&limit=" + limit + "&offset=" + offset;
    try {
        const upstream = await fetch(upstreamUrl, { headers: { "Accept": "application/json", "User-Agent": "Scratch-Explorer/1.0" } });
        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        if (!upstream.ok) return res.status(upstream.status).send(body || JSON.stringify({ error: type === "studios" ? "SCRATCH_STUDIO_SEARCH_API_ERROR" : "SCRATCH_SEARCH_API_ERROR" }));
        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: type === "studios" ? "SCRATCH_STUDIO_SEARCH_API_UNAVAILABLE" : "SCRATCH_SEARCH_API_UNAVAILABLE" });
    }
}
