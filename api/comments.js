export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=20, stale-while-revalidate=60");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const username = String(req.query.username || "").trim();
    const projectId = String(req.query.projectId || "").trim();
    const commentId = String(req.query.commentId || "").trim();
    const includeReplies = String(req.query.replies || "") === "1";
    const limitValue = Number(req.query.limit);
    const offsetValue = Number(req.query.offset);
    const limit = Number.isFinite(limitValue) && limitValue > 0 ? Math.min(Math.floor(limitValue), 40) : 20;
    const offset = Number.isFinite(offsetValue) && offsetValue >= 0 ? Math.min(Math.floor(offsetValue), 10000) : 0;

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }
    if (!/^\d{1,20}$/.test(projectId)) {
        return res.status(400).json({ error: "INVALID_PROJECT_ID" });
    }
    if (commentId && !/^\d{1,20}$/.test(commentId)) {
        return res.status(400).json({ error: "INVALID_COMMENT_ID" });
    }
    if (includeReplies && !commentId) {
        return res.status(400).json({ error: "COMMENT_ID_REQUIRED" });
    }

    const base = "https://api.scratch.mit.edu/users/" + encodeURIComponent(username) +
        "/projects/" + encodeURIComponent(projectId) + "/comments";
    const upstreamUrl = includeReplies
        ? base + "/" + encodeURIComponent(commentId) + "/replies?limit=" + limit + "&offset=" + offset
        : base + "?limit=" + limit + "&offset=" + offset;

    try {
        const upstream = await fetch(upstreamUrl, {
            headers: {
                "Accept": "application/json",
                "User-Agent": "Scratch-Explorer/1.0"
            }
        });

        const body = await upstream.text();
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        if (!upstream.ok) {
            return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_COMMENTS_API_ERROR" }));
        }
        return res.status(200).send(body);
    } catch (error) {
        return res.status(502).json({ error: "SCRATCH_COMMENTS_API_UNAVAILABLE" });
    }
}
