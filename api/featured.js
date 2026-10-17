export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    try {
        const upstream = await fetch("https://api.scratch.mit.edu/proxy/featured", {
            headers: {
                "Accept": "application/json",
                "User-Agent": "Scratch-Explorer/1.0"
            }
        });

        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");

        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_FEATURED_API_ERROR" }));
        }

        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_FEATURED_API_UNAVAILABLE" });
    }
}
