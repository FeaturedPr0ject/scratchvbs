(function () {
    "use strict";

    const api = window.ScratchAPI;
    const i18n = window.ScratchI18n;
    const form = document.getElementById("search-form");
    const input = document.getElementById("username");
    const status = document.getElementById("status");
    const profile = document.getElementById("profile");
    const projects = document.getElementById("projects");
    const rawJson = document.getElementById("raw-json");
    const projectHeading = document.getElementById("project-heading");

    document.title = i18n.t("title");
    document.getElementById("page-title").textContent = i18n.t("title");
    document.getElementById("page-subtitle").textContent = i18n.t("subtitle");
    document.getElementById("search-label").textContent = i18n.t("searchLabel");
    input.placeholder = i18n.t("searchPlaceholder");
    document.getElementById("search-button").textContent = i18n.t("searchButton");
    projectHeading.textContent = i18n.t("projects");
    status.textContent = i18n.t("empty");

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function safeDate(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleDateString(i18n.locale === "vi" ? "vi-VN" : "en-US", {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    }

    function errorMessage(error) {
        if (error.message === "NOT_FOUND") return i18n.t("notFound");
        if (error.message === "RATE_LIMIT") return i18n.t("rateLimit");
        return i18n.t("error");
    }

    function addProfile(user) {
        profile.replaceChildren();

        const card = element("section", "profile-card");
        const avatar = element("img", "avatar");
        avatar.src = (user.profile && user.profile.images && user.profile.images["90x90"]) || api.avatarUrl(user.username, 90);
        avatar.alt = user.username + " avatar";
        avatar.loading = "lazy";
        avatar.onerror = function () {
            avatar.src = "https://scratch.mit.edu/images/avatars/default.png";
        };

        const details = element("div", "profile-details");
        details.appendChild(element("h2", "username", user.username));
        const joined = safeDate(user.history && user.history.joined);
        if (joined) details.appendChild(element("p", "muted", i18n.t("joined") + ": " + joined));

        const location = user.profile && user.profile.country;
        if (location) details.appendChild(element("p", "muted", i18n.t("location") + ": " + location));

        const about = user.profile && user.profile.bio;
        if (about) {
            details.appendChild(element("h3", "", i18n.t("bio")));
            details.appendChild(element("p", "profile-text", about));
        }

        const statusText = user.profile && user.profile.status;
        if (statusText) {
            details.appendChild(element("h3", "", i18n.t("status")));
            details.appendChild(element("p", "profile-text", statusText));
        }

        const link = element("a", "button secondary", i18n.t("openProfile"));
        link.href = api.profileUrl(user.username);
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        card.append(avatar, details);
        card.appendChild(link);
        profile.appendChild(card);
    }

    function addProjects(items) {
        projects.replaceChildren();
        if (!Array.isArray(items) || items.length === 0) {
            projects.appendChild(element("p", "muted empty-projects", i18n.t("noProjects")));
            return;
        }

        items.forEach(function (project) {
            const card = element("article", "project-card");
            const imageLink = element("a", "project-image-link");
            imageLink.href = api.projectUrl(project.id);
            imageLink.target = "_blank";
            imageLink.rel = "noopener noreferrer";

            const image = element("img", "project-image");
            image.src = api.thumbnailUrl(project.id);
            image.alt = project.title || "Scratch project";
            image.loading = "lazy";
            image.onerror = function () {
                image.classList.add("image-error");
                image.removeAttribute("src");
            };
            imageLink.appendChild(image);

            const content = element("div", "project-content");
            content.appendChild(element("h3", "project-title", project.title || "Untitled project"));

            const stats = project.stats || {};
            const statLine = [
                (stats.views || 0) + " " + i18n.t("views"),
                (stats.loves || 0) + " " + i18n.t("loves"),
                (stats.favorites || 0) + " " + i18n.t("favorites")
            ].join(" · ");
            content.appendChild(element("p", "muted project-stats", statLine));

            const link = element("a", "button project-button", i18n.t("openProject"));
            link.href = api.projectUrl(project.id);
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            content.appendChild(link);

            card.append(imageLink, content);
            projects.appendChild(card);
        });
    }

    async function search(username) {
        const clean = username.trim();
        if (!clean) {
            input.focus();
            return;
        }

        status.textContent = i18n.t("loading");
        status.className = "status loading";
        profile.replaceChildren();
        projects.replaceChildren();
        rawJson.replaceChildren();
        form.querySelector("button").disabled = true;

        try {
            const result = await window.ScratchData.fetchUser(clean);
            const user = result.user;
            addProfile(user);

            const details = element("details", "json-details");
            const summary = element("summary", "", "View raw API JSON");
            const json = element("pre");
            json.textContent = JSON.stringify(result.raw, null, 2);
            details.append(summary, json);
            rawJson.appendChild(details);

            status.textContent = "";
            status.className = "status";
            history.replaceState(null, "", "?user=" + encodeURIComponent(user.username));

            try {
                const items = await api.getProjects(user.username, 12);
                addProjects(items);
            } catch (projectError) {
                projects.replaceChildren(element("p", "muted empty-projects", i18n.t("noProjects")));
            }
        } catch (error) {
            status.textContent = errorMessage(error);
            status.className = "status error";
        } finally {
            form.querySelector("button").disabled = false;
        }
    }

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        search(input.value);
    });

    const initial = new URLSearchParams(window.location.search).get("user");
    if (initial) {
        input.value = initial;
        search(initial);
    }
})();
