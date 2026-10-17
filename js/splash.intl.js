(function (global) {
    "use strict";

    const messages = {
        en: {
            title: "Scratch Explorer",
            subtitle: "Explore public Scratch profiles and projects.",
            searchLabel: "Scratch username",
            searchPlaceholder: "Enter a Scratch username",
            searchButton: "Find user",
            loading: "Loading Scratch data…",
            projects: "Shared projects",
            noProjects: "This user has no public projects to show.",
            joined: "Joined",
            location: "Location",
            bio: "About me",
            status: "What I'm working on",
            openProfile: "Open Scratch profile",
            openProject: "View project",
            empty: "Search for a Scratch username to get started.",
            notFound: "That Scratch user could not be found.",
            rateLimit: "Scratch API rate limit reached. Please wait a little and try again.",
            error: "Could not load Scratch data. Please try again.",
            views: "views",
            loves: "loves",
            favorites: "favorites"
        },
        vi: {
            title: "Khám phá Scratch",
            subtitle: "Tìm hồ sơ và dự án Scratch công khai.",
            searchLabel: "Tên người dùng Scratch",
            searchPlaceholder: "Nhập tên người dùng Scratch",
            searchButton: "Tìm người dùng",
            loading: "Đang tải dữ liệu Scratch…",
            projects: "Dự án đã chia sẻ",
            noProjects: "Người dùng này chưa có dự án công khai.",
            joined: "Tham gia",
            location: "Vị trí",
            bio: "Giới thiệu",
            status: "Đang làm gì",
            openProfile: "Mở hồ sơ Scratch",
            openProject: "Xem dự án",
            empty: "Nhập tên người dùng Scratch để bắt đầu.",
            notFound: "Không tìm thấy người dùng Scratch này.",
            rateLimit: "Scratch API đang giới hạn yêu cầu. Hãy đợi một chút rồi thử lại.",
            error: "Không tải được dữ liệu Scratch. Hãy thử lại.",
            views: "lượt xem",
            loves: "lượt thích",
            favorites: "yêu thích"
        }
    };

    const locale = (navigator.language || "en").toLowerCase().startsWith("vi") ? "vi" : "en";

    global.ScratchI18n = {
        locale: locale,
        t: function (key) {
            return (messages[locale] && messages[locale][key]) || messages.en[key] || key;
        }
    };
})(window);
