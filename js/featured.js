(function () {
    "use strict";

    const root = document.getElementById("featured-sections");
    if (!root) return;

    function create(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function absoluteUrl(value) {
        if (!value) return "";
        return value.startsWith("//") ? "https:" + value : value;
    }

    function renderSection(title, items, kind, studioId) {
        if (!Array.isArray(items) || items.length === 0) return;

        const section = create("section", "featured-section");
        const header = create("div", "featured-header");
        header.appendChild(create("h2", "", title));

        if (studioId) {
            const visit = create("a", "featured-visit", "Visit the studio");
            visit.href = "./studio.html?id=" + encodeURIComponent(studioId);
            header.appendChild(visit);
        } else {
            header.appendChild(create("span", "featured-source", ""));
        }

        const body = create("div", "featured-body");
        const previous = create("button", "featured-arrow");
        const previousIcon = create("img");
        previousIcon.src = "./assets/prev_ui-dark-gray.svg";
        previousIcon.alt = "";
        previous.type = "button";
        previous.setAttribute("aria-label", "Scroll " + title + " backward");
        const viewport = create("div", "featured-viewport");
        const track = create("div", "featured-track");
        const next = create("button", "featured-arrow");
        const nextIcon = create("img");
        nextIcon.src = "./assets/next_ui-dark-gray.svg";
        nextIcon.alt = "";
        next.type = "button";
        next.setAttribute("aria-label", "Scroll " + title + " forward");
        previous.appendChild(previousIcon);
        next.appendChild(nextIcon);

        items.forEach(function (item) {
            const card = create("a", "featured-card");
            const isStudio = kind === "studio";
            const destination = isStudio
                ? "./studio.html?id=" + encodeURIComponent(item.id)
                : "./project.html?id=" + encodeURIComponent(item.id);
            card.href = destination;

            const media = create("span", "featured-media");
            const image = create("img", "featured-thumbnail");
            image.width = 480;
            image.height = 360;
            const fallbackThumbnail = item.type === "gallery"
                ? "https://uploads.scratch.mit.edu/galleries/thumbnails/" + encodeURIComponent(item.id) + ".png"
                : "https://uploads.scratch.mit.edu/projects/thumbnails/" + encodeURIComponent(item.id) + ".png";
            image.src = absoluteUrl(item.thumbnail_url) || fallbackThumbnail;
            image.alt = item.title || title;
            image.loading = "lazy";
            image.onerror = function () {
                if (image.dataset.fallbackApplied !== "true" && image.src !== fallbackThumbnail) {
                    image.dataset.fallbackApplied = "true";
                    image.src = fallbackThumbnail;
                    return;
                }
                image.removeAttribute("src");
                image.alt = "Thumbnail unavailable";
                media.classList.add("thumbnail-unavailable");
            };
            media.appendChild(image);
            card.appendChild(media);
            card.appendChild(create("span", "featured-title", item.title || "Untitled"));
            if (item.creator) card.appendChild(create("span", "featured-creator", item.creator));
            track.appendChild(card);
        });

        viewport.appendChild(track);
        body.append(previous, viewport, next);
        section.append(header, body);
        root.appendChild(section);

        function updateButtons() {
            previous.disabled = track.scrollLeft <= 2;
            next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
        }

        previous.addEventListener("click", function () {
            const distance = Math.max(300, track.clientWidth * 0.8);
            if (window.ScratchCarouselMotion) window.ScratchCarouselMotion.scrollBy(track, -distance);
            else track.scrollBy({ left: -distance, behavior: "smooth" });
        });
        next.addEventListener("click", function () {
            const distance = Math.max(300, track.clientWidth * 0.8);
            if (window.ScratchCarouselMotion) window.ScratchCarouselMotion.scrollBy(track, distance);
            else track.scrollBy({ left: distance, behavior: "smooth" });
        });
        track.addEventListener("scroll", updateButtons, { passive: true });
        window.addEventListener("resize", updateButtons);
        requestAnimationFrame(updateButtons);
    }

    async function load() {
        try {
            const response = await fetch("/api/featured", {
                headers: { "Accept": "application/json" }
            });
            if (!response.ok) throw new Error("HTTP_" + response.status);
            const data = await response.json();

            root.replaceChildren();

            renderSection("Featured Projects", data.community_featured_projects, "project");
            renderSection("Featured Studios", data.community_featured_studios, "studio");

            const studioProjects = Array.isArray(data.scratch_design_studio) ? data.scratch_design_studio : [];
            const galleryTitle = studioProjects.find(function (item) { return item.gallery_title; });
            const studioId = (studioProjects.find(function (item) { return item.gallery_id; }) || {}).gallery_id;
            renderSection(
                "Scratch Design Studio" + (galleryTitle && galleryTitle.gallery_title ? " - " + galleryTitle.gallery_title : ""),
                studioProjects,
                "project",
                studioId
            );

            if (!root.children.length) {
                root.appendChild(create("p", "featured-error", "No featured content is available right now."));
            }
        } catch (error) {
            root.replaceChildren(create("p", "featured-error", "Featured content is temporarily unavailable."));
        }
    }

    load();
})();
