(function (global) {
    "use strict";

    const API_BASE = "/api/scratch";
    const UPLOADS_BASE = "https://uploads.scratch.mit.edu";

    async function requestUrl(url) {
        const response = await fetch(url, {
            method: "GET",
            headers: { "Accept": "application/json" }
        });

        if (!response.ok) {
            if (response.status === 404) {
                throw new Error("NOT_FOUND");
            }
            if (response.status === 429) {
                throw new Error("RATE_LIMIT");
            }
            throw new Error("HTTP_" + response.status);
        }

        return response.json();
    }

    function request(path) {
        return requestUrl(API_BASE + path);
    }

    function encode(value) {
        return encodeURIComponent(String(value || "").trim());
    }

    function getUser(username) {
        return request("?type=user&username=" + encode(username));
    }

    function getProjects(username, limit) {
        const count = Math.max(1, Math.min(Number(limit) || 12, 40));
        return requestUrl("/api/users/" + encode(username) + "/projects?limit=" + count + "&offset=0");
    }

    async function getActivity(username) {
        const response = await fetch("/api/activity?username=" + encode(username) + "&max=40", {
            method: "GET",
            headers: { "Accept": "text/html" }
        });
        const markup = await response.text();
        if (!response.ok) {
            throw new Error("ACTIVITY_HTTP_" + response.status);
        }

        const documentFragment = new DOMParser().parseFromString(markup, "text/html");
        const rows = Array.from(documentFragment.querySelectorAll("li"));
        const knownTypes = [
            ["is now following the studio", "studio-follow"],
            ["was promoted to manager of", "studio-manager"],
            ["became a curator of", "studio-curator"],
            ["shared the project", "project-share"],
            ["is now following", "user-follow"],
            ["favorited", "project-favorite"],
            ["loved", "project-love"],
            ["remixed", "project-remix"],
            ["joined scratch", "scratch-join"],
            ["added", "studio-add"]
        ];

        return rows.map(function (row) {
            const contentNode = row.querySelector("div");
            const timeNode = row.querySelector("span.time, .time");
            if (!contentNode || !timeNode) return null;

            const title = String(contentNode.textContent || "").replace(/\\s+/g, " ").trim();
            const lowerTitle = title.toLowerCase();
            const matchedType = knownTypes.find(function (entry) {
                return lowerTitle.includes(entry[0]);
            });
            const anchors = Array.from(contentNode.querySelectorAll("a"));
            let targetUrl = "";
            if (anchors.length) {
                const target = anchors[anchors.length - 1].getAttribute("href") || "";
                try {
                    const resolved = new URL(target, "https://scratch.mit.edu/");
                    if (resolved.protocol === "https:" && (resolved.hostname === "scratch.mit.edu" || resolved.hostname.endsWith(".scratch.mit.edu"))) {
                        targetUrl = resolved.href;
                    }
                } catch (error) {}
            }

            return {
                type: matchedType ? matchedType[1] : "activity",
                title: title || "Scratch activity",
                message: title || "Scratch activity",
                time: String(timeNode.textContent || "").replace(/\\s+/g, " ").trim(),
                url: targetUrl
            };
        }).filter(Boolean).slice(0, 6);
    }

    function getMessageCount(username) {
        return requestUrl("/api/users/" + encode(username) + "/messages/count");
    }

    function getProject(projectId) {
        return requestUrl("/api/projects/" + encode(projectId));
    }

    function avatarUrl(username, size) {
        return UPLOADS_BASE + "/users/" + encode(username) + "/avatars/" + (size || 90) + ".png";
    }

    function thumbnailUrl(projectId) {
        return UPLOADS_BASE + "/projects/thumbnails/" + encode(projectId) + ".png";
    }

    function profileUrl(username) {
        return "https://scratch.mit.edu/users/" + encode(username) + "/";
    }

    function projectUrl(projectId) {
        return "https://scratch.mit.edu/projects/" + encode(projectId) + "/";
    }

    global.ScratchAPI = {
        request: request,
        getUser: getUser,
        getProjects: getProjects,
        getActivity: getActivity,
        getMessageCount: getMessageCount,
        getProject: getProject,
        avatarUrl: avatarUrl,
        thumbnailUrl: thumbnailUrl,
        profileUrl: profileUrl,
        projectUrl: projectUrl
    };
})(window);
