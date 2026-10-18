(function () {
    "use strict";

    const api = window.ScratchAPI;
    const i18n = window.ScratchI18n;
    const form = document.getElementById("search-form");
    const input = document.getElementById("username");
    const status = document.getElementById("status");
    const profile = document.getElementById("profile");
    const projects = document.getElementById("projects");
    const projectHeading = document.getElementById("project-heading");
    const viewAll = document.getElementById("view-all-projects");
    const userProjects = document.getElementById("user-projects");
    let carouselOffset = 0;
    let projectCount = 0;

    document.title = i18n.t("title");
    const pageTitle = document.getElementById("page-title");
    const pageSubtitle = document.getElementById("page-subtitle");
    const searchLabel = document.getElementById("search-label");
    const searchButton = document.getElementById("search-button");
    if (pageTitle) pageTitle.textContent = i18n.t("title");
    if (pageSubtitle) pageSubtitle.textContent = i18n.t("subtitle");
    if (searchLabel) searchLabel.textContent = i18n.t("searchLabel");
    input.placeholder = i18n.t("searchPlaceholder");
    if (searchButton) searchButton.textContent = i18n.t("searchButton");
    projectHeading.textContent = i18n.locale === "vi" ? "Dự án đã chia sẻ" : "Shared Projects";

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
        return date.toLocaleDateString(i18n.locale === "vi" ? "vi-VN" : "en-US", {year:"numeric",month:"short",day:"numeric"});
    }

    function relativeDate(value) {
        if (!value) return "";
        const time = new Date(value).getTime();
        if (!Number.isFinite(time)) return "";
        const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
        if (days < 1) return "today";
        if (days < 7) return days + " days ago";
        if (days < 30) return Math.floor(days / 7) + " weeks ago";
        if (days < 365) return Math.floor(days / 30) + " months ago";
        return Math.floor(days / 365) + " year ago";
    }

    function internalScratchUrl(value) {
        try {
            const url = new URL(value, window.location.origin);
            if (url.hostname !== "scratch.mit.edu" && !url.hostname.endsWith(".scratch.mit.edu")) return "";
            let match = url.pathname.match(/^\/projects\/(\d+)(?:\/(?:remix|editor))?\/?$/);
            if (match) return "./project.html?id=" + encodeURIComponent(match[1]);
            match = url.pathname.match(/^\/projects\/(\d+)\/comments\/?$/);
            if (match) return "./project.html?id=" + encodeURIComponent(match[1]) + "#project-comments";
            match = url.pathname.match(/^\/users\/([a-zA-Z0-9_-]{1,30})(?:\/(projects|studios|favorites|comments))?\/?$/);
            if (match && match[2] === "projects") return "./projects.html?user=" + encodeURIComponent(match[1]);
            if (match) return "./users.html?username=" + encodeURIComponent(match[1]);
            if (match) return "./users.html?username=" + encodeURIComponent(match[1]);
            match = url.pathname.match(/^\/studios\/(\d+)(?:\/.*)?$/);
            if (match) return "./studio.html?id=" + encodeURIComponent(match[1]);
            if (url.pathname.startsWith("/search/projects")) return "./search.html?q=" + encodeURIComponent(url.searchParams.get("q") || "");
            if (url.pathname === "/") return "./";
            return "./";
        } catch (error) {}
        return "";
    }

    function activityIcon(type) {
        const paths = {
            "project-love": "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
            "project-favorite": "m12 2.5 2.9 6 6.6 1-4.8 4.7 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.7 6.6-1Z",
            "user-follow": "M16 21v-1.7c0-2.2-2-4-4.5-4h-4c-2.5 0-4.5 1.8-4.5 4V21m6.5-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-4v6m-3-3h6",
            "studio-follow": "M3 5.5h18v13H3zM7 3v5m10-5v5M7 16h3m3 0h4",
            "project-share": "M4 12V5h16v14H4v-7m0 0h11m-4-4 4 4-4 4",
            "project-remix": "M7 7h11l-3-3m3 3-3 3M17 17H6l3 3m-3-3 3-3",
            "studio-add": "M4 4h16v16H4zM12 8v8m-4-4h8",
            "studio-curator": "M12 3 14.5 8.2 20 9l-4 3.8.9 5.5-4.9-2.6-4.9 2.6.9-5.5L4 9l5.5-.8Z"
        };
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        const pathNode = document.createElementNS(ns, "path");
        pathNode.setAttribute("d", paths[type] || "M4 4h16v16H4z");
        svg.appendChild(pathNode);
        const wrapper = element("span", "activity-icon");
        wrapper.appendChild(svg);
        return wrapper;
    }

    function errorMessage(error) {
        if (error.message === "NOT_FOUND" || error.message === "HTTP_404") return i18n.t("notFound");
        if (error.message === "RATE_LIMIT" || error.message === "HTTP_429") return i18n.t("rateLimit");
        return i18n.t("error");
    }

    function addProfile(user, sharedProjects, activities, messageCount) {
        profile.replaceChildren();
        const shell = element("section", "profile-shell");
        const top = element("div", "profile-top");
        const avatar = element("img", "avatar");
        avatar.src = user.profile?.images?.["90x90"] || api.avatarUrl(user.username, 90);
        avatar.alt = user.username + " avatar";
        avatar.onerror = function () { avatar.src = "https://scratch.mit.edu/images/avatars/default.png"; };
        const topDetails = element("div");
        topDetails.appendChild(element("h2", "username", user.username));
        topDetails.appendChild(element("div", "profile-meta", "Scratcher | Joined " + relativeDate(user.history?.joined)));
        if (user.profile?.country) topDetails.appendChild(element("div", "profile-meta", user.profile.country));
        if (Number.isFinite(messageCount) && messageCount >= 0) {
            topDetails.appendChild(element("div", "profile-meta", (i18n.locale === "vi" ? "Thông báo: " : "Messages: ") + messageCount.toLocaleString()));
        } else {
            topDetails.appendChild(element("div", "profile-meta", i18n.locale === "vi" ? "Thông báo: không thể tải" : "Messages: unavailable"));
        }
        top.append(avatar, topDetails);

        const columns = element("div", "profile-columns");
        const aboutColumn = element("section", "profile-column");
        aboutColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Giới thiệu" : "About me"));
        aboutColumn.appendChild(element("div", "profile-placeholder", user.profile?.bio || (i18n.locale === "vi" ? "Thêm đôi điều về bạn" : "Add a bit about yourself")));
        aboutColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Đang thực hiện" : "What I'm working on"));
        aboutColumn.appendChild(element("div", "profile-placeholder", user.profile?.status || (i18n.locale === "vi" ? "Mô tả việc bạn đang làm" : "Describe what you're working on")));

        const wipColumn = element("section", "profile-column");
        wipColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Dự án đang làm" : "Work In Progress"));
        const firstSharedProject = Array.isArray(sharedProjects) && sharedProjects.length ? sharedProjects[0] : null;
        const wip = firstSharedProject;
        if (wip) {
            const wipLink = element("a", "wip-project");
            wipLink.href = "./project.html?id=" + encodeURIComponent(wip.id);
            const wipImage = element("img");
            wipImage.src = api.thumbnailUrl(wip.id);
            wipImage.alt = wip.title || "Project";
            wipImage.width = 480;
            wipImage.height = 360;
            wipLink.appendChild(wipImage);
            wipLink.appendChild(element("div", "", wip.title || "Untitled project"));
            wipColumn.appendChild(wipLink);
        } else {
            wipColumn.appendChild(element("div", "profile-placeholder", "No shared projects to preview"));
        }

        const activityColumn = element("section", "profile-column");
        activityColumn.id = "activity-column";
        activityColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Hoạt động gần đây" : "What I've been doing"));
        const activityList = element("ul", "activity-list");
        if (Array.isArray(activities) && activities.length) {
            activities.slice(0, 4).forEach(function (item) {
                const li = element("li", "activity-item");
                li.appendChild(activityIcon(item.type));
                const content = element("div");
                const title = item.title || item.message || (item.type ? item.type.replace(/([a-z])([A-Z])/g, "$1 $2") : "Scratch activity");
                if (item.url) {
                    const link = element("a", "activity-link", title);
                    const internal = internalScratchUrl(item.url);
                    link.href = internal || item.url;
                    if (!internal) {
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                    }
                    content.appendChild(link);
                } else {
                    content.appendChild(element("div", "activity-description", title));
                }
                const timestamp = item.time || (item.datetime ? relativeDate(item.datetime) : "");
                if (timestamp) content.appendChild(element("div", "activity-time", timestamp));
                li.appendChild(content);
                activityList.appendChild(li);
            });
        } else {
            activityList.appendChild(element("li", "activity-item activity-unavailable", "No public activity is available right now."));
        }
        activityColumn.appendChild(activityList);
        columns.append(aboutColumn, wipColumn, activityColumn);
        shell.append(top, columns);
        profile.appendChild(shell);
    }

    function updateCarousel() {
        const first = projects.firstElementChild;
        if (!first) return;
        const style = getComputedStyle(projects);
        const gap = parseFloat(style.columnGap || style.gap) || 0;
        const step = first.getBoundingClientRect().width + gap;
        projects.style.transform = "translateX(" + (-carouselOffset * step) + "px)";
        const visible = Math.max(1, Math.floor(projects.parentElement.clientWidth / step));
        document.getElementById("projects-prev").disabled = carouselOffset <= 0;
        document.getElementById("projects-next").disabled = carouselOffset >= Math.max(0, projectCount - visible);
    }

    function addProjects(items, username) {
        userProjects.classList.add("is-visible");
        projects.replaceChildren();
        projects.style.transform = "translateX(0)";
        carouselOffset = 0;
        projectCount = Array.isArray(items) ? items.length : 0;
        viewAll.href = "./projects.html?user=" + encodeURIComponent(username);
        if (!projectCount) {
            projects.appendChild(element("p", "muted empty-projects", i18n.t("noProjects")));
            return;
        }
        projectHeading.textContent = (i18n.locale === "vi" ? "Dự án đã chia sẻ" : "Shared Projects") + " (" + projectCount + ")";
        items.forEach(function (project) {
            const card = element("article", "project-card");
            const imageLink = element("a", "project-image-link");
            imageLink.href = "./project.html?id=" + encodeURIComponent(project.id);
            const image = element("img", "project-image");
            image.src = api.thumbnailUrl(project.id);
            image.alt = project.title || "Scratch project";
            image.width = 480;
            image.height = 360;
            image.loading = "lazy";
            image.onerror = function () { image.removeAttribute("src"); };
            imageLink.appendChild(image);
            const content = element("div", "project-content");
            content.appendChild(element("h3", "project-title", project.title || "Untitled project"));
            content.appendChild(element("p", "project-author", "by " + (project.author?.username || username)));
            card.append(imageLink, content);
            projects.appendChild(card);
        });
        updateCarousel();
    }

    document.getElementById("projects-prev").addEventListener("click", function () {
        carouselOffset = Math.max(0, carouselOffset - 1);
        updateCarousel();
    });
    document.getElementById("projects-next").addEventListener("click", function () {
        carouselOffset = Math.min(Math.max(0, projectCount - 1), carouselOffset + 1);
        updateCarousel();
    });
    window.addEventListener("resize", updateCarousel);

    async function search(username) {
        const clean = username.trim();
        if (!clean) return input.focus();
        if (window.ScratchProfileStudios) window.ScratchProfileStudios.reset();
        status.textContent = i18n.t("loading");
        status.className = "status loading";
        if (window.ScratchProfileComments) window.ScratchProfileComments.reset();
        profile.replaceChildren();
        projects.replaceChildren();
        userProjects.classList.remove("is-visible");
        form.querySelector("button").disabled = true;
        try {
            const result = await window.ScratchData.fetchUser(clean);
            const user = result.user;
            let items = [];
            let activities = [];
            let messageCount = null;
            try { items = await api.getProjects(user.username, 25); } catch (error) {}
            try { activities = await api.getActivity(user.username); } catch (error) {}
            try {
                const messageData = await api.getMessageCount(user.username);
                const count = typeof messageData === "number" ? messageData : Number(messageData?.count);
                if (Number.isFinite(count) && count >= 0) messageCount = count;
            } catch (error) {}
            addProfile(user, items, activities, messageCount);
            if (window.ScratchProfileStudios) window.ScratchProfileStudios.load(user.username);
            if (window.ScratchProfileComments) window.ScratchProfileComments.load(user.username);
            status.textContent = "";
            status.className = "status";
            history.replaceState(null, "", "?username=" + encodeURIComponent(user.username) + window.location.hash);
            addProjects(items, user.username);
            if (window.location.hash === "#activity-column") {
                requestAnimationFrame(function () {
                    const activityColumn = document.getElementById("activity-column");
                    if (activityColumn) activityColumn.scrollIntoView({ behavior: "smooth", block: "center" });
                });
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
    const queryParams = new URLSearchParams(window.location.search);
    const initial = queryParams.get("username") || queryParams.get("user") || queryParams.get("users");
    if (initial) { input.value = initial; search(initial); }
})();
