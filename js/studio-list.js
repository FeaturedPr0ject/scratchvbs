(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const rawUsername = String(params.get("username") || "").trim();
    const username = /^[a-zA-Z0-9_-]{1,30}$/.test(rawUsername) ? rawUsername : "";
    const type = params.get("type") === "following" ? "following" : "curate";
    const pageSize = 40;

    const avatar = document.getElementById("studio-list-avatar");
    const usernameLink = document.getElementById("studio-list-user");
    const heading = document.getElementById("studio-list-heading");
    const count = document.getElementById("studio-list-count");
    const back = document.getElementById("studio-list-back");
    const status = document.getElementById("studio-list-status");
    const grid = document.getElementById("studio-list-grid");
    const more = document.getElementById("studio-list-more");

    let offset = 0;
    let loading = false;
    let hasMore = true;
    const seen = new Set();

    function node(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = String(text);
        return element;
    }

    function setStatus(message, error) {
        status.textContent = message || "";
        status.classList.toggle("is-error", Boolean(error));
        status.hidden = !message;
    }

    function extractItems(data) {
        if (Array.isArray(data)) return data;
        if (data && Array.isArray(data.galleries)) return data.galleries;
        if (data && Array.isArray(data.studios)) return data.studios;
        if (data && Array.isArray(data.items)) return data.items;
        return [];
    }

    function studioIdOf(item) {
        return String(item && (item.id || item.gallery_id || (item.gallery && item.gallery.id)) || "");
    }

    function studioTitleOf(item, id) {
        return String(item && (item.title || item.name || (item.gallery && (item.gallery.title || item.gallery.name))) || ("Studio " + id));
    }

    function studioImageOf(item, id) {
        const direct = item && (item.image || item.thumbnail_url || item.thumbnail || (item.gallery && (item.gallery.image || item.gallery.thumbnail_url)));
        if (typeof direct === "string" && direct) return direct;
        return "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(id) + ".png";
    }

    function createCard(item) {
        const id = studioIdOf(item);
        if (!/^\d{1,20}$/.test(id) || seen.has(id)) return null;
        seen.add(id);

        const title = studioTitleOf(item, id);
        const card = node("a", "studio-list-card");
        card.href = "./studio.html?id=" + encodeURIComponent(id);
        card.setAttribute("aria-label", "Open studio " + title);

        const media = node("span", "studio-list-media");
        const image = node("img", "studio-list-thumbnail");
        const fallback = "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(id) + ".png";
        image.src = studioImageOf(item, id);
        image.alt = title + " thumbnail";
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = function () {
            if (image.dataset.fallbackApplied !== "true" && image.src !== fallback) {
                image.dataset.fallbackApplied = "true";
                image.src = fallback;
                return;
            }
            image.removeAttribute("src");
        };
        media.appendChild(image);

        const memberBadge = node("span", "studio-list-members");
        memberBadge.setAttribute("aria-hidden", "true");
        memberBadge.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7-1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19v-1.5c0-2.6 2.4-4.5 5.5-4.5s5.5 1.9 5.5 4.5V19h-11Zm12.3-5.7c2.8.2 4.7 1.8 4.7 4V19h-4v-1.5c0-1.7-.7-3.1-2-4 .4-.1.8-.2 1.3-.2Z"/></svg>';
        media.appendChild(memberBadge);
        card.append(media, node("span", "studio-list-title", title));
        return card;
    }

    async function loadPage(reset) {
        if (loading || (!reset && !hasMore) || !username) return;
        loading = true;
        more.disabled = true;
        if (reset) {
            offset = 0;
            hasMore = true;
            seen.clear();
            grid.replaceChildren();
            setStatus("Loading studios…");
        } else {
            setStatus("Loading more studios…");
        }

        try {
            const url = "./api/users/" + encodeURIComponent(username) +
                "/galleries?type=" + encodeURIComponent(type) +
                "&limit=" + pageSize + "&offset=" + offset;
            const response = await fetch(url, { headers: { "Accept": "application/json" } });
            const raw = await response.text();
            let data;
            try {
                data = raw ? JSON.parse(raw) : null;
            } catch (error) {
                throw new Error("The studios API returned an invalid response.");
            }
            if (!response.ok) {
                const message = data && (data.message || data.error);
                throw new Error(message ? String(message) : "Could not load studios (HTTP " + response.status + ").");
            }

            const items = extractItems(data);
            items.forEach(function (item) {
                const card = createCard(item);
                if (card) grid.appendChild(card);
            });
            offset += items.length;
            hasMore = items.length === pageSize && offset < 10000;
            more.hidden = !hasMore;
            count.textContent = "(" + seen.size + (hasMore ? "+" : "") + ")";
            if (!seen.size) {
                grid.replaceChildren(node("div", "studio-list-empty", "No public studios to show."));
                setStatus("No public studios to show.");
            } else {
                setStatus("");
            }
        } catch (error) {
            setStatus(error.message || "Could not load studios.", true);
            more.hidden = true;
        } finally {
            loading = false;
            more.disabled = false;
        }
    }

    if (!username) {
        document.title = "Studios | Scratch Explorer";
        usernameLink.textContent = "Scratcher";
        heading.textContent = "Studios";
        setStatus("A valid Scratch username is required.", true);
        more.hidden = true;
    } else {
        const label = type === "following" ? "Studios I'm Following" : "Studios I Curate";
        document.title = label + " | " + username + " | Scratch Explorer";
        usernameLink.textContent = username;
        usernameLink.href = "./users.html?username=" + encodeURIComponent(username);
        heading.textContent = label;
        back.href = "./users.html?username=" + encodeURIComponent(username);
        avatar.src = "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png";
        avatar.alt = username + " avatar";
        avatar.onerror = function () {
            avatar.onerror = null;
            avatar.hidden = true;
        };

        fetch("./api/scratch?type=user&username=" + encodeURIComponent(username), {
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) throw new Error("USER_PROFILE_UNAVAILABLE");
            return response.json();
        }).then(function (user) {
            const profileImages = user && user.profile && user.profile.images ? user.profile.images : {};
            const profileAvatar = profileImages["90x90"] || profileImages["60x60"] ||
                profileImages["55x55"] || profileImages["32x32"];
            const avatarUrl = typeof profileAvatar === "string" ? profileAvatar :
                user && /^\d+$/.test(String(user.id || ""))
                    ? "https://cdn2.scratch.mit.edu/get_image/user/" + encodeURIComponent(user.id) + "_90x90.png"
                    : "";
            if (avatarUrl) {
                avatar.hidden = false;
                avatar.src = avatarUrl;
            }
        }).catch(function () {});

        more.addEventListener("click", function () { loadPage(false); });
        loadPage(true);
    }
})();
