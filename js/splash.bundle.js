(function () {
    "use strict";

    const api = window.ScratchAPI;
    const i18n = window.ScratchI18n;
    const form = document.getElementById("search-form");
    const input = document.getElementById("username");
    const status = document.getElementById("status");
    const profile = document.getElementById("profile");
    const projects = document.getElementById("projects");
    const projectHeading = document.getElementById("project-heading");
    const viewAll = document.getElementById("view-all-projects");
    const userProjects = document.getElementById("user-projects");
    let carouselOffset = 0;
    let projectCount = 0;

    document.title = i18n.t("title");
    const pageTitle = document.getElementById("page-title");
    const pageSubtitle = document.getElementById("page-subtitle");
    const searchLabel = document.getElementById("search-label");
    const searchButton = document.getElementById("search-button");
    if (pageTitle) pageTitle.textContent = i18n.t("title");
    if (pageSubtitle) pageSubtitle.textContent = i18n.t("subtitle");
    if (searchLabel) searchLabel.textContent = i18n.t("searchLabel");
    input.placeholder = i18n.t("searchPlaceholder");
    if (searchButton) searchButton.textContent = i18n.t("searchButton");
    projectHeading.textContent = i18n.locale === "vi" ? "Dự án đã chia sẻ" : "Shared Projects";

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function safeDate(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleDateString(i18n.locale === "vi" ? "vi-VN" : "en-US", {year:"numeric",month:"short",day:"numeric"});
    }

    function relativeDate(value) {
        if (!value) return "";
        const time = new Date(value).getTime();
        if (!Number.isFinite(time)) return "";
        const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
        if (days < 1) return "today";
        if (days < 7) return days + " days ago";
        if (days < 30) return Math.floor(days / 7) + " weeks ago";
        if (days < 365) return Math.floor(days / 30) + " months ago";
        return Math.floor(days / 365) + " year ago";
    }

    function errorMessage(error) {
        if (error.message === "NOT_FOUND" || error.message === "HTTP_404") return i18n.t("notFound");
        if (error.message === "RATE_LIMIT" || error.message === "HTTP_429") return i18n.t("rateLimit");
        return i18n.t("error");
    }

    function addProfile(user, sharedProjects, activities, messageCount) {
        profile.replaceChildren();
        const shell = element("section", "profile-shell");
        const top = element("div", "profile-top");
        const avatar = element("img", "avatar");
        avatar.src = user.profile?.images?.["90x90"] || api.avatarUrl(user.username, 90);
        avatar.alt = user.username + " avatar";
        avatar.onerror = function () { avatar.src = "https://scratch.mit.edu/images/avatars/default.png"; };
        const topDetails = element("div");
        topDetails.appendChild(element("h2", "username", user.username));
        topDetails.appendChild(element("div", "profile-meta", "Scratcher | Joined " + relativeDate(user.history?.joined)));
        if (user.profile?.country) topDetails.appendChild(element("div", "profile-meta", user.profile.country));
        if (Number.isFinite(messageCount) && messageCount >= 0) {
            topDetails.appendChild(element("div", "profile-meta", (i18n.locale === "vi" ? "Thông báo: " : "Messages: ") + messageCount.toLocaleString()));
        } else {
            topDetails.appendChild(element("div", "profile-meta", i18n.locale === "vi" ? "Thông báo: không thể tải" : "Messages: unavailable"));
        }
        top.append(avatar, topDetails);

        const columns = element("div", "profile-columns");
        const aboutColumn = element("section", "profile-column");
        aboutColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Giới thiệu" : "About me"));
        aboutColumn.appendChild(element("div", "profile-placeholder", user.profile?.bio || (i18n.locale === "vi" ? "Thêm đôi điều về bạn" : "Add a bit about yourself")));
        aboutColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Đang thực hiện" : "What I'm working on"));
        aboutColumn.appendChild(element("div", "profile-placeholder", user.profile?.status || (i18n.locale === "vi" ? "Mô tả việc bạn đang làm" : "Describe what you're working on")));

        const wipColumn = element("section", "profile-column");
        wipColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Dự án đang làm" : "Work In Progress"));
        const firstSharedProject = Array.isArray(sharedProjects) && sharedProjects.length ? sharedProjects[0] : null;
        const wip = firstSharedProject;
        if (wip) {
            const wipLink = element("a", "wip-project");
            wipLink.href = "./project.html?id=" + encodeURIComponent(wip.id);
            const wipImage = element("img");
            wipImage.src = api.thumbnailUrl(wip.id);
            wipImage.alt = wip.title || "Project";
            wipImage.width = 480;
            wipImage.height = 360;
            wipLink.appendChild(wipImage);
            wipLink.appendChild(element("div", "", wip.title || "Untitled project"));
            wipColumn.appendChild(wipLink);
        } else {
            wipColumn.appendChild(element("div", "profile-placeholder", "No shared projects to preview"));
        }

        const activityColumn = element("section", "profile-column");
        activityColumn.appendChild(element("h2", "", i18n.locale === "vi" ? "Hoạt động gần đây" : "What I've been doing"));
        const activityList = element("ul", "activity-list");
        if (Array.isArray(activities) && activities.length) {
            activities.slice(0, 4).forEach(function (item) {
                const li = element("li", "activity-item");
                li.appendChild(element("span", "activity-icon", item.type === "loveproject" ? "♥" : item.type === "favoriteproject" ? "★" : item.type === "followuser" ? "♟" : "▣"));
                const content = element("div");
                const title = item.title || item.message || (item.type ? item.type.replace(/([a-z])([A-Z])/g, "$1 $2") : "Scratch activity");
                content.appendChild(element("div", "", title));
                if (item.datetime) content.appendChild(element("div", "activity-time", relativeDate(item.datetime)));
                li.appendChild(content);
                activityList.appendChild(li);
            });
        } else {
            activityList.appendChild(element("li", "activity-item", "Recent public activity is unavailable from the API."));
        }
        activityColumn.appendChild(activityList);
        columns.append(aboutColumn, wipColumn, activityColumn);
        shell.append(top, columns);
        profile.appendChild(shell);
    }

    function updateCarousel() {
        const first = projects.firstElementChild;
        if (!first) return;
        const style = getComputedStyle(projects);
        const gap = parseFloat(style.columnGap || style.gap) || 0;
        const step = first.getBoundingClientRect().width + gap;
        projects.style.transform = "translateX(" + (-carouselOffset * step) + "px)";
        const visible = Math.max(1, Math.floor(projects.parentElement.clientWidth / step));
        document.getElementById("projects-prev").disabled = carouselOffset <= 0;
        document.getElementById("projects-next").disabled = carouselOffset >= Math.max(0, projectCount - visible);
    }

    function addProjects(items, username) {
        userProjects.classList.add("is-visible");
        projects.replaceChildren();
        projects.style.transform = "translateX(0)";
        carouselOffset = 0;
        projectCount = Array.isArray(items) ? items.length : 0;
        viewAll.href = "./projects.html?user=" + encodeURIComponent(username);
        if (!projectCount) {
            projects.appendChild(element("p", "muted empty-projects", i18n.t("noProjects")));
            return;
        }
        projectHeading.textContent = (i18n.locale === "vi" ? "Dự án đã chia sẻ" : "Shared Projects") + " (" + projectCount + ")";
        items.forEach(function (project) {
            const card = element("article", "project-card");
            const imageLink = element("a", "project-image-link");
            imageLink.href = "./project.html?id=" + encodeURIComponent(project.id);
            const image = element("img", "project-image");
            image.src = api.thumbnailUrl(project.id);
            image.alt = project.title || "Scratch project";
            image.width = 480;
            image.height = 360;
            image.loading = "lazy";
            image.onerror = function () { image.removeAttribute("src"); };
            imageLink.appendChild(image);
            const content = element("div", "project-content");
            content.appendChild(element("h3", "project-title", project.title || "Untitled project"));
            content.appendChild(element("p", "project-author", "by " + (project.author?.username || username)));
            card.append(imageLink, content);
            projects.appendChild(card);
        });
        updateCarousel();
    }

    document.getElementById("projects-prev").addEventListener("click", function () {
        carouselOffset = Math.max(0, carouselOffset - 1);
        updateCarousel();
    });
    document.getElementById("projects-next").addEventListener("click", function () {
        carouselOffset = Math.min(Math.max(0, projectCount - 1), carouselOffset + 1);
        updateCarousel();
    });
    window.addEventListener("resize", updateCarousel);

    async function search(username) {
        const clean = username.trim();
        if (!clean) return input.focus();
        status.textContent = i18n.t("loading");
        status.className = "status loading";
        if (window.ScratchProfileComments) window.ScratchProfileComments.reset();
        profile.replaceChildren();
        projects.replaceChildren();
        userProjects.classList.remove("is-visible");
        form.querySelector("button").disabled = true;
        try {
            const result = await window.ScratchData.fetchUser(clean);
            const user = result.user;
            let items = [];
            let activities = [];
            let messageCount = null;
            try { items = await api.getProjects(user.username, 25); } catch (error) {}
            try { activities = await api.getActivity(user.username); } catch (error) {}
            try {
                const messageData = await api.getMessageCount(user.username);
                const count = typeof messageData === "number" ? messageData : Number(messageData?.count);
                if (Number.isFinite(count) && count >= 0) messageCount = count;
            } catch (error) {}
            addProfile(user, items, activities, messageCount);
            if (window.ScratchProfileComments) window.ScratchProfileComments.load(user.username);
            status.textContent = "";
            status.className = "status";
            history.replaceState(null, "", "?username=" + encodeURIComponent(user.username));
            addProjects(items, user.username);
        } catch (error) {
            status.textContent = errorMessage(error);
            status.className = "status error";
        } finally {
            form.querySelector("button").disabled = false;
        }
    }

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        search(input.value);
    });
    const queryParams = new URLSearchParams(window.location.search);
    const initial = queryParams.get("username") || queryParams.get("user") || queryParams.get("users");
    if (initial) { input.value = initial; search(initial); }
})();
