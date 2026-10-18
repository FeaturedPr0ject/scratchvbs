(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const projectId = String(params.get("id") || "1391552209").trim();
    const PAGE_SIZE = 20;
    const API_BASE = "/api/comments";
    const list = document.getElementById("comments-list");
    const status = document.getElementById("comments-status");
    const countLabel = document.getElementById("comments-count");
    const refreshButton = document.getElementById("comments-refresh");
    const moreButton = document.getElementById("comments-more");

    if (!list || !status || !countLabel || !refreshButton || !moreButton) return;

    let ownerUsername = "";
    let offset = 0;
    let loading = false;
    let hasMore = false;
    let loadedCount = 0;
    let displayedTotal = null;
    let activeProjectId = projectId;
    const replyStates = new Map();

    function setStatus(message, isError) {
        status.textContent = message || "";
        status.classList.toggle("error", Boolean(isError));
    }

    function formatCount(value) {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0 ? Math.floor(number).toLocaleString() : "";
    }

    function relativeTime(value) {
        if (!value) return "Date unavailable";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "Date unavailable";
        const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

        if (seconds < 60) return seconds + " second" + (seconds === 1 ? "" : "s") + " ago";
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return minutes + " minute" + (minutes === 1 ? "" : "s") + " ago";
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return hours + " hour" + (hours === 1 ? "" : "s") + " ago";
        const days = Math.floor(hours / 24);
        if (days < 30) return days + " day" + (days === 1 ? "" : "s") + " ago";
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    function makeNode(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined && text !== null) element.textContent = String(text);
        return element;
    }

    function makeReplyIcon() {
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", "M6.2 3.1 1.5 7.8l4.7 4.7V9.8c3.5 0 5.4 1.1 7 3.1-.4-4.6-2.6-6.9-7-7V3.1z");
        svg.appendChild(path);
        return svg;
    }

    function decodeHtmlEntities(value) {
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

    function addLinkedContent(target, text) {
        const raw = decodeHtmlEntities(text);
        const tokenPattern = /https?:\/\/[^\s]+|@[a-zA-Z0-9_-]{1,30}/g;
        let cursor = 0;
        let match;

        while ((match = tokenPattern.exec(raw)) !== null) {
            if (match.index > cursor) {
                target.appendChild(document.createTextNode(raw.slice(cursor, match.index)));
            }

            let token = match[0];
            if (token.charAt(0) === "@") {
                const username = token.slice(1);
                const link = makeNode("a", "", token);
                link.href = "./users.html?username=" + encodeURIComponent(username);
                target.appendChild(link);
                cursor = match.index + token.length;
            } else {
                let url = token;
                while (/[.,!?;:)]$/.test(url)) url = url.slice(0, -1);
                if (url.length) {
                    const link = makeNode("a", "", url);
                    const internal = internalScratchUrl(url);
                    link.href = internal || url;
                    if (!internal) {
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                    }
                    target.appendChild(link);
                }
                if (url.length < token.length) {
                    target.appendChild(document.createTextNode(token.slice(url.length)));
                }
                cursor = match.index + token.length;
            }
        }

        if (cursor < raw.length) target.appendChild(document.createTextNode(raw.slice(cursor)));
    }

    function getAuthor(comment) {
        const author = comment && comment.author && typeof comment.author === "object" ? comment.author : {};
        return {
            username: String(author.username || comment.username || "Scratch user"),
            id: author.id || comment.author_id || null
        };
    }

    function avatarUrl(id) {
        if (id !== null && id !== undefined && /^\d+$/.test(String(id))) {
            return "https://cdn2.scratch.mit.edu/get_image/user/" + encodeURIComponent(id) + "_60x60.png";
        }
        return "https://cdn2.scratch.mit.edu/get_image/user/default_60x60.png";
    }

    function makeCommentItem(comment) {
        const authorInfo = getAuthor(comment);
        const commentId = String(comment && comment.id !== undefined ? comment.id : "");
        const article = makeNode("article", "comment-item");
        article.dataset.commentId = commentId;

        const avatarLink = makeNode("a", "comment-avatar-link");
        avatarLink.href = "./users.html?username=" + encodeURIComponent(authorInfo.username);
        avatarLink.setAttribute("aria-label", authorInfo.username + " Scratch profile");

        const avatar = makeNode("img", "comment-avatar");
        avatar.src = avatarUrl(authorInfo.id);
        avatar.alt = "";
        avatar.loading = "lazy";
        avatar.onerror = function () {
            avatar.onerror = null;
            avatar.src = "https://cdn2.scratch.mit.edu/get_image/user/default_60x60.png";
            avatar.addEventListener("error", function () {
                avatar.hidden = true;
            }, { once: true });
        };
        avatarLink.appendChild(avatar);

        const main = makeNode("div", "comment-main");
        const author = makeNode("a", "comment-author", authorInfo.username);
        author.href = "./users.html?username=" + encodeURIComponent(authorInfo.username);
        main.appendChild(author);

        const bubble = makeNode("div", "comment-bubble");
        const body = makeNode("div", "comment-body");
        addLinkedContent(body, comment && comment.content);
        bubble.appendChild(body);

        const meta = makeNode("div", "comment-meta");
        const created = comment && (comment.datetime_created || comment.created);
        const time = makeNode("time", "comment-time", relativeTime(created));
        if (created) {
            time.dateTime = created;
            const parsedDate = new Date(created);
            if (!Number.isNaN(parsedDate.getTime())) time.title = parsedDate.toLocaleString();
        }

        const actions = makeNode("div", "comment-actions");
        const replyButton = makeNode("button", "comment-reply", "reply");
        replyButton.type = "button";
        replyButton.setAttribute("aria-expanded", "false");
        replyButton.appendChild(makeReplyIcon());
        replyButton.addEventListener("click", function () {
            toggleReplies(comment, article, replyButton);
        });
        actions.appendChild(replyButton);
        meta.appendChild(time);
        meta.appendChild(actions);
        bubble.appendChild(meta);

        const replies = makeNode("div", "comment-replies");
        replies.hidden = true;
        replies.setAttribute("aria-label", "Replies to " + authorInfo.username + "'s comment");
        main.appendChild(bubble);
        main.appendChild(replies);
        article.appendChild(avatarLink);
        article.appendChild(main);
        return article;
    }

    async function fetchComments(commentId, includeReplies, replyOffset) {
        const url = new URL(API_BASE, window.location.origin);
        url.searchParams.set("username", ownerUsername);
        url.searchParams.set("projectId", activeProjectId);
        url.searchParams.set("limit", String(PAGE_SIZE));
        url.searchParams.set("offset", String(replyOffset || 0));
        if (includeReplies && commentId) {
            url.searchParams.set("commentId", String(commentId));
            url.searchParams.set("replies", "1");
        }

        const response = await fetch(url.toString(), {
            method: "GET",
            headers: { "Accept": "application/json" }
        });
        const text = await response.text();
        let payload;
        try {
            payload = JSON.parse(text);
        } catch (error) {
            throw new Error("Scratch returned an invalid comments response.");
        }
        if (!response.ok) {
            const reason = payload && (payload.message || payload.error);
            throw new Error(reason ? String(reason) : "Comments could not be loaded (HTTP " + response.status + ").");
        }
        if (!Array.isArray(payload)) {
            throw new Error("Scratch returned an unexpected comments response.");
        }
        return payload;
    }

    async function toggleReplies(comment, article, button) {
        const commentId = String(comment && comment.id !== undefined ? comment.id : "");
        if (!/^\d{1,20}$/.test(commentId)) {
            const utilityStatus = document.getElementById("utility-status");
            if (utilityStatus) utilityStatus.textContent = "Replies are unavailable for this comment.";
            return;
        }
        const container = article.querySelector(".comment-replies");
        const state = replyStates.get(commentId) || { loaded: false, loading: false };

        if (!container.hidden) {
            container.hidden = true;
            button.setAttribute("aria-expanded", "false");
            return;
        }

        container.hidden = false;
        button.setAttribute("aria-expanded", "true");

        if (state.loaded) return;
        if (state.loading) return;

        if (Number(comment && comment.reply_count || 0) === 0) {
            container.replaceChildren();
            const empty = makeNode("p", "comment-reply-empty", "No replies yet. You can view the project here.");
            const officialReplyLink = makeNode("a", "comment-reply-link", "Open project");
            officialReplyLink.href = "./project.html?id=" + encodeURIComponent(activeProjectId) + "#project-comments";
            empty.appendChild(document.createTextNode(" "));
            empty.appendChild(officialReplyLink);
            container.appendChild(empty);
            state.loaded = true;
            replyStates.set(commentId, state);
            return;
        }

        state.loading = true;
        replyStates.set(commentId, state);
        container.replaceChildren(makeNode("p", "comment-reply-empty", "Loading replies…"));

        try {
            const replies = await fetchComments(commentId, true, 0);
            container.replaceChildren();
            if (replies.length) {
                replies.forEach(function (reply) {
                    container.appendChild(makeCommentItem(reply));
                });
                const officialReplyLink = makeNode("a", "comment-reply-link", "Open project in Explorer");
                officialReplyLink.href = "./project.html?id=" + encodeURIComponent(activeProjectId) + "#project-comments";
                const replyHint = makeNode("p", "comment-reply-empty");
                replyHint.appendChild(document.createTextNode("Want to add a reply? "));
                replyHint.appendChild(officialReplyLink);
                container.appendChild(replyHint);
            } else {
                const empty = makeNode("p", "comment-reply-empty", "No replies yet. You can view the project here.");
                const officialReplyLink = makeNode("a", "comment-reply-link", "Open project");
                officialReplyLink.href = "./project.html?id=" + encodeURIComponent(activeProjectId) + "#project-comments";
                empty.appendChild(document.createTextNode(" "));
                empty.appendChild(officialReplyLink);
                container.appendChild(empty);
            }
            state.loaded = true;
        } catch (error) {
            container.replaceChildren(makeNode("p", "comment-reply-empty", error.message || "Replies could not be loaded."));
            const retry = makeNode("button", "comments-refresh", "Try again");
            retry.type = "button";
            retry.addEventListener("click", function () {
                state.loaded = false;
                state.loading = false;
                replyStates.set(commentId, state);
                container.hidden = true;
                toggleReplies(comment, article, button);
            });
            container.appendChild(retry);
        } finally {
            state.loading = false;
            replyStates.set(commentId, state);
        }
    }

    async function loadComments(append) {
        if (loading || !ownerUsername) return;
        loading = true;
        refreshButton.disabled = true;
        moreButton.disabled = true;
        setStatus(append ? "Loading more comments…" : "Loading comments…");
        if (!append) {
            offset = 0;
            loadedCount = 0;
            hasMore = false;
            replyStates.clear();
            list.replaceChildren();
            moreButton.hidden = true;
        }

        try {
            const comments = await fetchComments("", false, offset);
            comments.forEach(function (comment) {
                list.appendChild(makeCommentItem(comment));
            });
            loadedCount += comments.length;
            offset += comments.length;
            hasMore = comments.length === PAGE_SIZE;
            moreButton.hidden = !hasMore;
            countLabel.textContent = displayedTotal !== null
                ? "(" + formatCount(displayedTotal) + ")"
                : loadedCount ? "(" + formatCount(loadedCount) + " loaded)" : "";

            if (!loadedCount) {
                list.appendChild(makeNode("div", "comments-empty", "No comments yet."));
                setStatus("No comments yet.");
            } else {
                setStatus("Showing " + formatCount(loadedCount) + " comments.");
            }
        } catch (error) {
            setStatus(error.message || "Comments could not be loaded.", true);
            if (!append && !loadedCount) {
                const retry = makeNode("button", "comments-refresh", "Try again");
                retry.type = "button";
                retry.addEventListener("click", function () {
                    loadComments(false);
                });
                list.replaceChildren(retry);
            }
        } finally {
            loading = false;
            refreshButton.disabled = false;
            moreButton.disabled = false;
        }
    }

    async function initializeComments() {
        if (!/^\d{1,20}$/.test(projectId)) {
            setStatus("Invalid project ID. Comments are unavailable.", true);
            refreshButton.disabled = true;
            moreButton.hidden = true;
            return;
        }

        try {
            const response = await fetch("/api/projects/" + encodeURIComponent(projectId), {
                headers: { "Accept": "application/json" }
            });
            if (!response.ok) throw new Error("PROJECT_UNAVAILABLE");
            const project = await response.json();
            ownerUsername = String(project && project.author && project.author.username || "");
            if (!/^[a-zA-Z0-9_-]{1,30}$/.test(ownerUsername)) {
                throw new Error("The project author could not be identified.");
            }
            if (project.stats && Number.isFinite(Number(project.stats.comments))) {
                displayedTotal = Number(project.stats.comments);
            }
            await loadComments(false);
        } catch (error) {
            setStatus("Could not load comments. " + (error.message || "Please try again later."), true);
            refreshButton.disabled = true;
        }
    }

    refreshButton.addEventListener("click", function () {
        loadComments(false);
    });
    moreButton.addEventListener("click", function () {
        loadComments(true);
    });

    initializeComments();
})();
