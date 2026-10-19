(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const queryUser = String(params.get("user") || params.get("username") || "").trim();
    const status = document.getElementById("project-status");
    const prompt = document.getElementById("signin-prompt");
    const openSignin = document.getElementById("open-signin");
    const message = document.getElementById("my-stuff-message");
    const list = document.getElementById("project-list");
    const panelTitle = document.getElementById("panel-title");
    const sortSelect = document.getElementById("sort-projects");
    const loadMoreWrap = document.getElementById("load-more-wrap");
    const loadMoreButton = document.getElementById("load-more");
    const footer = document.getElementById("my-stuff-footer");
    const categoryButtons = Array.from(document.querySelectorAll("[data-category]"));
    const countAll = document.getElementById("count-all");
    const countShared = document.getElementById("count-shared");
    const countUnshared = document.getElementById("count-unshared");
    const countStudios = document.getElementById("count-studios");
    const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;
    const pageSize = 40;

    let currentUser = "";
    let currentCategory = "all";
    let allProjects = [];
    let studios = [];
    let projectOffset = 0;
    let loadingProjects = false;
    let loadingStudios = false;
    let hasMoreProjects = false;
    let loadedAllProjects = false;
    let studioLoadFailed = false;

    function node(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = String(text);
        return element;
    }

    function savedUsername() {
        try {
            return String(localStorage.getItem("scratchExplorerUsername") || "").trim();
        } catch (error) {
            return "";
        }
    }

    function setStatus(text, kind) {
        status.hidden = !text;
        status.className = "my-stuff-status" + (kind === "error" ? " error" : "");
        status.textContent = text || "";
    }

    function setMessage(text, visible) {
        message.textContent = text || "";
        message.hidden = !visible || !text;
    }

    function updateCounts() {
        const count = allProjects.length;
        countAll.textContent = "( " + (loadedAllProjects ? count : "…") + " )";
        countShared.textContent = "( " + (loadedAllProjects ? sharedProjects().length : "…") + " )";
        countUnshared.textContent = "( — )";
        countStudios.textContent = "( " + (studioLoadFailed ? "—" : studios.length || "…") + " )";
    }

    function isShared(project) {
        if (typeof project.is_published === "boolean") return project.is_published;
        if (typeof project.public === "boolean") return project.public;
        if (project.visibility && typeof project.visibility.public === "boolean") return project.visibility.public;
        return true;
    }

    function sharedProjects() {
        return allProjects.filter(isShared);
    }

    function parseDate(project) {
        const value = project && project.history && (project.history.modified || project.history.shared || project.history.created) ||
            project && (project.modified || project.last_modified || project.updated_at);
        const date = value ? new Date(value) : null;
        return date && Number.isFinite(date.getTime()) ? date : null;
    }

    function formatDate(project) {
        const date = parseDate(project);
        if (!date) return "Last modified: —";
        return "Last modified: " + date.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function metric(project, key) {
        const value = Number(project && project.stats && project.stats[key]);
        return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
    }

    function sharedProjectAction(project) {
        const id = String(project.id);
        const button = node("a", "project-row-action", isShared(project) ? "Unshare" : "Delete");
        button.href = "https://scratch.mit.edu/projects/" + encodeURIComponent(id) + "/editor/";
        button.target = "_blank";
        button.rel = "noopener noreferrer";
        button.title = isShared(project)
            ? "Open the official Scratch editor to manage sharing for this project"
            : "Open the official Scratch editor to manage this project";
        return button;
    }

    function addStat(container, kind, value) {
        const stat = node("span", "stat-item");
        const icons = {
            views: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C6.5 5 2.3 9.2 1 12c1.3 2.8 5.5 7 11 7s9.7-4.2 11-7c-1.3-2.8-5.5-7-11-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z"/><circle cx="12" cy="12" r="2.1"/></svg>',
            remixes: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10l-2.5-2.5L16 3l5 5-5 5-1.5-1.5L17 9H7a3 3 0 0 0 0 6h2v2H7a5 5 0 0 1 0-10Zm10 10H7l2.5 2.5L8 21l-5-5 5-5 1.5 1.5L7 15h10a3 3 0 0 0 0-6h-2V7h2a5 5 0 0 1 0 10Z"/></svg>',
            loves: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-9-5.6-9-12a4.8 4.8 0 0 1 9-2.4A4.8 4.8 0 0 1 21 9c0 6.4-9 12-9 12Z"/></svg>',
            favorites: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.4 2.9 6 6.6 1-4.8 4.7 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6-4.8-4.7 6.6-1z"/></svg>',
            comments: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H10l-6 4v-4H3z"/></svg>'
        };
        stat.innerHTML = icons[kind] || "";
        stat.appendChild(node("span", "", Number(value || 0).toLocaleString()));
        container.appendChild(stat);
    }

    function projectRow(project) {
        const id = String(project && project.id || "");
        if (!/^\d{1,20}$/.test(id)) return null;

        const row = node("article", "project-row");
        const imageLink = node("a", "project-thumb-link");
        imageLink.href = "./project.html?id=" + encodeURIComponent(id);
        imageLink.setAttribute("aria-label", "View " + String(project.title || "Scratch project"));

        const image = node("img", "project-thumb");
        image.src = window.ScratchAPI.thumbnailUrl(id);
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.width = 480;
        image.height = 360;
        image.onerror = function () {
            image.onerror = null;
            image.removeAttribute("src");
            imageLink.classList.add("is-empty");
        };
        imageLink.append(image, node("span", "project-thumb-empty", "No thumbnail"));

        const main = node("div", "project-row-main");
        const title = node("a", "project-row-title", String(project.title || "Untitled project"));
        title.href = "./project.html?id=" + encodeURIComponent(id);
        title.title = String(project.title || "Untitled project");

        const modified = node("span", "project-modified", formatDate(project));
        const actions = node("div", "project-row-actions");
        const inside = node("a", "scratch-old-button", "See inside");
        inside.href = "./editor.html?id=" + encodeURIComponent(id);
        const official = node("a", "scratch-old-button", "View");
        official.href = "./project.html?id=" + encodeURIComponent(id);
        actions.append(inside, official);
        main.append(title, modified, actions);

        const right = node("div", "project-row-right");
        const stats = node("div", "project-stats");
        addStat(stats, "views", metric(project, "views"));
        addStat(stats, "remixes", metric(project, "remixes"));
        addStat(stats, "loves", metric(project, "loves"));
        addStat(stats, "favorites", metric(project, "favorites"));
        addStat(stats, "comments", metric(project, "comments"));
        right.append(stats, sharedProjectAction(project));

        row.append(imageLink, main, right);
        return row;
    }

    function studioRow(studio) {
        const id = String(studio && (studio.id || studio.gallery_id) || "");
        if (!/^\d{1,20}$/.test(id)) return null;
        const titleText = String(studio.title || studio.name || ("Studio " + id));
        const row = node("article", "project-row");
        const imageLink = node("a", "project-thumb-link");
        imageLink.href = "./studio.html?id=" + encodeURIComponent(id);
        imageLink.setAttribute("aria-label", "Open " + titleText);

        const image = node("img", "project-thumb");
        image.src = studio.image || studio.thumbnail_url || ("https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(id) + ".png");
        image.alt = "";
        image.loading = "lazy";
        image.onerror = function () {
            image.onerror = null;
            image.removeAttribute("src");
            imageLink.classList.add("is-empty");
        };
        imageLink.append(image, node("span", "project-thumb-empty", "No thumbnail"));

        const main = node("div", "project-row-main");
        const title = node("a", "project-row-title", titleText);
        title.href = "./studio.html?id=" + encodeURIComponent(id);
        const modified = node("span", "project-modified", "Scratch studio");
        const actions = node("div", "project-row-actions");
        const open = node("a", "scratch-old-button", "Open Studio");
        open.href = "./studio.html?id=" + encodeURIComponent(id);
        actions.appendChild(open);
        main.append(title, modified, actions);

        const right = node("div", "project-row-right");
        const stats = node("div", "project-stats");
        addStat(stats, "views", Number(studio.followers) || 0);
        right.append(stats);
        row.append(imageLink, main, right);
        return row;
    }

    function sortProjects(items) {
        const mode = sortSelect.value;
        const sorted = items.slice();
        sorted.sort(function (a, b) {
            if (mode === "title-asc" || mode === "title-desc") {
                const result = String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
                return mode === "title-asc" ? result : -result;
            }
            if (mode === "views-desc") return metric(b, "views") - metric(a, "views");
            if (mode === "loves-desc") return metric(b, "loves") - metric(a, "loves");
            const dateA = parseDate(a);
            const dateB = parseDate(b);
            const timeA = dateA ? dateA.getTime() : 0;
            const timeB = dateB ? dateB.getTime() : 0;
            return mode === "modified-asc" ? timeA - timeB : timeB - timeA;
        });
        return sorted;
    }

    function setCategory(name) {
        currentCategory = name;
        categoryButtons.forEach(function (button) {
            button.setAttribute("aria-pressed", String(button.dataset.category === name));
        });

        const titles = {
            all: "My Stuff",
            shared: "Shared Projects",
            unshared: "Unshared Projects",
            studios: "My Studios",
            trash: "Trash"
        };
        panelTitle.textContent = titles[name] || "My Stuff";
        list.replaceChildren();
        loadMoreWrap.hidden = true;
        setMessage("", false);

        if (!usernamePattern.test(currentUser)) return;

        if (name === "unshared") {
            setStatus("");
            setMessage("Scratch's public API does not expose unshared drafts. Sign-in on Scratch Explorer verifies your username but does not grant the private Scratch editor session needed to list or edit these projects.", true);
            list.appendChild(node("p", "category-empty", "Unshared projects are not available through the public Scratch API."));
            footer.textContent = "Private projects require a real authenticated Scratch editor session.";
            return;
        }

        if (name === "trash") {
            setStatus("");
            setMessage("The public Scratch API does not expose your deleted projects or Trash contents.", true);
            list.appendChild(node("p", "category-empty", "There are no Trash items available to display from the public API."));
            footer.textContent = "Trash management requires Scratch's official account session.";
            return;
        }

        if (name === "studios") {
            footer.textContent = "This list uses the public studios you curate on Scratch.";
            loadStudios();
            return;
        }

        footer.textContent = "This list contains projects returned by Scratch's public API. Private and unshared projects are not included.";
        const projects = name === "shared" ? sharedProjects() : allProjects;
        const sorted = sortProjects(projects);
        setStatus(sorted.length ? "" : loadedAllProjects ? "No public projects were returned for this account." : "Loading projects…");
        sorted.forEach(function (project) {
            const row = projectRow(project);
            if (row) list.appendChild(row);
        });
        if (!sorted.length && !loadedAllProjects) loadProjects(false);
        else if (hasMoreProjects && (name === "all" || name === "shared")) loadMoreWrap.hidden = false;
    }

    async function fetchProjects(append) {
        if (loadingProjects || !currentUser || !usernamePattern.test(currentUser)) return;
        loadingProjects = true;
        loadMoreButton.disabled = true;
        setStatus(append ? "Loading more projects…" : "Loading projects…");

        try {
            const url = "/api/users/" + encodeURIComponent(currentUser) +
                "/projects?limit=" + pageSize + "&offset=" + projectOffset;
            const response = await fetch(url, {
                headers: { "Accept": "application/json" }
            });
            if (!response.ok) {
                if (response.status === 404) throw new Error("USER_NOT_FOUND");
                if (response.status === 429) throw new Error("RATE_LIMIT");
                throw new Error("HTTP_" + response.status);
            }

            const items = await response.json();
            if (!Array.isArray(items)) throw new Error("INVALID_RESPONSE");

            const seen = new Set(allProjects.map(function (project) { return String(project.id); }));
            items.forEach(function (project) {
                const id = String(project && project.id || "");
                if (/^\d{1,20}$/.test(id) && !seen.has(id)) {
                    seen.add(id);
                    allProjects.push(project);
                }
            });
            projectOffset += items.length;
            hasMoreProjects = items.length === pageSize && projectOffset < 10000;
            loadedAllProjects = !hasMoreProjects;
            updateCounts();

            setStatus("");
            setCategory(currentCategory);
        } catch (error) {
            setStatus(error.message === "USER_NOT_FOUND"
                ? "Scratch user not found."
                : error.message === "RATE_LIMIT"
                    ? "Scratch is receiving too many requests right now. Please wait and try again."
                    : "Could not load projects right now. Please try again.", "error");
            loadMoreWrap.hidden = true;
        } finally {
            loadingProjects = false;
            loadMoreButton.disabled = false;
        }
    }

    async function loadProjects(append) {
        if (append && !hasMoreProjects) return;
        await fetchProjects(Boolean(append));
    }

    async function loadStudios() {
        if (loadingStudios) return;
        if (studios.length) {
            studios.slice().forEach(function (studio) {
                const row = studioRow(studio);
                if (row) list.appendChild(row);
            });
            setStatus(studios.length ? "" : "No studios are available.");
            countStudios.textContent = "( " + studios.length + " )";
            return;
        }

        loadingStudios = true;
        setStatus("Loading studios…");
        try {
            const response = await fetch("./api/users/" + encodeURIComponent(currentUser) +
                "/galleries?type=curate&limit=40&offset=0", {
                headers: { "Accept": "application/json" }
            });
            if (!response.ok) throw new Error("STUDIOS_UNAVAILABLE");
            const items = await response.json();
            if (!Array.isArray(items)) throw new Error("INVALID_STUDIOS");
            studios = items;
            studioLoadFailed = false;
            countStudios.textContent = "( " + studios.length + " )";
            list.replaceChildren();
            studios.forEach(function (studio) {
                const row = studioRow(studio);
                if (row) list.appendChild(row);
            });
            setStatus(studios.length ? "" : "No studios to show.");
            if (!studios.length) list.appendChild(node("p", "category-empty", "No public studios you curate were returned."));
        } catch (error) {
            studioLoadFailed = true;
            countStudios.textContent = "( — )";
            setStatus("Could not load studios. Please try again.", "error");
            list.appendChild(node("p", "category-empty", "Scratch did not return a public studio list for this username."));
        } finally {
            loadingStudios = false;
        }
    }

    async function loadUser() {
        currentUser = queryUser && usernamePattern.test(queryUser) ? queryUser : savedUsername();
        if (!usernamePattern.test(currentUser)) {
            panelTitle.textContent = "My Stuff";
            setStatus("");
            prompt.hidden = false;
            list.replaceChildren();
            setMessage("", false);
            categoryButtons.forEach(function (button) {
                button.setAttribute("aria-pressed", String(button.dataset.category === "all"));
            });
            return;
        }

        prompt.hidden = true;
        setStatus("Loading projects…");
        updateCounts();
        document.title = "My Stuff · " + currentUser + " | Scratch Explorer";
        footer.textContent = "Loading public Scratch projects…";

        try {
            const user = await window.ScratchAPI.getUser(currentUser);
            const images = user && user.profile && user.profile.images;
            if (images) {
                const source = images["90x90"] || images["60x60"] || images["55x55"] || images["32x32"];
                if (source && /^https:\/\/uploads\.scratch\.mit\.edu\//i.test(source)) {
                    const headingUser = node("span", "", currentUser);
                    document.querySelector(".my-stuff-panel").setAttribute("aria-label", "My Stuff for " + currentUser);
                }
            }
        } catch (error) {}

        if (!allProjects.length && !loadedAllProjects) await loadProjects(false);
        else setCategory(currentCategory);
    }

    categoryButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            const category = button.dataset.category;
            if (category) setCategory(category);
        });
    });

    sortSelect.addEventListener("change", function () {
        if (currentCategory === "all" || currentCategory === "shared") {
            setCategory(currentCategory);
        }
    });

    loadMoreButton.addEventListener("click", function () {
        if (currentCategory === "all" || currentCategory === "shared") {
            loadProjects(true);
        }
    });

    openSignin.addEventListener("click", function () {
        const toggle = document.getElementById("sign-in-toggle");
        if (toggle) toggle.click();
    });

    window.addEventListener("message", function (event) {
        if (event.origin !== window.location.origin || !event.data || event.data.type !== "scratch-explorer-auth") return;
        const user = event.data.username;
        if (!usernamePattern.test(String(user || ""))) return;
        currentUser = String(user);
        allProjects = [];
        studios = [];
        projectOffset = 0;
        loadedAllProjects = false;
        setCategory(currentCategory);
        loadUser();
    });

    loadUser();
})();
