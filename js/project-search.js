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
    const searchHeading = document.getElementById("search-heading");
    const searchDescription = document.getElementById("search-description");
    const queryLabel = document.getElementById("query-label");
    const typeTabs = Array.from(document.querySelectorAll("[data-search-type]"));

    const PAGE_SIZE = 20;
    let currentQuery = "";
    let nextOffset = 0;
    let totalCount = null;
    let loading = false;
    let resultCount = 0;
    let hasMore = false;

    const params = new URLSearchParams(window.location.search);
    const initialQuery = (params.get("q") || "").trim();
    const initialType = params.get("type") === "studios" ? "studios" : "projects";
    let currentType = initialType;
    let resultsType = initialType;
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
        if (currentType === "studios") {
            if (Array.isArray(payload.studios)) return payload.studios;
            if (payload.data && Array.isArray(payload.data.studios)) return payload.data.studios;
        } else {
            if (Array.isArray(payload.projects)) return payload.projects;
            if (payload.data && Array.isArray(payload.data.projects)) return payload.data.projects;
        }
        if (Array.isArray(payload.results)) return payload.results;
        if (Array.isArray(payload.items)) return payload.items;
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
        if (currentType === "studios") return makeStudioResultCard(project);
        const id = String(project.id || project.project_id || "");
        const projectTitle = String(project.title || project.name || "Untitled project");
        const authorName = getAuthor(project);
        const hasValidId = /^\d{1,20}$/.test(id);
        const card = makeNode(hasValidId ? "a" : "div", "result-card");
        if (hasValidId) {
            card.href = "./project.html?id=" + encodeURIComponent(id);
        } else {
            card.classList.add("result-card-unavailable");
            card.setAttribute("aria-label", projectTitle + " (project page unavailable)");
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

    function makeStudioResultCard(studio) {
        const id = String(studio.id || studio.studio_id || "");
        const studioTitle = String(studio.title || studio.name || "Untitled studio");
        const hasValidId = /^\d{1,20}$/.test(id);
        const card = makeNode(hasValidId ? "a" : "div", "result-card");
        if (hasValidId) {
            card.href = "./studio.html?id=" + encodeURIComponent(id);
        } else {
            card.classList.add("result-card-unavailable");
            card.setAttribute("aria-label", studioTitle + " (studio page unavailable)");
        }

        const imageFrame = makeNode("span", "result-image-frame");
        const image = makeNode("img", "result-image");
        image.alt = studioTitle + " thumbnail";
        image.loading = "lazy";
        const images = studio.images && typeof studio.images === "object" ? studio.images : {};
        const candidate = studio.image || studio.thumbnail_url || studio.thumbnail || images["gallery"] || images["gallery_thumbnail"];
        image.src = typeof candidate === "string" && candidate
            ? candidate
            : "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(id) + ".png";
        image.onerror = function () {
            image.onerror = null;
            if (id) image.src = "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(id) + ".png";
            else imageFrame.hidden = true;
            image.addEventListener("error", function () {
                imageFrame.hidden = true;
            }, { once: true });
        };
        imageFrame.appendChild(image);
        card.appendChild(imageFrame);
        card.appendChild(makeNode("span", "result-title", studioTitle));

        const owner = studio.host || studio.owner || studio.creator || {};
        const ownerName = typeof owner === "string" ? owner : owner.username || owner.name || studio.username || "";
        if (ownerName) card.appendChild(makeNode("span", "result-author", "by " + ownerName));

        const description = String(studio.description || "").replace(/\s+/g, " ").trim();
        if (description) card.appendChild(makeNode("span", "result-description", description));

        const stats = studio.stats && typeof studio.stats === "object" ? studio.stats : {};
        if (stats.projects !== undefined) {
            card.appendChild(makeNode("span", "result-stats", Number(stats.projects || 0).toLocaleString() + " projects"));
        }
        return card;
    }

    function setSearchType(type, updateUrl) {
        currentType = type === "studios" ? "studios" : "projects";
        typeTabs.forEach(function (tab) {
            tab.setAttribute("aria-selected", String(tab.dataset.searchType === currentType));
        });

        const studios = currentType === "studios";
        searchHeading.textContent = studios ? "Search Scratch Studios" : "Search Scratch Projects";
        document.title = studios ? "Search Studios | Explore Scratch" : "Search Projects | Explore Scratch";
        searchDescription.textContent = studios
            ? "Find public Scratch studios by title or keyword."
            : "Search by title or keyword across public Scratch projects.";
        queryLabel.textContent = studios ? "Studio keywords" : "Project keywords";
        queryInput.placeholder = studios ? "Search studios" : "Search projects";
        searchButton.textContent = studios ? "Search studios" : "Search projects";
        title.textContent = studios ? "Studios" : "Projects";
        empty.textContent = studios ? "No studios found. Try different keywords." : "No projects found. Try different keywords.";

        if (updateUrl) {
            const url = new URL(window.location.href);
            if (studios) url.searchParams.set("type", "studios");
            else url.searchParams.delete("type");
            if (queryInput.value.trim()) url.searchParams.set("q", queryInput.value.trim());
            else url.searchParams.delete("q");
            history.replaceState(null, "", url.pathname + url.search + url.hash);
        }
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

        if (!append || normalized !== currentQuery || resultsType !== currentType) {
            currentQuery = normalized;
            resultsType = currentType;
            nextOffset = 0;
            totalCount = null;
            resultCount = 0;
            hasMore = false;
            grid.replaceChildren();
            empty.hidden = true;
            title.textContent = "Results for “" + normalized + "”";
        }

        loading = true;
        searchButton.disabled = true;
        loadMoreButton.disabled = true;
        const kind = currentType === "studios" ? "studios" : "projects";
        setStatus(append ? "Loading more " + kind + "…" : "Searching Scratch " + kind + "…");
        const url = new URL("./search.html", window.location.href);
        if (currentType === "studios") url.searchParams.set("type", "studios");
        url.searchParams.set("q", normalized);
        history.replaceState(null, "", url.pathname + url.search + url.hash);

        const endpoint = "/api/search/" + currentType + "?q=" + encodeURIComponent(normalized) +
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

            const projects = getProjectList(payload);

            if (!response.ok) {
                const reason = payload && (payload.message || payload.error || payload.msg);
                throw new Error(reason ? String(reason) : "Search failed with HTTP " + response.status + ".");
            }

            if (!append) grid.replaceChildren();
            if (!projects.length && !append) {
                empty.hidden = false;
                setStatus("No " + kind + " were found for “" + normalized + "”. Try another keyword.");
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
                ? "Loaded " + projects.length + " " + (currentType === "studios" ? "studio" : "project") + (projects.length === 1 ? "" : "s") + " from Scratch."
                : "No more " + kind + " were returned by Scratch.");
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

    typeTabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
            if (loading || tab.dataset.searchType === currentType) return;
            setSearchType(tab.dataset.searchType, true);
            if (queryInput.value.trim()) search(queryInput.value, false);
            else {
                grid.replaceChildren();
                countLabel.textContent = "";
                empty.hidden = true;
                hasMore = false;
                nextOffset = 0;
                resultCount = 0;
                title.textContent = currentType === "studios" ? "Studios" : "Projects";
                setStatus(currentType === "studios"
                    ? "Enter a keyword to search Scratch studios."
                    : "Enter a keyword to search Scratch projects.");
                updateLoadMore();
            }
        });
        tab.addEventListener("keydown", function (event) {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const next = event.key === "ArrowRight"
                ? (typeTabs.indexOf(tab) + 1) % typeTabs.length
                : (typeTabs.indexOf(tab) - 1 + typeTabs.length) % typeTabs.length;
            typeTabs[next].focus();
            typeTabs[next].click();
        });
    });

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        search(queryInput.value, false);
    });

    loadMoreButton.addEventListener("click", function () {
        search(currentQuery, true);
    });

    setSearchType(initialType, false);
    if (initialQuery) search(initialQuery, false);
    else setStatus(initialType === "studios"
        ? "Enter a keyword to search Scratch studios."
        : "Enter a keyword to search Scratch projects.");
})();
