(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const studioId = String(params.get("id") || "").trim();
    const PAGE_SIZE = 24;
    const ACTIVITY_PAGE_SIZE = 20;
    const iconBase = "./assets/scratch-studio/";

    const elements = {
        title: document.getElementById("studio-title"),
        image: document.getElementById("studio-image"),
        owner: document.getElementById("studio-owner"),
        ownerAvatar: document.getElementById("studio-owner-avatar"),
        ownerName: document.getElementById("studio-owner-name"),
        description: document.getElementById("studio-description"),
        updated: document.getElementById("studio-updated"),
        followers: document.getElementById("studio-followers"),
        actionStatus: document.getElementById("studio-action-status"),
        follow: document.getElementById("studio-follow"),
        report: document.getElementById("studio-report"),
        projectCount: document.getElementById("studio-project-count"),
        commentCount: document.getElementById("studio-comment-count"),
        tabs: Array.from(document.querySelectorAll(".studio-tab"))
    };

    const lists = {
        projects: document.getElementById("studio-project-grid"),
        comments: document.getElementById("studio-comments-list"),
        curators: document.getElementById("studio-curator-grid"),
        managers: document.getElementById("studio-manager-grid"),
        activity: document.getElementById("studio-activity-list")
    };

    const controls = {
        projects: {
            status: document.getElementById("studio-project-status"),
            more: document.getElementById("studio-project-more")
        },
        comments: {
            status: document.getElementById("studio-comment-status"),
            more: document.getElementById("studio-comment-more")
        },
        curators: {
            status: document.getElementById("studio-curator-status"),
            more: document.getElementById("studio-curator-more")
        },
        managers: {
            status: document.getElementById("studio-manager-status"),
            more: document.getElementById("studio-manager-more")
        },
        activity: {
            status: document.getElementById("studio-activity-status"),
            more: document.getElementById("studio-activity-more")
        }
    };

    const panels = {
        projects: document.getElementById("panel-projects"),
        comments: document.getElementById("panel-comments"),
        curators: document.getElementById("panel-curators"),
        managers: document.getElementById("panel-managers"),
        activity: document.getElementById("panel-activity")
    };

    const state = {
        studio: null,
        hostUsername: "",
        activeTab: "projects",
        projects: { offset: 0, loading: false, loaded: false, hasMore: true },
        comments: { offset: 0, loading: false, loaded: false, hasMore: true },
        curators: { offset: 0, loading: false, loaded: false, hasMore: true },
        managers: { offset: 0, loading: false, loaded: false, hasMore: true },
        activity: { dateLimit: "", loading: false, loaded: false, hasMore: true, seen: new Set() }
    };

    function makeNode(tag, className, text) {
        const item = document.createElement(tag);
        if (className) item.className = className;
        if (text !== undefined && text !== null) item.textContent = String(text);
        return item;
    }

    function setStatus(tab, message, isError) {
        const status = controls[tab].status;
        status.textContent = message || "";
        status.hidden = !message;
        status.classList.toggle("error", Boolean(isError));
    }

    function formatNumber(value) {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0 ? Math.floor(number).toLocaleString("en-US") : "";
    }

    function limitedCount(value, limit) {
        const number = Number(value);
        if (!Number.isFinite(number) || number < 0) return "";
        return number >= limit ? "(" + limit + "+)" : "(" + formatNumber(number) + ")";
    }

    function safeUsername(value) {
        const username = String(value || "").trim();
        return /^[a-zA-Z0-9_-]{1,30}$/.test(username) ? username : "";
    }

    function userUrl(username) {
        const clean = safeUsername(username);
        return clean ? "./users.html?username=" + encodeURIComponent(clean) : "./users.html";
    }

    function projectUrl(id) {
        return /^\d{1,20}$/.test(String(id || "")) ? "./project.html?id=" + encodeURIComponent(id) : "./";
    }

    function resolveScratchLink(value) {
        try {
            const url = new URL(value, window.location.origin);
            if (url.hostname !== "scratch.mit.edu" && !url.hostname.endsWith(".scratch.mit.edu")) return "";
            let match = url.pathname.match(/^\/projects\/(\d+)(?:\/(?:editor|remix))?\/?$/);
            if (match) return projectUrl(match[1]);
            match = url.pathname.match(/^\/projects\/(\d+)\/comments\/?$/);
            if (match) return projectUrl(match[1]) + "#project-comments";
            match = url.pathname.match(/^\/users\/([a-zA-Z0-9_-]{1,30})\/?$/);
            if (match) return userUrl(match[1]);
            match = url.pathname.match(/^\/studios\/(\d+)(?:\/.*)?$/);
            if (match) return "./studio.html?id=" + encodeURIComponent(match[1]);
            if (url.pathname.startsWith("/search/projects")) return "./search.html?q=" + encodeURIComponent(url.searchParams.get("q") || "");
            return "./";
        } catch (error) {
            return "./";
        }
    }

    function decodeEntities(value) {
        const decoder = document.createElement("textarea");
        let decoded = String(value || "");
        for (let i = 0; i < 3; i += 1) {
            decoder.innerHTML = decoded;
            const next = decoder.value;
            if (next === decoded) break;
            decoded = next;
        }
        return decoded;
    }

    function appendRichText(target, rawText) {
        const text = decodeEntities(rawText).replace(/\u00a0/g, " ");
        const pattern = /https?:\/\/[^\s]+|@[a-zA-Z0-9_-]{1,30}/g;
        let cursor = 0;
        let match;
        while ((match = pattern.exec(text)) !== null) {
            if (match.index > cursor) target.appendChild(document.createTextNode(text.slice(cursor, match.index)));
            const token = match[0];
            if (token.charAt(0) === "@") {
                const link = makeNode("a", "", token);
                link.href = userUrl(token.slice(1));
                target.appendChild(link);
            } else {
                let rawUrl = token;
                while (/[.,!?;:)]$/.test(rawUrl)) rawUrl = rawUrl.slice(0, -1);
                if (rawUrl) {
                    const link = makeNode("a", "", rawUrl);
                    const internalUrl = resolveScratchLink(rawUrl);
                    link.href = internalUrl || "./";
                    target.appendChild(link);
                }
                if (rawUrl.length < token.length) target.appendChild(document.createTextNode(token.slice(rawUrl.length)));
            }
            cursor = match.index + token.length;
        }
        if (cursor < text.length) target.appendChild(document.createTextNode(text.slice(cursor)));
    }

    function formatDate(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    function timeAgo(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return String(value);
        const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
        if (seconds < 60) return seconds + " seconds ago";
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return minutes + " minute" + (minutes === 1 ? "" : "s") + " ago";
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return hours + " hour" + (hours === 1 ? "" : "s") + " ago";
        const days = Math.floor(hours / 24);
        if (days < 30) return days + " day" + (days === 1 ? "" : "s") + " ago";
        return formatDate(value);
    }

    function avatarSource(id, candidate) {
        if (candidate && typeof candidate === "string") return candidate;
        if (id !== null && id !== undefined && /^\d+$/.test(String(id))) {
            return "https://cdn2.scratch.mit.edu/get_image/user/" + encodeURIComponent(id) + "_90x90.png";
        }
        return "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png";
    }

    function appendImageFallback(image, fallback) {
        image.onerror = function () {
            image.onerror = null;
            if (fallback && image.src !== fallback) {
                image.src = fallback;
                return;
            }
            image.hidden = true;
        };
    }

    async function fetchJson(url) {
        const response = await fetch(url, { headers: { "Accept": "application/json" } });
        const raw = await response.text();
        let data;
        try {
            data = raw ? JSON.parse(raw) : null;
        } catch (error) {
            throw new Error("Scratch returned an invalid response.");
        }
        if (!response.ok) {
            const message = data && (data.message || data.error);
            throw new Error(message ? String(message) : "Request failed with HTTP " + response.status + ".");
        }
        return data;
    }

    function updateTabCounts(studio) {
        const stats = studio && studio.stats ? studio.stats : {};
        elements.projectCount.textContent = limitedCount(stats.projects, 100);
        elements.commentCount.textContent = limitedCount(stats.comments, 100);
    }

    function renderDescription(text) {
        elements.description.replaceChildren();
        appendRichText(elements.description, text || "This studio has no description.");
    }

    function renderStudio(studio) {
        state.studio = studio;
        const title = String(studio.title || studio.name || "Scratch Studio");
        elements.title.textContent = title;
        document.title = title + " | Scratch Explorer";

        const image = typeof studio.image === "string" && studio.image
            ? studio.image
            : "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(studioId) + ".png";
        elements.image.src = image;
        elements.image.alt = "Studio " + title;
        appendImageFallback(elements.image, "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(studioId) + ".png");

        renderDescription(studio.description || "");
        renderStudioOwner(studio);
        const history = studio.history || {};
        elements.updated.textContent = history.modified ? "Updated " + formatDate(history.modified) : "Updated date unavailable";
        const stats = studio.stats || {};
        elements.followers.textContent = formatNumber(stats.followers) ? formatNumber(stats.followers) + " followers" : "Follower count unavailable";
        updateTabCounts(studio);
    }

    function renderStudioOwner(studio) {
        const candidate = (studio.host && typeof studio.host === "object" ? studio.host : null) ||
            (studio.owner && typeof studio.owner === "object" ? studio.owner : null) ||
            (studio.creator && typeof studio.creator === "object" ? studio.creator : null) ||
            studio.host_name || studio.host_username || studio.owner_username ||
            (typeof studio.host === "string" ? studio.host : "") ||
            (typeof studio.owner === "string" ? studio.owner : "");
        let info = { username: "", id: null, image: "" };
        if (candidate && typeof candidate === "object") {
            info = getUserInfo(candidate);
        } else {
            info.username = safeUsername(candidate || "");
            info.id = studio.host_id || studio.owner_id || null;
        }
        const username = safeUsername(info.username);
        if (!username) {
            state.hostUsername = "";
            elements.owner.hidden = true;
            return;
        }
        state.hostUsername = username;
        elements.ownerName.textContent = username;
        elements.ownerName.href = userUrl(username);
        elements.ownerAvatar.src = avatarSource(info.id, info.image);
        elements.ownerAvatar.alt = username + " avatar";
        elements.ownerAvatar.hidden = false;
        appendImageFallback(elements.ownerAvatar, "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png");
        elements.owner.hidden = false;
    }

    function getUserInfo(record) {
        const user = record && (record.user || record.author || record.host || record.owner || record);
        const profile = user && user.profile ? user.profile : {};
        const images = profile.images || (user && user.images) || {};
        const username = safeUsername(user && (user.username || user.name) || record && record.username);
        const id = user && user.id !== undefined ? user.id : record && record.id;
        const image = images["90x90"] || images["60x60"] || images["55x55"] || images["32x32"] ||
            user && (user.avatar || user.image) || "";
        return { username: username || "Scratcher", id: id, image: image, profile: profile };
    }

    function createProjectCard(project) {
        const id = String(project && project.id || "");
        if (!/^\d{1,20}$/.test(id)) return null;
        const card = makeNode("a", "studio-project-card");
        card.href = projectUrl(id);
        card.setAttribute("aria-label", "Open project " + String(project.title || "Untitled project"));

        const media = makeNode("span", "studio-project-media");
        const image = makeNode("img");
        image.loading = "lazy";
        image.width = 480;
        image.height = 360;
        image.alt = String(project.title || "Scratch project") + " thumbnail";
        const images = project.images && typeof project.images === "object" ? project.images : {};
        const candidate = project.image || project.thumbnail_url || project.thumbnail || images["282x218"] || images["project"];
        image.src = typeof candidate === "string" && candidate
            ? candidate
            : "https://uploads.scratch.mit.edu/projects/thumbnails/" + encodeURIComponent(id) + ".png";
        appendImageFallback(image, "https://uploads.scratch.mit.edu/projects/thumbnails/" + encodeURIComponent(id) + ".png");
        media.appendChild(image);
        card.appendChild(media);

        const info = makeNode("span", "studio-project-info");
        const author = getUserInfo(project.author || { username: project.username, id: project.user_id, avatar: project.avatar && project.avatar["90x90"] });
        const avatar = makeNode("img", "studio-project-avatar");
        avatar.loading = "lazy";
        avatar.alt = "";
        avatar.src = avatarSource(author.id, author.image);
        appendImageFallback(avatar, "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png");
        info.appendChild(avatar);

        const copy = makeNode("span", "studio-project-copy");
        const title = makeNode("span", "studio-project-title", project.title || "Untitled project");
        copy.appendChild(title);
        const creator = safeUsername(project.username || author.username);
        const creatorLink = makeNode("a", "studio-project-author", creator ? creator : "Scratch user");
        creatorLink.href = userUrl(creator);
        creatorLink.addEventListener("click", function (event) {
            event.stopPropagation();
        });
        copy.appendChild(creatorLink);
        info.appendChild(copy);
        card.appendChild(info);
        return card;
    }

    function renderComment(comment) {
        const authorInfo = getUserInfo(comment);
        const root = makeNode("article", "studio-comment");
        const avatarLink = makeNode("a", "studio-comment-avatar-link");
        avatarLink.href = userUrl(authorInfo.username);
        avatarLink.setAttribute("aria-label", "Open " + authorInfo.username + "'s profile");
        const avatar = makeNode("img", "studio-comment-avatar");
        avatar.loading = "lazy";
        avatar.alt = "";
        avatar.src = avatarSource(authorInfo.id, authorInfo.image);
        appendImageFallback(avatar, "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png");
        avatarLink.appendChild(avatar);

        const main = makeNode("div", "studio-comment-main");
        const author = makeNode("a", "studio-comment-author", authorInfo.username);
        author.href = userUrl(authorInfo.username);
        main.appendChild(author);

        const bubble = makeNode("div", "studio-comment-bubble");
        const content = makeNode("div", "studio-comment-content");
        appendRichText(content, comment && (comment.content || comment.comment || comment.text) || "");
        bubble.appendChild(content);
        const timestamp = comment && (comment.datetime_created || comment.created || comment.datetime);
        if (timestamp) bubble.appendChild(makeNode("div", "studio-comment-time", timeAgo(timestamp)));
        main.appendChild(bubble);
        root.append(avatarLink, main);
        return root;
    }

    function renderManager(manager) {
        const info = getUserInfo(manager);
        if (!safeUsername(info.username)) return null;
        const card = makeNode("a", "studio-curator-card");
        card.href = userUrl(info.username);
        const avatar = makeNode("img", "studio-curator-avatar");
        avatar.loading = "lazy";
        avatar.alt = "";
        avatar.src = avatarSource(info.id, info.image);
        appendImageFallback(avatar, "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png");
        const copy = makeNode("span", "studio-curator-copy");
        copy.appendChild(makeNode("span", "studio-curator-name", info.username));
        const isHost = manager.is_host === true || String(manager.role || "").toLowerCase() === "host" ||
            (state.hostUsername && info.username.toLowerCase() === state.hostUsername.toLowerCase());
        if (isHost) copy.appendChild(makeNode("span", "studio-curator-caption", "Studio Host"));
        card.append(avatar, copy);
        return card;
    }

    function renderCurator(curator) {
        const info = getUserInfo(curator);
        if (!safeUsername(info.username)) return null;
        const card = makeNode("a", "studio-curator-card");
        card.href = userUrl(info.username);
        const avatar = makeNode("img", "studio-curator-avatar");
        avatar.loading = "lazy";
        avatar.alt = "";
        avatar.src = avatarSource(info.id, info.image);
        appendImageFallback(avatar, "https://cdn2.scratch.mit.edu/get_image/user/default_90x90.png");
        const copy = makeNode("span", "studio-curator-copy");
        copy.appendChild(makeNode("span", "studio-curator-name", info.username));
        card.append(avatar, copy);
        return card;
    }

    function addInlineUser(target, username) {
        const clean = safeUsername(username);
        if (!clean) {
            target.appendChild(document.createTextNode(username || "a Scratcher"));
            return;
        }
        const link = makeNode("a", "", clean);
        link.href = userUrl(clean);
        target.appendChild(link);
    }

    function renderActivityMessage(item) {
        const message = makeNode("div", "studio-activity-message");
        const actor = item.actor_username || item.username || item.recipient_username;
        const type = String(item.type || "").toLowerCase();
        if (type === "addprojecttostudio") {
            addInlineUser(message, actor);
            message.appendChild(document.createTextNode(" added project "));
            const project = makeNode("a", "", item.project_title || ("#" + item.project_id));
            project.href = projectUrl(item.project_id);
            message.appendChild(project);
            message.appendChild(document.createTextNode(" to this studio."));
        } else if (type === "removeprojectstudio") {
            addInlineUser(message, actor);
            message.appendChild(document.createTextNode(" removed project "));
            const project = makeNode("a", "", item.project_title || ("#" + item.project_id));
            project.href = projectUrl(item.project_id);
            message.appendChild(project);
            message.appendChild(document.createTextNode(" from this studio."));
        } else if (type === "updatestudio") {
            addInlineUser(message, actor);
            message.appendChild(document.createTextNode(" updated this studio."));
        } else if (type === "becomecurator") {
            addInlineUser(message, item.actor_username);
            message.appendChild(document.createTextNode(" became a curator."));
        } else if (type === "removecuratorstudio") {
            addInlineUser(message, item.actor_username);
            message.appendChild(document.createTextNode(" removed "));
            addInlineUser(message, item.username);
            message.appendChild(document.createTextNode(" as a curator."));
        } else if (type === "becomeownerstudio") {
            addInlineUser(message, item.actor_username);
            message.appendChild(document.createTextNode(" promoted "));
            addInlineUser(message, item.recipient_username);
            message.appendChild(document.createTextNode(" to studio owner."));
        } else {
            const label = type ? type.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ") : "updated studio activity";
            if (actor) {
                addInlineUser(message, actor);
                message.appendChild(document.createTextNode(" "));
            }
            message.appendChild(document.createTextNode(label + "."));
        }
        return message;
    }

    function renderActivity(item) {
        const type = String(item && item.type || "").toLowerCase();
        let icon = iconBase + "activity-project.svg";
        if (type.includes("studio") && (type.includes("update") || type.includes("edit"))) icon = iconBase + "activity-edit.svg";
        if (type.includes("curator") || type.includes("owner")) icon = iconBase + "activity-curator.svg";
        const row = makeNode("article", "studio-activity-item");
        const img = makeNode("img", "studio-activity-icon");
        img.src = icon;
        img.alt = "";
        row.appendChild(img);
        row.appendChild(renderActivityMessage(item));
        const created = item && (item.datetime_created || item.created || item.datetime);
        if (created) row.lastElementChild.appendChild(makeNode("div", "studio-activity-time", timeAgo(created)));
        return row;
    }

    async function loadProjects(reset) {
        const tabState = state.projects;
        const tabControls = controls.projects;
        if (tabState.loading || (!reset && !tabState.hasMore)) return;
        if (!/^\d{1,20}$/.test(studioId)) return;
        tabState.loading = true;
        tabControls.more.disabled = true;
        setStatus("projects", reset ? "Loading projects…" : "Loading more projects…");
        if (reset) {
            tabState.offset = 0;
            tabState.loaded = false;
            tabState.hasMore = true;
            lists.projects.replaceChildren();
            tabControls.more.hidden = true;
        }
        try {
            const result = await fetchJson("/api/studios/" + encodeURIComponent(studioId) +
                "/projects?limit=" + PAGE_SIZE + "&offset=" + tabState.offset);
            const projects = Array.isArray(result) ? result : Array.isArray(result && result.projects) ? result.projects : [];
            projects.forEach(function (project) {
                const card = createProjectCard(project);
                if (card) lists.projects.appendChild(card);
            });
            tabState.offset += projects.length;
            tabState.loaded = true;
            tabState.hasMore = projects.length === PAGE_SIZE;
            tabControls.more.hidden = !tabState.hasMore;
            if (!tabState.offset) {
                lists.projects.replaceChildren(makeNode("div", "studio-empty", "This studio has no public projects."));
                setStatus("projects", "");
            } else {
                setStatus("projects", "Showing " + formatNumber(tabState.offset) + " projects.");
            }
        } catch (error) {
            setStatus("projects", error.message || "Could not load studio projects.", true);
        } finally {
            tabState.loading = false;
            tabControls.more.disabled = false;
        }
    }

    async function loadComments(reset) {
        const tabState = state.comments;
        const tabControls = controls.comments;
        if (tabState.loading || (!reset && !tabState.hasMore)) return;
        tabState.loading = true;
        tabControls.more.disabled = true;
        setStatus("comments", reset ? "Loading comments…" : "Loading more comments…");
        if (reset) {
            tabState.offset = 0;
            tabState.loaded = false;
            tabState.hasMore = true;
            lists.comments.replaceChildren();
            tabControls.more.hidden = true;
        }
        try {
            const result = await fetchJson("/api/studios/" + encodeURIComponent(studioId) +
                "/comments?limit=20&offset=" + tabState.offset);
            const comments = Array.isArray(result) ? result : Array.isArray(result && result.comments) ? result.comments : [];
            comments.forEach(function (comment) { lists.comments.appendChild(renderComment(comment)); });
            tabState.offset += comments.length;
            tabState.loaded = true;
            tabState.hasMore = comments.length === 20;
            tabControls.more.hidden = !tabState.hasMore;
            if (!tabState.offset) {
                lists.comments.replaceChildren(makeNode("div", "studio-empty", "No public comments in this studio yet."));
                setStatus("comments", "");
            } else {
                setStatus("comments", "Showing " + formatNumber(tabState.offset) + " comments.");
            }
        } catch (error) {
            setStatus("comments", error.message || "Could not load studio comments.", true);
        } finally {
            tabState.loading = false;
            tabControls.more.disabled = false;
        }
    }

    async function loadCurators(reset) {
        const tabState = state.curators;
        const tabControls = controls.curators;
        if (tabState.loading || (!reset && !tabState.hasMore)) return;
        tabState.loading = true;
        tabControls.more.disabled = true;
        setStatus("curators", reset ? "Loading curators…" : "Loading more curators…");
        if (reset) {
            tabState.offset = 0;
            tabState.loaded = false;
            tabState.hasMore = true;
            lists.curators.replaceChildren();
            tabControls.more.hidden = true;
        }
        try {
            const result = await fetchJson("/api/studios/" + encodeURIComponent(studioId) +
                "/curators?limit=24&offset=" + tabState.offset);
            const curators = Array.isArray(result) ? result : Array.isArray(result && result.curators) ? result.curators : [];
            curators.forEach(function (curator) {
                const card = renderCurator(curator);
                if (card) lists.curators.appendChild(card);
            });
            tabState.offset += curators.length;
            tabState.loaded = true;
            tabState.hasMore = curators.length === 24;
            tabControls.more.hidden = !tabState.hasMore;
            if (!tabState.offset) {
                lists.curators.replaceChildren(makeNode("div", "studio-empty", "No public curators found."));
                setStatus("curators", "");
            } else {
                setStatus("curators", "");
            }
        } catch (error) {
            setStatus("curators", error.message || "Could not load studio curators.", true);
        } finally {
            tabState.loading = false;
            tabControls.more.disabled = false;
        }
    }

    async function loadManagers(reset) {
        const tabState = state.managers;
        const tabControls = controls.managers;
        if (tabState.loading || (!reset && !tabState.hasMore)) return;
        tabState.loading = true;
        tabControls.more.disabled = true;
        setStatus("managers", reset ? "Loading managers…" : "Loading more managers…");
        if (reset) {
            tabState.offset = 0;
            tabState.loaded = false;
            tabState.hasMore = true;
            lists.managers.replaceChildren();
            tabControls.more.hidden = true;
        }
        try {
            const result = await fetchJson("/api/studios/" + encodeURIComponent(studioId) +
                "/managers?limit=24&offset=" + tabState.offset);
            const managers = Array.isArray(result) ? result : Array.isArray(result && result.managers) ? result.managers : [];
            managers.forEach(function (manager) {
                const card = renderManager(manager);
                if (card) lists.managers.appendChild(card);
            });
            tabState.offset += managers.length;
            tabState.loaded = true;
            tabState.hasMore = managers.length === 24;
            tabControls.more.hidden = !tabState.hasMore;
            if (!tabState.offset) {
                lists.managers.replaceChildren(makeNode("div", "studio-empty", "No public studio managers found."));
                setStatus("managers", "");
            } else {
                setStatus("managers", "");
            }
        } catch (error) {
            setStatus("managers", error.message || "Could not load studio managers.", true);
        } finally {
            tabState.loading = false;
            tabControls.more.disabled = false;
        }
    }

    async function loadActivity(reset) {
        const tabState = state.activity;
        const tabControls = controls.activity;
        if (tabState.loading || (!reset && !tabState.hasMore)) return;
        tabState.loading = true;
        tabControls.more.disabled = true;
        setStatus("activity", reset ? "Loading activity…" : "Loading older activity…");
        if (reset) {
            tabState.dateLimit = "";
            tabState.loaded = false;
            tabState.hasMore = true;
            tabState.seen.clear();
            lists.activity.replaceChildren();
            tabControls.more.hidden = true;
        }
        try {
            let url = "/api/studios/" + encodeURIComponent(studioId) + "/activity?limit=" + ACTIVITY_PAGE_SIZE;
            if (tabState.dateLimit) url += "&dateLimit=" + encodeURIComponent(tabState.dateLimit);
            const result = await fetchJson(url);
            const items = Array.isArray(result) ? result : Array.isArray(result && result.activity) ? result.activity : [];
            items.forEach(function (item) {
                const key = String(item.id || item.datetime_created || "") + ":" + String(item.type || "");
                if (tabState.seen.has(key)) return;
                tabState.seen.add(key);
                lists.activity.appendChild(renderActivity(item));
            });
            tabState.loaded = true;
            tabState.hasMore = items.length === ACTIVITY_PAGE_SIZE;
            if (items.length) {
                const lastItem = items[items.length - 1];
                tabState.dateLimit = String(lastItem.datetime_created || lastItem.created || lastItem.datetime || "");
            }
            tabControls.more.hidden = !tabState.hasMore;
            if (!tabState.seen.size) {
                lists.activity.replaceChildren(makeNode("div", "studio-empty", "No public studio activity available."));
                setStatus("activity", "");
            } else {
                setStatus("activity", "Showing " + formatNumber(tabState.seen.size) + " activity items.");
            }
        } catch (error) {
            setStatus("activity", error.message || "Could not load studio activity.", true);
        } finally {
            tabState.loading = false;
            tabControls.more.disabled = false;
        }
    }

    async function loadTab(tab, reset) {
        if (tab === "projects") return loadProjects(Boolean(reset));
        if (tab === "comments") return loadComments(Boolean(reset));
        if (tab === "curators") return Promise.all([loadManagers(Boolean(reset)), loadCurators(Boolean(reset))]);
        if (tab === "managers") return loadManagers(Boolean(reset));
        if (tab === "activity") return loadActivity(Boolean(reset));
    }

    function setActiveTab(tab, updateUrl) {
        const target = Object.prototype.hasOwnProperty.call(panels, tab) ? tab : "projects";
        state.activeTab = target;
        elements.tabs.forEach(function (button) {
            const active = button.dataset.tab === target;
            button.setAttribute("aria-selected", String(active));
            button.tabIndex = active ? 0 : -1;
        });
        Object.entries(panels).forEach(function (entry) {
            entry[1].hidden = entry[0] !== target;
        });
        if (updateUrl) {
            const url = new URL(window.location.href);
            url.searchParams.set("id", studioId);
            if (target === "projects") url.searchParams.delete("tab");
            else url.searchParams.set("tab", target);
            history.pushState(null, "", url.pathname + url.search + url.hash);
        }
        if (!state[target].loaded) loadTab(target, false);
    }

    async function initialize() {
        if (!/^\d{1,20}$/.test(studioId)) {
            elements.title.textContent = "Studio unavailable";
            elements.description.textContent = "A valid studio ID is required. Open a studio from Featured to view its contents here.";
            Object.keys(controls).forEach(function (tab) {
                setStatus(tab, "A valid studio ID is required.", true);
            });
            return;
        }

        elements.image.src = "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(studioId) + ".png";
        try {
            const studio = await fetchJson("/api/studios/" + encodeURIComponent(studioId));
            renderStudio(studio);
        } catch (error) {
            elements.title.textContent = "Studio unavailable";
            elements.description.textContent = "Could not load this studio's details. Check the studio ID and try again.";
            elements.actionStatus.hidden = false;
            elements.actionStatus.textContent = error.message || "Studio details are unavailable.";
        }

        const initialTab = params.get("tab") || "projects";
        setActiveTab(initialTab, false);
    }

    elements.tabs.forEach(function (button, index) {
        button.addEventListener("click", function () {
            setActiveTab(button.dataset.tab, true);
        });
        button.addEventListener("keydown", function (event) {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const next = event.key === "ArrowRight" ? (index + 1) % elements.tabs.length : (index - 1 + elements.tabs.length) % elements.tabs.length;
            elements.tabs[next].focus();
            elements.tabs[next].click();
        });
    });

    Object.keys(controls).forEach(function (tab) {
        controls[tab].more.addEventListener("click", function () { loadTab(tab, false); });
    });

    elements.follow.addEventListener("click", function () {
        elements.actionStatus.hidden = false;
        elements.actionStatus.textContent = "Following a studio requires Scratch account authorization. No changes were made; you are still in Scratch Explorer.";
    });

    elements.report.addEventListener("click", function () {
        elements.actionStatus.hidden = false;
        elements.actionStatus.textContent = "Studio reports require Scratch moderation permissions. This page stayed in Scratch Explorer and no report was submitted.";
    });

    window.addEventListener("popstate", function () {
        const next = new URLSearchParams(window.location.search).get("tab") || "projects";
        setActiveTab(next, false);
    });

    initialize();
})();
