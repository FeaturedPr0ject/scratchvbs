export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=180");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawUsername = req.query.username;
    const username = String(Array.isArray(rawUsername) ? rawUsername[0] : rawUsername || "").trim();
    const rawMax = Number(req.query.max);
    const max = Number.isFinite(rawMax) && rawMax > 0 ? Math.min(Math.floor(rawMax), 100) : 40;

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }

    const upstreamUrl = "https://scratch.mit.edu/messages/ajax/user-activity/?user=" +
        encodeURIComponent(username) + "&max=" + max;

    try {
        const upstream = await fetch(upstreamUrl, {
            headers: {
                "Accept": "text/html,application/xhtml+xml",
                "User-Agent": "Mozilla/5.0 (compatible; Scratch-Explorer/1.0)"
            }
        });

        const body = await upstream.text();
        res.setHeader("Content-Type", "text/html; charset=utf-8");

        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_ACTIVITY_API_ERROR" }));
        }

        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_ACTIVITY_API_UNAVAILABLE" });
    }
}
