(function () {
    "use strict";

    const root = document.getElementById("profile-studios");
    if (!root) return;

    const PAGE_SIZE = 40;
    const MAX_STUDIOS = 200;
    let currentUsername = "";
    let requestVersion = 0;

    const sections = {
        following: {
            section: document.getElementById("studios-following-section"),
            status: document.getElementById("studios-following-status"),
            track: document.getElementById("studios-following-track"),
            previous: document.getElementById("studios-following-prev"),
            next: document.getElementById("studios-following-next"),
            viewAll: document.getElementById("studios-following-view-all"),
            heading: "Studios I'm Following",
            type: "following"
        },
        curate: {
            section: document.getElementById("studios-curate-section"),
            status: document.getElementById("studios-curate-status"),
            track: document.getElementById("studios-curate-track"),
            previous: document.getElementById("studios-curate-prev"),
            next: document.getElementById("studios-curate-next"),
            viewAll: document.getElementById("studios-curate-view-all"),
            heading: "Studios I Curate",
            type: "curate"
        }
    };

    const states = {
        following: makeState(),
        curate: makeState()
    };

    function makeState() {
        return { offset: 0, loading: false, hasMore: true, count: 0, expanded: false };
    }

    function node(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = String(text);
        return element;
    }

    function safeUsername(value) {
        const username = String(value || "").trim();
        return /^[a-zA-Z0-9_-]{1,30}$/.test(username) ? username : "";
    }

    function setStatus(kind, message, isError) {
        const status = sections[kind].status;
        status.textContent = message || "";
        status.classList.toggle("is-error", Boolean(isError));
        status.hidden = !message;
    }

    function updateArrows(kind) {
        const view = sections[kind];
        const state = states[kind];
        const track = view.track;
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        const canScroll = maxScroll > 2 && !state.expanded;
        view.previous.hidden = !canScroll;
        view.next.hidden = !canScroll;
        view.previous.disabled = track.scrollLeft <= 2;
        view.next.disabled = track.scrollLeft >= maxScroll - 2;
        view.viewAll.textContent = state.expanded ? "Show less" : "View all";
    }

    function studioUrl(id) {
        return /^\d{1,20}$/.test(String(id || "")) ? "./studio.html?id=" + encodeURIComponent(id) : "./";
    }

    function thumbnailUrl(studio) {
        if (typeof studio.image === "string" && studio.image) return studio.image;
        if (typeof studio.thumbnail_url === "string" && studio.thumbnail_url) return studio.thumbnail_url;
        if (typeof studio.thumbnail === "string" && studio.thumbnail) return studio.thumbnail;
        return "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(studio.id) + ".png";
    }

    function createStudioCard(studio) {
        const id = String(studio && studio.id || "");
        if (!/^\d{1,20}$/.test(id)) return null;

        const titleText = String(studio.title || studio.name || "Untitled studio");
        const card = node("a", "featured-card");
        card.href = studioUrl(id);
        card.setAttribute("aria-label", "Open studio " + titleText);

        const media = node("span", "featured-media");
        const image = node("img", "featured-thumbnail");
        image.src = thumbnailUrl(studio);
        image.alt = titleText + " thumbnail";
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = function () {
            image.onerror = null;
            image.src = "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(id) + ".png";
        };
        media.appendChild(image);

        const members = node("span", "featured-studio-members");
        members.setAttribute("aria-hidden", "true");
        members.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7-1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19v-1.5c0-2.6 2.4-4.5 5.5-4.5s5.5 1.9 5.5 4.5V19h-11Zm12.3-5.7c2.8.2 4.7 1.8 4.7 4V19h-4v-1.5c0-1.7-.7-3.1-2-4 .4-.1.8-.2 1.3-.2Z"/></svg>';
        media.appendChild(members);

        const title = node("span", "featured-title", titleText);
        card.append(media, title);
        return card;
    }

    function extractStudios(result) {
        if (Array.isArray(result)) return result;
        if (result && Array.isArray(result.galleries)) return result.galleries;
        if (result && Array.isArray(result.studios)) return result.studios;
        if (result && Array.isArray(result.items)) return result.items;
        return [];
    }

    async function loadPage(kind, reset, version) {
        const view = sections[kind];
        const state = states[kind];
        if (state.loading || (!reset && !state.hasMore)) return;

        if (reset) {
            state.offset = 0;
            state.count = 0;
            state.hasMore = true;
            state.expanded = false;
            view.track.replaceChildren();
            view.track.classList.remove("is-expanded");
            setStatus(kind, "Loading studios…");
            updateArrows(kind);
        }

        state.loading = true;
        view.viewAll.disabled = true;
        try {
            const url = "/api/users/" + encodeURIComponent(currentUsername) +
                "/galleries?type=" + encodeURIComponent(kind) +
                "&limit=" + PAGE_SIZE + "&offset=" + state.offset;
            const response = await fetch(url, { headers: { "Accept": "application/json" } });
            const text = await response.text();
            let result;
            try {
                result = text ? JSON.parse(text) : null;
            } catch (error) {
                throw new Error("The studios API returned an invalid response.");
            }
            if (!response.ok) {
                const message = result && (result.message || result.error);
                throw new Error(message ? String(message) : "Could not load studios (HTTP " + response.status + ").");
            }
            if (version !== requestVersion) return;

            const studios = extractStudios(result);
            studios.forEach(function (studio) {
                const card = createStudioCard(studio);
                if (card) view.track.appendChild(card);
            });

            state.offset += studios.length;
            state.count += view.track.children.length - state.count;
            state.hasMore = studios.length === PAGE_SIZE && state.offset < MAX_STUDIOS;
            if (!view.track.children.length) {
                setStatus(kind, "No public studios to show.");
            } else {
                setStatus(kind, "");
            }
        } catch (error) {
            if (version !== requestVersion) return;
            state.hasMore = false;
            setStatus(kind, error.message || "Could not load studios.", true);
        } finally {
            if (version === requestVersion) {
                state.loading = false;
                view.viewAll.disabled = false;
                updateArrows(kind);
            }
        }
    }

    async function toggleAll(kind) {
        const state = states[kind];
        const view = sections[kind];
        if (state.loading) return;

        if (state.expanded) {
            state.expanded = false;
            view.track.classList.remove("is-expanded");
            view.track.scrollLeft = 0;
            updateArrows(kind);
            return;
        }

        const version = requestVersion;
        view.viewAll.disabled = true;
        while (version === requestVersion && state.hasMore && !state.loading && state.offset < MAX_STUDIOS) {
            await loadPage(kind, false, version);
        }
        if (version !== requestVersion) return;
        state.expanded = true;
        view.track.classList.add("is-expanded");
        view.track.scrollLeft = 0;
        view.viewAll.disabled = false;
        updateArrows(kind);
    }

    Object.keys(sections).forEach(function (kind) {
        const view = sections[kind];
        view.previous.addEventListener("click", function () {
            const first = view.track.querySelector(".featured-card");
            if (!first) return;
            const style = getComputedStyle(view.track);
            const gap = parseFloat(style.columnGap || style.gap) || 0;
            const distance = (first.getBoundingClientRect().width + gap) * 2;
            if (window.ScratchCarouselMotion) window.ScratchCarouselMotion.scrollBy(view.track, -distance);
            else view.track.scrollBy({ left: -distance, behavior: "smooth" });
        });
        view.next.addEventListener("click", function () {
            const first = view.track.querySelector(".featured-card");
            if (!first) return;
            const style = getComputedStyle(view.track);
            const gap = parseFloat(style.columnGap || style.gap) || 0;
            const distance = (first.getBoundingClientRect().width + gap) * 2;
            if (window.ScratchCarouselMotion) window.ScratchCarouselMotion.scrollBy(view.track, distance);
            else view.track.scrollBy({ left: distance, behavior: "smooth" });
        });
        view.track.addEventListener("scroll", function () { updateArrows(kind); }, { passive: true });
        view.viewAll.addEventListener("click", function () { toggleAll(kind); });
    });

    function reset() {
        requestVersion += 1;
        currentUsername = "";
        root.hidden = true;
        Object.keys(sections).forEach(function (kind) {
            const view = sections[kind];
            states[kind] = makeState();
            view.track.replaceChildren();
            view.track.classList.remove("is-expanded");
            view.previous.hidden = true;
            view.next.hidden = true;
            view.viewAll.textContent = "View all";
            view.viewAll.disabled = false;
            setStatus(kind, "");
        });
    }

    function load(username) {
        const clean = safeUsername(username);
        reset();
        if (!clean) return;
        currentUsername = clean;
        const version = requestVersion;
        root.hidden = false;
        loadPage("following", true, version);
        loadPage("curate", true, version);
    }

    window.ScratchProfileStudios = { load: load, reset: reset };
})();
