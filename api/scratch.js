export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const username = String(req.query.username || "").trim();
    const type = String(req.query.type || "user");

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }

    if (type !== "user" && type !== "projects" && type !== "activity") {
        return res.status(400).json({ error: "INVALID_TYPE" });
    }

    const limit = Math.max(1, Math.min(Number(req.query.limit) || 25, 40));
    const path = type === "user"
        ? "/users/" + encodeURIComponent(username) + "/"
        : type === "activity"
            ? "/users/" + encodeURIComponent(username) + "/activity"
            : "/users/" + encodeURIComponent(username) + "/projects?limit=" + limit + "&offset=0";

    try {
        const upstream = await fetch("https://api.scratch.mit.edu" + path, {
            headers: {
                "Accept": "application/json",
                "User-Agent": "Scratch-Explorer/1.0"
            }
        });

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
