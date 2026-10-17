(function (global) {
    "use strict";

    const API_BASE = "https://api.scratch.mit.edu";
    const UPLOADS_BASE = "https://uploads.scratch.mit.edu";

    async function request(path) {
        const response = await fetch(API_BASE + path, {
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

    function encode(value) {
        return encodeURIComponent(String(value || "").trim());
    }

    function getUser(username) {
        return request("/users/" + encode(username) + "/");
    }

    function getProjects(username, limit) {
        const count = Math.max(1, Math.min(Number(limit) || 12, 40));
        return request("/users/" + encode(username) + "/projects?limit=" + count + "&offset=0");
    }

    function getProject(projectId) {
        return request("/projects/" + encode(projectId));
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
        getProject: getProject,
        avatarUrl: avatarUrl,
        thumbnailUrl: thumbnailUrl,
        profileUrl: profileUrl,
        projectUrl: projectUrl
    };
})(window);
