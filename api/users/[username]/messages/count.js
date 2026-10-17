export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawUsername = req.query.username;
    const username = String(Array.isArray(rawUsername) ? rawUsername[0] : rawUsername || "").trim();

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }

    try {
        const upstream = await fetch(
            "https://api.scratch.mit.edu/users/" + encodeURIComponent(username) + "/messages/count",
            {
                headers: {
                    "Accept": "application/json",
                    "User-Agent": "Scratch-Explorer/1.0"
                }
            }
        );

        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");

        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_API_ERROR" }));
        }

        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_API_UNAVAILABLE" });
    }
}
