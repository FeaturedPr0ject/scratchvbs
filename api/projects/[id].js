export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawId = req.query.id;
    const projectId = String(Array.isArray(rawId) ? rawId[0] : rawId || "").trim();

    if (!/^\d{1,20}$/.test(projectId)) {
        return res.status(400).json({ error: "INVALID_PROJECT_ID" });
    }

    try {
        const upstream = await fetch("https://api.scratch.mit.edu/projects/" + encodeURIComponent(projectId), {
            headers: {
                "Accept": "application/json",
                "User-Agent": "Scratch-Explorer/1.0"
            }
        });

        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");

        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_PROJECT_API_ERROR" }));
        }

        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_PROJECT_API_UNAVAILABLE" });
    }
}
