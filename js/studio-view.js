(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const studioId = String(params.get("id") || "").trim();
    const title = document.getElementById("studio-title");
    const description = document.getElementById("studio-description");
    const meta = document.getElementById("studio-meta");
    const status = document.getElementById("studio-status");
    const grid = document.getElementById("studio-project-grid");
    const loadMore = document.getElementById("studio-load-more");
    const PAGE_SIZE = 24;
    let offset = 0;
    let loading = false;
    let hasMore = false;

    function node(tag, className, text) {
        const item = document.createElement(tag);
        if (className) item.className = className;
        if (text !== undefined && text !== null) item.textContent = String(text);
        return item;
    }

    function setStatus(message, isError) {
        status.textContent = message || "";
        status.hidden = !message;
        status.classList.toggle("error", Boolean(isError));
    }

    function getStudioTitle(studio) {
        return String(studio.title || studio.name || ("Scratch Studio " + studioId));
    }

    function createProjectCard(project) {
        const id = String(project.id || "");
        if (!/^\d{1,20}$/.test(id)) return null;
        const card = node("a", "studio-project-card");
        card.href = "./project.html?id=" + encodeURIComponent(id);

        const media = node("span", "studio-project-media");
        const image = node("img");
        image.loading = "lazy";
        image.width = 480;
        image.height = 360;
        image.alt = (project.title || "Scratch project") + " thumbnail";
        const images = project.images && typeof project.images === "object" ? project.images : {};
        image.src = images["282x218"] || images["project"] ||
            "https://uploads.scratch.mit.edu/projects/thumbnails/" + encodeURIComponent(id) + ".png";
        image.onerror = function () {
            image.onerror = null;
            image.removeAttribute("src");
            media.classList.add("thumbnail-unavailable");
        };
        media.appendChild(image);
        card.appendChild(media);
        card.appendChild(node("span", "studio-project-title", project.title || "Untitled project"));
        const creator = project.author && (project.author.username || project.author.name) || project.username || "";
        if (creator) {
            const author = node("span", "studio-project-author", "by " + creator);
            card.appendChild(author);
        }
        return card;
    }

    async function fetchJson(url) {
        const response = await fetch(url, { headers: { "Accept": "application/json" } });
        const rawText = await response.text();
        let data;
        try {
            data = JSON.parse(rawText);
        } catch (error) {
            throw new Error("The Scratch API returned an invalid response.");
        }
        if (!response.ok) {
            const reason = data && (data.message || data.error);
            throw new Error(reason ? String(reason) : "Request failed with HTTP " + response.status + ".");
        }
        return data;
    }

    async function loadProjects(append) {
        if (loading || !/^\d{1,20}$/.test(studioId)) return;
        loading = true;
        loadMore.disabled = true;
        setStatus(append ? "Loading more projects…" : "Loading studio projects…");

        try {
            const projects = await fetchJson("/api/studios/" + encodeURIComponent(studioId) +
                "/projects?limit=" + PAGE_SIZE + "&offset=" + offset);
            if (!Array.isArray(projects)) throw new Error("Unexpected studio projects response.");
            if (!append) grid.replaceChildren();

            const cards = projects.map(createProjectCard).filter(Boolean);
            cards.forEach(function (card) { grid.appendChild(card); });
            offset += projects.length;
            hasMore = projects.length === PAGE_SIZE;
            loadMore.hidden = !hasMore;

            if (!offset) {
                setStatus("This studio has no public projects.");
            } else {
                setStatus("Showing " + offset.toLocaleString() + " public projects.");
            }
        } catch (error) {
            setStatus(error.message || "Could not load this studio's projects.", true);
            if (!append && !grid.children.length) {
                grid.replaceChildren();
            }
        } finally {
            loading = false;
            loadMore.disabled = false;
        }
    }

    async function initialize() {
        if (!/^\d{1,20}$/.test(studioId)) {
            title.textContent = "Studio unavailable";
            setStatus("A valid studio ID is required.", true);
            loadMore.hidden = true;
            return;
        }

        try {
            const studio = await fetchJson("/api/studios/" + encodeURIComponent(studioId));
            title.textContent = getStudioTitle(studio);
            document.title = title.textContent + " | Scratch Explorer";
            description.textContent = String(studio.description || "Public projects in this Scratch studio.");
            const owner = studio.owner && (studio.owner.username || studio.owner.name);
            meta.textContent = [owner ? "Curated by " + owner : "", "Studio ID " + studioId].filter(Boolean).join(" · ");
            await loadProjects(false);
        } catch (error) {
            title.textContent = "Studio unavailable";
            description.textContent = "";
            meta.textContent = "Studio ID " + studioId;
            setStatus(error.message || "Could not load this studio.", true);
            loadMore.hidden = true;
        }
    }

    loadMore.addEventListener("click", function () { loadProjects(true); });
    initialize();
})();
