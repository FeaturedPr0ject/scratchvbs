(function () {
    "use strict";

    const form = document.getElementById("project-search-form");
    const queryInput = document.getElementById("project-query");
    const searchButton = document.getElementById("search-button");
    const status = document.getElementById("search-status");
    const title = document.getElementById("results-title");
    const countLabel = document.getElementById("results-count");
    const grid = document.getElementById("results-grid");
    const empty = document.getElementById("empty-results");
    const loadMoreButton = document.getElementById("load-more");
    const jsonOutput = document.getElementById("json-output");
    const copyJsonButton = document.getElementById("copy-json");

    const PAGE_SIZE = 20;
    let currentQuery = "";
    let nextOffset = 0;
    let totalCount = null;
    let loading = false;
    let resultCount = 0;
    let hasMore = false;
    let lastPayload = null;

    const params = new URLSearchParams(window.location.search);
    const initialQuery = (params.get("q") || "").trim();
    if (initialQuery) queryInput.value = initialQuery;

    function setStatus(message, isError) {
        status.textContent = message;
        status.classList.toggle("error", Boolean(isError));
    }

    function makeNode(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
    }

    function getProjectList(payload) {
        if (Array.isArray(payload)) return payload;
        if (!payload || typeof payload !== "object") return [];
        if (Array.isArray(payload.projects)) return payload.projects;
        if (Array.isArray(payload.results)) return payload.results;
        if (Array.isArray(payload.items)) return payload.items;
        if (payload.data && Array.isArray(payload.data.projects)) return payload.data.projects;
        if (payload.data && Array.isArray(payload.data.results)) return payload.data.results;
        return [];
    }

    function getTotal(payload) {
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
        const candidates = [payload.total, payload.total_results, payload.totalResults, payload.count];
        if (payload.pagination && payload.pagination.total !== undefined) candidates.unshift(payload.pagination.total);
        for (const candidate of candidates) {
            const number = Number(candidate);
            if (Number.isFinite(number) && number >= 0) return number;
        }
        return null;
    }

    function getAuthor(project) {
        if (project.author && typeof project.author === "object") {
            return project.author.username || project.author.name || project.author.scratch_username || "Unknown Scratch user";
        }
        return project.username || project.creator || project.author || "Unknown Scratch user";
    }

    function getThumbnail(project) {
        const images = project.images && typeof project.images === "object" ? project.images : {};
        const thumbnail = project.thumbnail_url || project.thumbnailUrl || project.image || images["282x218"] || images["project"] || images["thumbnail"];
        if (typeof thumbnail === "string" && thumbnail) {
            return thumbnail.startsWith("//") ? "https:" + thumbnail : thumbnail;
        }
        return project.id ? "https://uploads.scratch.mit.edu/projects/thumbnails/" + encodeURIComponent(project.id) + ".png" : "";
    }

    function makeResultCard(project) {
        const id = String(project.id || project.project_id || "");
        const projectTitle = String(project.title || project.name || "Untitled project");
        const authorName = getAuthor(project);
        const href = /^\d{1,20}$/.test(id) ? "./project.html?id=" + encodeURIComponent(id) : "https://scratch.mit.edu/search/projects?q=" + encodeURIComponent(projectTitle);
        const card = makeNode("a", "result-card");
        card.href = href;
        if (!/^\d{1,20}$/.test(id)) {
            card.target = "_blank";
            card.rel = "noopener noreferrer";
        }

        const imageFrame = makeNode("span", "result-image-frame");
        const image = makeNode("img", "result-image");
        image.alt = projectTitle + " thumbnail";
        image.loading = "lazy";
        image.width = 480;
        image.height = 360;
        image.src = getThumbnail(project);
        image.onerror = function () {
            image.onerror = null;
            if (id) image.src = "https://uploads.scratch.mit.edu/projects/thumbnails/" + encodeURIComponent(id) + ".png";
            else imageFrame.hidden = true;
            image.addEventListener("error", function () {
                imageFrame.hidden = true;
            }, { once: true });
        };
        imageFrame.appendChild(image);
        card.appendChild(imageFrame);
        card.appendChild(makeNode("span", "result-title", projectTitle));
        card.appendChild(makeNode("span", "result-author", "by " + authorName));

        const stats = project.stats && typeof project.stats === "object" ? project.stats : {};
        const statBits = [];
        if (stats.views !== undefined) statBits.push("Views " + Number(stats.views || 0).toLocaleString());
        if (stats.loves !== undefined) statBits.push("Loves " + Number(stats.loves || 0).toLocaleString());
        if (stats.favorites !== undefined) statBits.push("Faves " + Number(stats.favorites || 0).toLocaleString());
        if (statBits.length) card.appendChild(makeNode("span", "result-stats", statBits.join(" · ")));

        return card;
    }

    function updateLoadMore() {
        const canLoadMore = resultCount > 0 && hasMore;
        loadMoreButton.hidden = !canLoadMore;
        loadMoreButton.disabled = loading;
    }

    function updateCounts() {
        countLabel.textContent = totalCount !== null
            ? Number(totalCount).toLocaleString() + " results available"
            : resultCount ? resultCount.toLocaleString() + " loaded" : "";
    }

    async function search(query, append) {
        if (loading) return;
        const normalized = String(query || "").trim();
        if (!normalized) {
            setStatus("Enter a keyword to search Scratch projects.", true);
            queryInput.focus();
            return;
        }
        if (normalized.length > 200) {
            setStatus("Search text must be 200 characters or fewer.", true);
            return;
        }

        if (!append || normalized !== currentQuery) {
            currentQuery = normalized;
            nextOffset = 0;
            totalCount = null;
            resultCount = 0;
            grid.replaceChildren();
            empty.hidden = true;
            title.textContent = "Results for “" + normalized + "”";
        }

        loading = true;
        searchButton.disabled = true;
        loadMoreButton.disabled = true;
        setStatus(append ? "Loading more projects…" : "Searching Scratch projects…");
        history.replaceState(null, "", "./search.html?q=" + encodeURIComponent(normalized));

        const endpoint = "/api/search/projects?q=" + encodeURIComponent(normalized) +
            "&limit=" + PAGE_SIZE + "&offset=" + nextOffset;

        try {
            const response = await fetch(endpoint, {
                method: "GET",
                headers: { "Accept": "application/json" }
            });
            const rawText = await response.text();
            let payload;
            try {
                payload = JSON.parse(rawText);
            } catch (error) {
                throw new Error("Scratch returned an invalid JSON response.");
            }

            lastPayload = payload;
            jsonOutput.textContent = JSON.stringify(payload, null, 2);
            const projects = getProjectList(payload);

            if (!response.ok) {
                const reason = payload && (payload.message || payload.error || payload.msg);
                throw new Error(reason ? String(reason) : "Search failed with HTTP " + response.status + ".");
            }

            if (!append) grid.replaceChildren();
            if (!projects.length && !append) {
                empty.hidden = false;
                setStatus("No projects were found for “" + normalized + "”. Try another keyword.");
                countLabel.textContent = "";
                nextOffset = 0;
                updateLoadMore();
                return;
            }

            projects.forEach(function (project) {
                grid.appendChild(makeResultCard(project));
            });
            resultCount += projects.length;
            nextOffset += projects.length;
            const foundTotal = getTotal(payload);
            if (foundTotal !== null) totalCount = foundTotal;
            hasMore = totalCount !== null ? nextOffset < totalCount : projects.length >= PAGE_SIZE;

            setStatus(projects.length
                ? "Loaded " + projects.length + " project" + (projects.length === 1 ? "" : "s") + " from Scratch."
                : "No more projects were returned by Scratch.");
            updateCounts();
            updateLoadMore();
        } catch (error) {
            setStatus(error.message || "Search failed. Please try again.", true);
            if (!append && resultCount === 0) empty.hidden = false;
        } finally {
            loading = false;
            searchButton.disabled = false;
            loadMoreButton.disabled = false;
            updateLoadMore();
        }
    }

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        search(queryInput.value, false);
    });

    loadMoreButton.addEventListener("click", function () {
        search(currentQuery, true);
    });

    copyJsonButton.addEventListener("click", async function () {
        if (lastPayload === null) {
            setStatus("Search for projects before copying JSON.");
            return;
        }
        try {
            await navigator.clipboard.writeText(JSON.stringify(lastPayload, null, 2));
            copyJsonButton.textContent = "Copied";
            setTimeout(function () {
                copyJsonButton.textContent = "Copy JSON";
            }, 1400);
        } catch (error) {
            setStatus("Clipboard access is unavailable. Select and copy the JSON text manually.", true);
        }
    });

    if (initialQuery) search(initialQuery, false);
})();
