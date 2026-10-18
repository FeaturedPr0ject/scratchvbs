(function () {
    "use strict";

    const section = document.getElementById("profile-comments");
    const list = document.getElementById("profile-comments-list");
    const status = document.getElementById("profile-comments-status");
    const countLabel = document.getElementById("profile-comments-count");
    const refreshButton = document.getElementById("profile-comments-refresh");
    const moreButton = document.getElementById("profile-comments-more");
    const PAGE_SIZE = 20;

    if (!section || !list || !status || !refreshButton || !moreButton) return;

    let currentUsername = "";
    let currentPage = 1;
    let loading = false;
    let hasMore = false;
    let shownCount = 0;
    let requestNumber = 0;

    function makeNode(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
    }

    function setStatus(message, isError) {
        status.textContent = message || "";
        status.classList.toggle("error", Boolean(isError));
    }

    function safeProfileUrl(username) {
        return "./users.html?username=" + encodeURIComponent(username);
    }

    function normalizeUrl(value) {
        if (!value) return "";
        try {
            const url = new URL(value, "https://scratch.mit.edu/");
            if (url.protocol === "http:" || url.protocol === "https:") return url.href;
        } catch (error) {}
        return "";
    }

    function authorInfo(commentNode) {
        const nameNode = commentNode.querySelector(".name");
        if (!nameNode) return {username:"Scratcher", profileUrl:"", avatar:""};
        const link = nameNode.matches("a") ? nameNode : nameNode.querySelector("a");
        let username = String(nameNode.textContent || "").trim();
        if (!username && link) username = (link.textContent || "").trim();
        const rawHref = link ? link.getAttribute("href") : "";
        let avatarNode = commentNode.querySelector(".avatar img, img.avatar, .comment-avatar, img");
        const avatar = avatarNode ? normalizeUrl(avatarNode.getAttribute("src") || avatarNode.getAttribute("data-src")) : "";
        return {
            username: username || "Scratcher",
            profileUrl: username && /^[a-zA-Z0-9_-]{1,30}$/.test(username) ? safeProfileUrl(username) : normalizeUrl(rawHref),
            avatar: avatar
        };
    }

    function relativeTime(raw) {
        const value = String(raw || "").trim();
        if (!value) return "";
        const date = new Date(value);
        if (!Number.isNaN(date.getTime()) && /\d{4}[-/]/.test(value)) {
            const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
            if (seconds < 60) return seconds + " seconds ago";
            if (seconds < 3600) {
                const minutes = Math.floor(seconds / 60);
                return minutes + " minute" + (minutes === 1 ? "" : "s") + " ago";
            }
            if (seconds < 86400) {
                const hours = Math.floor(seconds / 3600);
                return hours + " hour" + (hours === 1 ? "" : "s") + " ago";
            }
            if (seconds < 2592000) {
                const days = Math.floor(seconds / 86400);
                return days + " day" + (days === 1 ? "" : "s") + " ago";
            }
            return date.toLocaleDateString("en-US", {month:"short",day:"numeric",year:"numeric"});
        }
        return value;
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
            if (match) return safeProfileUrl(match[1]);
            if (match) return safeProfileUrl(match[1]);
            match = url.pathname.match(/^\/studios\/(\d+)(?:\/.*)?$/);
            if (match) return "./studio.html?id=" + encodeURIComponent(match[1]);
            if (url.pathname.startsWith("/search/projects")) return "./search.html?q=" + encodeURIComponent(url.searchParams.get("q") || "");
            if (url.pathname === "/") return "./";
            return "./";
        } catch (error) {}
        return "";
    }

    function appendLinkedText(target, rawText) {
        const text = decodeHtmlEntities(rawText).replace(/\u00a0/g, " ");
        const pattern = /https?:\/\/[^\s]+|@[a-zA-Z0-9_-]{1,30}/g;
        let cursor = 0;
        let match;
        while ((match = pattern.exec(text)) !== null) {
            if (match.index > cursor) target.appendChild(document.createTextNode(text.slice(cursor, match.index)));
            const token = match[0];
            if (token.charAt(0) === "@") {
                const username = token.slice(1);
                const anchor = makeNode("a", "", token);
                anchor.href = safeProfileUrl(username);
                target.appendChild(anchor);
            } else {
                let url = token;
                while (/[.,!?;:)]$/.test(url)) url = url.slice(0, -1);
                if (url) {
                    const anchor = makeNode("a", "", url);
                    const internal = internalScratchUrl(url);
                    anchor.href = internal || url;
                    if (!internal) {
                        anchor.target = "_blank";
                        anchor.rel = "noopener noreferrer";
                    }
                    target.appendChild(anchor);
                }
                if (url.length < token.length) target.appendChild(document.createTextNode(token.slice(url.length)));
            }
            cursor = match.index + token.length;
        }
        if (cursor < text.length) target.appendChild(document.createTextNode(text.slice(cursor)));
    }

    function isCommentNode(node) {
        return Boolean(node && node.nodeType === 1 && node.querySelector(".name") && node.querySelector(".content"));
    }

    function directCommentNodes(container) {
        if (!container) return [];
        const direct = Array.from(container.children).filter(isCommentNode);
        if (direct.length > 0) {
            if (direct.length === 1) {
                const candidate = direct[0];
                const nested = Array.from(candidate.children).filter(isCommentNode);
                if (nested.length > 1 && !candidate.querySelector(".content")) return nested;
            }
            return direct;
        }
        const commentsRoot = container.querySelector("#comments, .comments-list, .comment-list, .comments");
        if (commentsRoot && commentsRoot !== container) {
            const nested = Array.from(commentsRoot.children).filter(isCommentNode);
            if (nested.length) return nested;
        }
        const matches = Array.from(container.querySelectorAll(".comment, .top-level-reply, li")).filter(isCommentNode);
        const topLevel = matches.filter(node => !node.parentElement || !matches.some(parent => parent !== node && parent.contains(node)));
        if (topLevel.length) return topLevel;
        return [];
    }

    function parseCommentNode(node) {
        const name = authorInfo(node);
        const contentNode = node.querySelector(".content");
        const timeNode = node.querySelector("time, .time, .datetime, .date, .comment-date");
        const rawTime = timeNode ? String(timeNode.getAttribute("datetime") || timeNode.getAttribute("title") || timeNode.textContent || "").trim() : "";
        const repliesContainer = node.querySelector(".replies");
        const replies = repliesContainer ? directCommentNodes(repliesContainer).map(parseCommentNode) : [];
        return {
            username: name.username,
            profileUrl: name.profileUrl,
            avatar: name.avatar,
            content: contentNode ? String(contentNode.textContent || "").trim() : "",
            time: relativeTime(rawTime),
            replies: replies
        };
    }

    function createComment(comment, isReply) {
        const article = makeNode("article", "profile-comment" + (isReply ? " is-reply" : ""));
        const avatarLink = makeNode("a", "profile-comment-avatar-link");
        avatarLink.href = comment.profileUrl || "#";
        if (!comment.profileUrl) avatarLink.addEventListener("click", event => event.preventDefault());
        const avatar = makeNode("img", "profile-comment-avatar");
        avatar.alt = "";
        avatar.loading = "lazy";
        avatar.src = comment.avatar || "https://uploads.scratch.mit.edu/get_image/user/default_60x60.png";
        avatar.onerror = function () {
            avatar.onerror = null;
            avatar.src = "https://uploads.scratch.mit.edu/get_image/user/default_60x60.png";
            avatar.addEventListener("error", function () { avatar.hidden = true; }, { once:true });
        };
        avatarLink.appendChild(avatar);

        const main = makeNode("div", "profile-comment-main");
        const author = makeNode("a", "profile-comment-author", comment.username);
        author.href = comment.profileUrl || "#";
        if (!comment.profileUrl) author.addEventListener("click", event => event.preventDefault());
        main.appendChild(author);

        const bubble = makeNode("div", "profile-comment-bubble");
        const body = makeNode("div", "profile-comment-content");
        appendLinkedText(body, comment.content);
        bubble.appendChild(body);

        if (comment.time) {
            const meta = makeNode("div", "profile-comment-meta");
            meta.appendChild(makeNode("span", "profile-comment-time", comment.time));
            bubble.appendChild(meta);
        }
        main.appendChild(bubble);

        if (comment.replies && comment.replies.length) {
            const replies = makeNode("div", "profile-comment-replies");
            comment.replies.forEach(reply => replies.appendChild(createComment(reply, true)));
            main.appendChild(replies);
        }

        article.append(avatarLink, main);
        return article;
    }

    function extractComments(html) {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const likelyRoot = doc.querySelector("#comments, .comments-list, .comment-list, #comments-list");
        let nodes = likelyRoot ? directCommentNodes(likelyRoot) : directCommentNodes(doc.body);
        if (!nodes.length && likelyRoot !== doc.body) nodes = directCommentNodes(doc.body);
        return nodes.map(parseCommentNode).filter(comment => comment.username && comment.content);
    }

    async function loadPage(append) {
        if (loading || !currentUsername) return;
        loading = true;
        const requestId = requestNumber;
        refreshButton.disabled = true;
        moreButton.disabled = true;
        setStatus(append ? "Loading more profile comments…" : "Loading profile comments…");
        if (!append) {
            currentPage = 1;
            shownCount = 0;
            hasMore = false;
            list.replaceChildren();
            moreButton.hidden = true;
        }

        try {
            const endpoint = "/api/profile-comments?username=" + encodeURIComponent(currentUsername) +
                "&page=" + currentPage;
            const response = await fetch(endpoint, {headers:{"Accept":"text/html"}});
            const html = await response.text();
            if (requestId !== requestNumber) return;
            if (!response.ok) throw new Error("Profile comments could not be loaded (HTTP " + response.status + ").");

            const comments = extractComments(html);
            comments.forEach(comment => list.appendChild(createComment(comment, false)));
            shownCount += comments.length;
            hasMore = comments.length >= PAGE_SIZE;
            moreButton.hidden = !hasMore;
            countLabel.textContent = shownCount ? "(" + shownCount.toLocaleString() + " loaded)" : "";

            if (!shownCount) {
                list.replaceChildren(makeNode("div", "profile-comment-empty", "No profile comments found on this page."));
                setStatus("No profile comments found.");
            } else {
                setStatus("Showing " + shownCount.toLocaleString() + " profile comments.");
            }
            currentPage += 1;
        } catch (error) {
            if (requestId !== requestNumber) return;
            setStatus(error.message || "Could not load profile comments.", true);
            if (!append && !shownCount) {
                list.replaceChildren(makeNode("div", "profile-comment-empty", "Comments are temporarily unavailable. Try Refresh."));
            }
        } finally {
            if (requestId === requestNumber) {
                loading = false;
                refreshButton.disabled = false;
                moreButton.disabled = false;
            }
        }
    }

    function load(username) {
        const clean = String(username || "").trim();
        if (!/^[a-zA-Z0-9_-]{1,30}$/.test(clean)) {
            reset();
            return;
        }
        requestNumber += 1;
        loading = false;
        currentUsername = clean;
        currentPage = 1;
        shownCount = 0;
        hasMore = false;
        list.replaceChildren();
        section.hidden = false;
        countLabel.textContent = "";
        moreButton.hidden = true;
        loadPage(false);
    }

    function reset() {
        requestNumber += 1;
        currentUsername = "";
        currentPage = 1;
        shownCount = 0;
        hasMore = false;
        loading = false;
        section.hidden = true;
        list.replaceChildren();
        countLabel.textContent = "";
        setStatus("");
        moreButton.hidden = true;
    }

    refreshButton.addEventListener("click", function () { loadPage(false); });
    moreButton.addEventListener("click", function () { loadPage(true); });

    window.ScratchProfileComments = {load:load, reset:reset};
})();
