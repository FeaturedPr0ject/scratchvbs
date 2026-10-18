export default async function handler(req, res) {
    res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const rawUsername = req.query.username;
    const username = String(Array.isArray(rawUsername) ? rawUsername[0] : rawUsername || "").trim();
    const rawType = req.query.type;
    const type = String(Array.isArray(rawType) ? rawType[0] : rawType || "").trim();

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
        return res.status(400).json({ error: "INVALID_USERNAME" });
    }
    if (type !== "following" && type !== "curate") {
        return res.status(400).json({ error: "INVALID_STUDIO_LIST_TYPE" });
    }

    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : 20;
    const rawOffset = Number(req.query.offset);
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(Math.floor(rawOffset), 10000) : 0;

    try {
        if (type === "curate") {
            const upstreamUrl = "https://api.scratch.mit.edu/users/" + encodeURIComponent(username) +
                "/studios/curate?limit=" + limit + "&offset=" + offset;
            const upstream = await fetch(upstreamUrl, {
                headers: {
                    "Accept": "application/json",
                    "User-Agent": "Scratch-Explorer/1.0"
                }
            });
            const body = await upstream.text();
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            if (!upstream.ok) {
                return res.status(upstream.status).send(body || JSON.stringify({ error: "SCRATCH_CURATED_STUDIOS_API_ERROR" }));
            }

            let galleries;
            try {
                galleries = JSON.parse(body);
            } catch (error) {
                return res.status(502).json({ error: "SCRATCH_CURATED_STUDIOS_INVALID_RESPONSE" });
            }
            if (!Array.isArray(galleries)) return res.status(200).json(galleries);

            try {
                const pageResponse = await fetch("https://scratch.mit.edu/users/" +
                    encodeURIComponent(username) + "/studios/curate/", {
                    headers: {
                        "Accept": "text/html,application/xhtml+xml",
                        "User-Agent": "Mozilla/5.0 (compatible; Scratch-Explorer/1.0)"
                    }
                });
                if (pageResponse.ok) {
                    const html = await pageResponse.text();
                    const ids = [];
                    const seenIds = new Set();
                    const linkPattern = /href=["'](?:https?:\\/\\/scratch\\.mit\\.edu)?\\/studios\\/(\\d+)(?:\\/[^"']*)?["']/gi;
                    let link;
                    while ((link = linkPattern.exec(html)) !== null) {
                        if (!seenIds.has(link[1])) {
                            seenIds.add(link[1]);
                            ids.push(link[1]);
                        }
                    }
                    if (ids.length) {
                        const byId = new Map(galleries.map(function (gallery) {
                            return [String(gallery.id || gallery.gallery_id || ""), gallery];
                        }));
                        const ordered = ids.map(function (id) { return byId.get(id); }).filter(Boolean);
                        const orderedIds = new Set(ordered.map(function (gallery) {
                            return String(gallery.id || gallery.gallery_id || "");
                        }));
                        galleries.forEach(function (gallery) {
                            const id = String(gallery.id || gallery.gallery_id || "");
                            if (!orderedIds.has(id)) ordered.push(gallery);
                        });
                        galleries = ordered;
                    }
                }
            } catch (error) {}

            return res.status(200).json(galleries.slice(offset, offset + limit));
        }

        const profileUrl = "https://scratch.mit.edu/users/" + encodeURIComponent(username) + "/studios_following/";
        const upstream = await fetch(profileUrl, {
            headers: {
                "Accept": "text/html,application/xhtml+xml",
                "User-Agent": "Mozilla/5.0 (compatible; Scratch-Explorer/1.0)"
            }
        });
        const html = await upstream.text();
        if (!upstream.ok) {
            return res.status(upstream.status).json({ error: "SCRATCH_FOLLOWED_STUDIOS_PAGE_ERROR" });
        }

        function decodeHtml(value) {
            return String(value || "")
                .replace(/&amp;/g, "&")
                .replace(/&quot;/g, '"')
                .replace(/&#39;|&apos;/g, "'")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .replace(/&#(\d+);/g, function (_, number) {
                    return String.fromCodePoint(Number(number));
                })
                .replace(/&#x([\da-f]+);/gi, function (_, number) {
                    return String.fromCodePoint(parseInt(number, 16));
                });
        }

        function attribute(source, name) {
            const pattern = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(['\"])([\\s\\S]*?)\\1", "i");
            const match = String(source || "").match(pattern);
            return match ? decodeHtml(match[2]) : "";
        }

        function plainText(value) {
            return decodeHtml(String(value || "")
                .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
                .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
                .replace(/<[^>]*>/g, " ")
                .replace(/\s+/g, " ")).trim();
        }

        const studios = [];
        const seen = new Set();
        const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
        let match;
        while ((match = anchorPattern.exec(html)) !== null) {
            const attrs = match[1] || "";
            const inner = match[2] || "";
            const href = attribute(attrs, "href");
            if (!href) continue;

            let url;
            try {
                url = new URL(href, "https://scratch.mit.edu/");
            } catch (error) {
                continue;
            }
            if (url.hostname !== "scratch.mit.edu" && !url.hostname.endsWith(".scratch.mit.edu")) continue;
            const idMatch = url.pathname.match(/^\/studios\/(\d+)(?:\/|$)/);
            if (!idMatch || seen.has(idMatch[1])) continue;

            const id = idMatch[1];
            seen.add(id);
            const imageAlt = (inner.match(/<img\b([^>]*)>/i) || [])[1] || "";
            const title = attribute(attrs, "title") || attribute(attrs, "aria-label") ||
                attribute(imageAlt, "alt") || plainText(inner) || ("Studio " + id);
            studios.push({
                id: id,
                title: title,
                image: "https://uploads.scratch.mit.edu/galleries/thumbnails/" + id + ".png"
            });
        }

        const page = studios.slice(offset, offset + limit);
        for (let i = 0; i < page.length; i += 6) {
            await Promise.all(page.slice(i, i + 6).map(async function (studio) {
                if (!/^Studio \d+$/.test(String(studio.title || ""))) return;
                try {
                    const detailResponse = await fetch("https://api.scratch.mit.edu/studios/" + encodeURIComponent(studio.id), {
                        headers: {
                            "Accept": "application/json",
                            "User-Agent": "Scratch-Explorer/1.0"
                        }
                    });
                    if (!detailResponse.ok) return;
                    const detail = await detailResponse.json();
                    if (detail && (detail.title || detail.name)) studio.title = String(detail.title || detail.name);
                    if (detail && typeof detail.image === "string" && detail.image) studio.image = detail.image;
                    if (detail && detail.stats && Number.isFinite(Number(detail.stats.followers))) {
                        studio.followers = Number(detail.stats.followers);
                    }
                } catch (error) {}
            }));
        }

        res.setHeader("Content-Type", "application/json; charset=utf-8");
        return res.status(200).json(page);
    } catch (error) {
        return res.status(502).json({
            error: type === "following" ? "SCRATCH_FOLLOWED_STUDIOS_UNAVAILABLE" : "SCRATCH_CURATED_STUDIOS_API_UNAVAILABLE"
        });
    }
}
