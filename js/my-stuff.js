(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const queryUser = String(params.get("user") || params.get("username") || "").trim();
    const status = document.getElementById("project-status");
    const prompt = document.getElementById("signin-prompt");
    const openSignin = document.getElementById("open-signin");
    const avatar = document.getElementById("my-avatar");
    const usernameLabel = document.getElementById("my-username");
    const accountNote = document.getElementById("my-account-note");
    const notice = document.getElementById("project-notice");
    const grid = document.getElementById("project-grid");
    const projectsHeading = document.getElementById("projects-heading");
    const countLabel = document.getElementById("projects-count");
    const loadMoreButton = document.getElementById("load-more");
    const usernamePattern = /^[a-zA-Z0-9_-]{1,30}$/;

    let currentUser = "";
    let currentOffset = 0;
    let loadedProjects = 0;
    let loading = false;
    let hasMore = false;

    function getSavedUser() {
        try {
            return String(localStorage.getItem("scratchExplorerUsername") || "").trim();
        } catch (error) {
            return "";
        }
    }

    function makeNode(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function showError(message) {
        status.hidden = false;
        status.className = "project-status error";
        status.textContent = message;
        loadMoreButton.hidden = true;
    }

    function setLoading(message) {
        status.hidden = false;
        status.className = "project-status";
        status.textContent = message;
        loadMoreButton.disabled = true;
    }

    function buildProjectCard(project) {
        const id = String(project && project.id || "");
        if (!/^\d{1,20}$/.test(id)) return null;

        const card = makeNode("article", "project-card");
        const projectLink = makeNode("a", "project-thumb-wrap");
        projectLink.href = "./project.html?id=" + encodeURIComponent(id);
        projectLink.setAttribute("aria-label", "Open " + String(project.title || "Scratch project"));

        const image = makeNode("img", "project-thumb");
        image.src = window.ScratchAPI.thumbnailUrl(id);
        image.alt = "";
        image.loading = "lazy";
        image.width = 480;
        image.height = 360;
        image.onerror = function () {
            image.removeAttribute("src");
            projectLink.classList.add("is-empty");
        };

        const fallback = makeNode("span", "project-thumb-fallback", "No thumbnail");
        projectLink.append(image, fallback);

        const title = makeNode("a", "project-title", String(project.title || "Untitled project"));
        title.href = "./project.html?id=" + encodeURIComponent(id);

        const authorName = String(project.author && project.author.username || currentUser);
        const author = makeNode("span", "project-author", "by " + authorName);

        const actions = makeNode("div", "project-actions");
        const view = makeNode("a", "project-action", "View");
        view.href = "./project.html?id=" + encodeURIComponent(id);
        const editor = makeNode("a", "project-action primary", "See inside");
        editor.href = "./editor.html?id=" + encodeURIComponent(id);
        actions.append(view, editor);

        card.append(projectLink, title, author, actions);
        return card;
    }

    function renderProjects(items, append) {
        if (!append) grid.replaceChildren();

        const fragment = document.createDocumentFragment();
        let count = 0;
        items.forEach(function (project) {
            const card = buildProjectCard(project);
            if (card) {
                fragment.appendChild(card);
                count++;
            }
        });
        grid.appendChild(fragment);

        if (!append) loadedProjects = 0;
        loadedProjects += count;
        currentOffset += items.length;

        status.hidden = true;
        projectsHeading.textContent = "Projects";
        countLabel.textContent = loadedProjects ? loadedProjects.toLocaleString() + " loaded" : "0 projects";
        notice.hidden = false;
        hasMore = items.length === 40;
        loadMoreButton.hidden = !hasMore;
        loadMoreButton.disabled = false;

        if (!loadedProjects && !append) {
            status.hidden = false;
            status.className = "project-status";
            status.textContent = "No public projects were returned for this account.";
        }
    }

    async function loadProjects(append) {
        if (loading || !currentUser || !usernamePattern.test(currentUser)) return;
        loading = true;
        loadMoreButton.disabled = true;
        setLoading(append ? "Loading more projects…" : "Loading your projects…");

        try {
            const url = "/api/users/" + encodeURIComponent(currentUser) +
                "/projects?limit=40&offset=" + currentOffset;
            const response = await fetch(url, {
                method: "GET",
                headers: { "Accept": "application/json" }
            });

            if (!response.ok) {
                if (response.status === 404) throw new Error("USER_NOT_FOUND");
                if (response.status === 429) throw new Error("RATE_LIMIT");
                throw new Error("HTTP_" + response.status);
            }

            const items = await response.json();
            if (!Array.isArray(items)) throw new Error("INVALID_RESPONSE");
            renderProjects(items, append);
        } catch (error) {
            showError(error.message === "USER_NOT_FOUND"
                ? "This Scratch username could not be found."
                : error.message === "RATE_LIMIT"
                    ? "Scratch is receiving too many requests right now. Please wait and try again."
                    : "Could not load projects right now. Please try again.");
        } finally {
            loading = false;
            loadMoreButton.disabled = false;
        }
    }

    async function loadUser() {
        currentUser = queryUser && usernamePattern.test(queryUser) ? queryUser : getSavedUser();
        if (!usernamePattern.test(currentUser)) {
            usernameLabel.textContent = "Not signed in";
            accountNote.textContent = "Verify your Scratch identity to see projects connected to your username.";
            avatar.hidden = true;
            status.hidden = true;
            prompt.hidden = false;
            notice.hidden = true;
            grid.replaceChildren();
            projectsHeading.textContent = "Projects";
            countLabel.textContent = "";
            loadMoreButton.hidden = true;
            return;
        }

        prompt.hidden = true;
        status.hidden = false;
        status.className = "project-status";
        status.textContent = "Loading your projects…";
        usernameLabel.textContent = currentUser;
        accountNote.textContent = "Public projects available from Scratch.";
        document.title = "My Stuff · " + currentUser + " | Scratch Explorer";
        avatar.hidden = false;
        avatar.alt = currentUser + " avatar";

        try {
            const user = await window.ScratchAPI.getUser(currentUser);
            const images = user && user.profile && user.profile.images;
            const imageUrl = images && (images["90x90"] || images["60x60"] || images["55x55"] || images["32x32"]);
            avatar.src = typeof imageUrl === "string" && imageUrl ? imageUrl : window.ScratchAPI.avatarUrl(currentUser, 90);
        } catch (error) {
            avatar.src = window.ScratchAPI.avatarUrl(currentUser, 90);
        }
        avatar.onerror = function () {
            avatar.onerror = null;
            avatar.src = "https://uploads.scratch.mit.edu/get_image/user/default_90x90.png";
        };

        currentOffset = 0;
        loadedProjects = 0;
        hasMore = false;
        await loadProjects(false);
    }

    if (openSignin) {
        openSignin.addEventListener("click", function () {
            const toggle = document.getElementById("sign-in-toggle");
            if (toggle) toggle.click();
        });
    }

    if (loadMoreButton) {
        loadMoreButton.addEventListener("click", function () {
            if (hasMore) loadProjects(true);
        });
    }

    window.addEventListener("message", function (event) {
        if (event.origin !== window.location.origin || !event.data || event.data.type !== "scratch-explorer-auth") return;
        const user = event.data.username;
        if (!usernamePattern.test(String(user || ""))) return;
        currentUser = String(user);
        loadUser();
    });

    loadUser();
})();
