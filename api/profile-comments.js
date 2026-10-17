export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=90");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawUsername = req.query.username;
    const rawPage = req.query.page;
    const username = String(Array.isArray(rawUsername) ? rawUsername[0] : rawUsername || "").trim();
    const pageValue = Number(Array.isArray(rawPage) ? rawPage[0] : rawPage || 1);
    const page = Number.isFinite(pageValue) && pageValue > 0 ? Math.min(Math.floor(pageValue), 500) : 1;

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }

    const upstreamUrl = "https://scratch.mit.edu/site-api/comments/user/" +
        encodeURIComponent(username) + "/?page=" + page + "&count=20";

    try {
        const upstream = await fetch(upstreamUrl, {
            headers: {
                "Accept": "text/html,application/xhtml+xml",
                "User-Agent": "Scratch-Explorer/1.0"
            }
        });

        const body = await upstream.text();
        res.setHeader("Content-Type", "text/html; charset=utf-8");

        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_PROFILE_COMMENTS_ERROR" }));
        }

        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_PROFILE_COMMENTS_UNAVAILABLE" });
    }
}
