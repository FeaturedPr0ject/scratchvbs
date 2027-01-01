export default async function handler(req, res) {
    const section = String(req.query.section || "detail");
    const cache = { detail: "s-maxage=120, stale-while-revalidate=300", activity: "s-maxage=30, stale-while-revalidate=90", comments: "s-maxage=30, stale-while-revalidate=90", curators: "s-maxage=60, stale-while-revalidate=180", managers: "s-maxage=60, stale-while-revalidate=180", projects: "s-maxage=60, stale-while-revalidate=180" };
    res.setHeader("Cache-Control", cache[section] || cache.detail);
    if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "METHOD_NOT_ALLOWED" }); }
    const rawId = req.query.id;
    const id = String(Array.isArray(rawId) ? rawId[0] : rawId || "").trim();
    if (!/^\d{1,20}$/.test(id)) return res.status(400).json({ error: "INVALID_STUDIO_ID" });
    const rawLimit = Number(req.query.limit);
    const rawOffset = Number(req.query.offset);
    const defaults = { activity: 20, comments: 20, curators: 24, managers: 24, projects: 24 };
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : (defaults[section] || 20);
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(Math.floor(rawOffset), 10000) : 0;
    const paths = { detail: "", activity: "/activity/", comments: "/comments", curators: "/curators", managers: "/managers", projects: "/projects" };
    if (!Object.prototype.hasOwnProperty.call(paths, section)) return res.status(400).json({ error: "INVALID_STUDIO_SECTION" });
    const params = new URLSearchParams();
    if (section !== "detail") {
        params.set("limit", String(limit));
        if (section !== "activity") params.set("offset", String(offset));
        if (section === "activity" && req.query.dateLimit) {
            const dateLimit = Array.isArray(req.query.dateLimit) ? req.query.dateLimit[0] : req.query.dateLimit;
            params.set("dateLimit", String(dateLimit));
        }
    }
    const suffix = paths[section] + (params.toString() ? "?" + params.toString() : "");
    try {
        const upstream = await fetch("https://api.scratch.mit.edu/studios/" + encodeURIComponent(id) + suffix, { headers: { "Accept": "application/json", "User-Agent": "Scratch-Explorer/1.0" } });
        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        if (!upstream.ok) return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_STUDIO_API_ERROR" }));
        return res.status(200).send(body);
    } catch (error) { return res.status(502).json({ error: "SCRATCH_STUDIO_API_UNAVAILABLE" }); }
}
