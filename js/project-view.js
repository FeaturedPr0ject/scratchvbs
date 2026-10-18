(function () {
    "use strict";

    const api = window.ScratchAPI;
    const params = new URLSearchParams(window.location.search);
    const defaultProjectId = "1391552209";
    const projectId = String(params.get("id") || defaultProjectId).trim();
    const idIsValid = /^\d{1,20}$/.test(projectId);

    const title = document.getElementById("project-title");
    const author = document.getElementById("project-author");
    const authorAvatar = document.getElementById("author-avatar");
    const iframe = document.getElementById("project-embed");
    const instructions = document.getElementById("project-instructions");
    const description = document.getElementById("project-description");
    const status = document.getElementById("project-status");
    const utilityStatus = document.getElementById("utility-status");

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function formatCount(value) {
        const number = Number(value);
        return Number.isFinite(number) && number >= 0 ? Math.floor(number).toLocaleString() : "0";
    }

    function formatDate(value) {
        if (!value) return "";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "";
        return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    }

    function setDefaultAvatar() {
        authorAvatar.alt = "Default Scratch avatar";
        authorAvatar.src = "https://uploads.scratch.mit.edu/get_image/user/default_90x90.png";
        authorAvatar.onerror = function () {
            authorAvatar.onerror = null;
            authorAvatar.hidden = true;
        };
    }

    async function loadAuthorAvatar(username) {
        authorAvatar.hidden = false;
        authorAvatar.alt = username + " Scratch avatar";

        try {
            const user = await api.getUser(username);
            const images = user && user.profile && user.profile.images;
            const avatar = images && (images["60x60"] || images["90x90"] || images["55x55"] || images["32x32"]);

            if (typeof avatar === "string" && avatar) {
                authorAvatar.onerror = function () {
                    authorAvatar.onerror = null;
                    setDefaultAvatar();
                };
                authorAvatar.src = avatar;
                return;
            }
        } catch (error) {}

        setDefaultAvatar();
    }

    function setProjectLinks(id) {
        const projectUrl = "./project.html?id=" + encodeURIComponent(id);
        document.getElementById("project-remix").href = "#utility-status";
        document.getElementById("project-editor").href = "#player-frame";
        document.getElementById("project-report").href = "#utility-status";
        document.getElementById("project-add-studio").href = "#utility-status";
        iframe.src = "https://scratch.mit.edu/projects/" + encodeURIComponent(id) + "/embed";
        iframe.title = "Scratch project player";
        document.getElementById("copy-project-link").dataset.projectUrl = new URL(projectUrl, window.location.href).href;
        setDefaultAvatar();
    }

    function showLocalActionMessage(message, shouldScrollToPlayer) {
        if (utilityStatus) utilityStatus.textContent = message;
        if (shouldScrollToPlayer) {
            const frame = document.getElementById("player-frame");
            if (frame) frame.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    }

    [
        ["project-remix", "Remixing requires Scratch's editor. This Explorer page has stayed open.", false],
        ["project-editor", "The embedded project player is shown here. Full block editing is not available inside the player.", true],
        ["project-report", "Reporting is handled by Scratch. Explorer did not submit a report or leave this page.", false],
        ["project-add-studio", "Adding a project to a studio requires Scratch account permissions. No change was made, and this page stayed open.", false]
    ].forEach(function (action) {
        const link = document.getElementById(action[0]);
        if (!link) return;
        link.addEventListener("click", function (event) {
            event.preventDefault();
            showLocalActionMessage(action[1], action[2]);
        });
    });

    function showMetadataUnavailable(message) {
        status.textContent = message;
        status.className = "detail-empty";
        title.textContent = "Scratch project " + projectId;
        instructions.textContent = "Project instructions could not be loaded. You can still try the embedded project below.";
        description.textContent = "Project notes and credits could not be loaded.";
    }

    async function loadProject() {
        if (!idIsValid) {
            status.textContent = "Invalid project ID. Open a Scratch project link to view it here.";
            status.className = "detail-empty";
            title.textContent = "Project unavailable";
            instructions.textContent = "The project ID must contain only numbers.";
            description.textContent = "";
            iframe.src = "about:blank";
            return;
        }

        setProjectLinks(projectId);
        document.title = "Scratch Project " + projectId + " | Scratch Explorer";

        try {
            const project = await api.getProject(projectId);
            if (!project || String(project.id) !== projectId) {
                showMetadataUnavailable("Scratch returned an unexpected project response.");
                return;
            }

            const projectTitle = String(project.title || "Untitled project");
            title.textContent = projectTitle;
            document.title = projectTitle + " | Scratch Explorer";

            if (project.author && project.author.username) {
                const username = String(project.author.username);
                author.textContent = username;
                author.href = "./users.html?username=" + encodeURIComponent(username);
                loadAuthorAvatar(username);
            } else {
                author.textContent = "Unknown Scratch user";
                author.removeAttribute("href");
                setDefaultAvatar();
            }

            const instructionText = typeof project.instructions === "string" ? project.instructions.trim() : "";
            const descriptionText = typeof project.description === "string" ? project.description.trim() : "";
            instructions.textContent = instructionText || "No instructions provided for this project.";
            instructions.classList.toggle("detail-empty", !instructionText);
            description.textContent = descriptionText || "No notes or credits provided for this project.";
            description.classList.toggle("detail-empty", !descriptionText);

            const stats = project.stats && typeof project.stats === "object" ? project.stats : {};
            setText("stat-loves", formatCount(stats.loves));
            setText("stat-favorites", formatCount(stats.favorites));
            setText("stat-remixes", formatCount(stats.remixes));
            setText("stat-views", formatCount(stats.views));
            setText("project-shared", project.history && project.history.shared ? formatDate(project.history.shared) : "");

            status.textContent = "";
            status.hidden = true;
        } catch (error) {
            showMetadataUnavailable(
                error.message === "NOT_FOUND" || error.message === "HTTP_404"
                    ? "This Scratch project could not be found or is not public."
                    : "Project details are temporarily unavailable. The embedded player may still work."
            );
        }
    }

    document.getElementById("copy-project-link").addEventListener("click", async function () {
        const currentUrl = document.getElementById("copy-project-link").dataset.projectUrl || window.location.href;
        try {
            await navigator.clipboard.writeText(currentUrl);
            utilityStatus.textContent = "Project link copied.";
        } catch (error) {
            utilityStatus.textContent = "Copy unavailable here. Copy the page URL from your browser address bar.";
        }
    });

    loadProject();
})();
