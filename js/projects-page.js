(function () {
    "use strict";

    const api = window.ScratchAPI;
    const status = document.getElementById("status");
    const heading = document.getElementById("page-heading");
    const avatar = document.getElementById("user-avatar");
    const projectsHeading = document.getElementById("projects-heading");
    const profileLink = document.getElementById("profile-link");
    const grid = document.getElementById("project-grid");
    const params = new URLSearchParams(window.location.search);
    const username = String(params.get("user") || "").trim();

    function node(tag, className, text) {
        const item = document.createElement(tag);
        if (className) item.className = className;
        if (text !== undefined) item.textContent = text;
        return item;
    }

    function showError(message) {
        status.textContent = message;
        status.className = "status error";
    }

    async function load() {
        if (!/^[a-zA-Z0-9_-]{1,30}$/.test(username)) {
            showError("Enter a valid Scratch username in the URL, such as ?user=ConeUi.");
            return;
        }

        status.textContent = "Loading Scratch projects…";

        try {
            const result = await window.ScratchData.fetchUser(username);
            const user = result.user;
            avatar.src = user.profile?.images?.["90x90"] || api.avatarUrl(user.username, 90);
            avatar.alt = user.username + " avatar";
            avatar.onerror = function () {
                avatar.onerror = null;
                avatar.src = "https://scratch.mit.edu/images/avatars/default.png";
            };

            const userLink = node("a", "", user.username);
            userLink.href = api.profileUrl(user.username);
            userLink.target = "_blank";
            userLink.rel = "noopener noreferrer";
            heading.replaceChildren(userLink, document.createTextNode(" » Shared Projects"));
            document.title = user.username + " » Shared Projects";
            profileLink.href = api.profileUrl(user.username);

            const items = await api.getProjects(user.username, 25);
            grid.replaceChildren();

            if (!Array.isArray(items) || items.length === 0) {
                status.textContent = "This user has no public shared projects.";
                projectsHeading.textContent = "Shared Projects (0)";
                return;
            }

            projectsHeading.textContent = "Shared Projects (" + items.length + ")";
            items.forEach(function (project) {
                const card = node("a", "project-card");
                card.href = "./project.html?id=" + encodeURIComponent(project.id);

                const image = node("img", "project-image");
                image.src = api.thumbnailUrl(project.id);
                image.alt = project.title || "Scratch project";
                image.width = 480;
                image.height = 360;
                image.loading = "lazy";
                image.onerror = function () {
                    image.removeAttribute("src");
                };

                const imageFrame = node("span", "project-image-frame");
                imageFrame.appendChild(image);
                card.appendChild(imageFrame);
                card.appendChild(node("span", "project-title", project.title || "Untitled project"));
                card.appendChild(node("span", "project-author", "by " + (project.author?.username || user.username)));
                grid.appendChild(card);
            });

            status.textContent = "";
        } catch (error) {
            showError(error.message === "NOT_FOUND" || error.message === "HTTP_404"
                ? "Scratch user not found."
                : "Could not load this user's shared projects. Please try again.");
        }
    }

    load();
})();
