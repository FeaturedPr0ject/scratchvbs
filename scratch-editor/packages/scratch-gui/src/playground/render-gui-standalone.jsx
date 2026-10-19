import {EditorState, createStandaloneRoot, setAppElement} from '../index-standalone';
import HashParserHOC from '../lib/hash-parser-hoc.jsx';
import {PLATFORM} from '../lib/platform.js';

import log from '../lib/log.js';

const onClickLogo = () => {
    window.location = 'https://scratch.mit.edu';
};

const handleSeeProjectPage = () => {
    const match = window.location.hash.match(/#(\d+)/);
    const projectId = match && match[1];

    if (!projectId || projectId === '0') {
        window.location.href = 'https://scratch-model-realtime.vercel.app/';
        return;
    }

    if (window.parent !== window) {
        window.parent.postMessage({
            type: 'scratch-navigate-to-project',
            projectId
        }, '*');
        return;
    }

    window.location.href = 'https://scratch-model-realtime.vercel.app/project.html?id=' +
        encodeURIComponent(projectId);
};

const handleMyStuffPage = () => {
    const queryParams = new URLSearchParams(window.location.search);
    const username = String(queryParams.get('username') || '').trim();
    const validUsername = /^[a-zA-Z0-9_-]{1,30}$/.test(username) ? username : '';

    if (window.parent !== window) {
        window.parent.postMessage({
            type: 'scratch-navigate-to-my-stuff',
            username: validUsername
        }, '*');
        return;
    }

    const userQuery = validUsername ? '?user=' + encodeURIComponent(validUsername) : '';
    window.location.href = 'https://scratch-model-realtime.vercel.app/my-stuff.html' + userQuery;
};

const handleTelemetryModalCancel = () => {
    log('User canceled telemetry modal');
};

const handleTelemetryModalOptIn = () => {
    log('User opted into telemetry');
};

const handleTelemetryModalOptOut = () => {
    log('User opted out of telemetry');
};

/*
 * Render the GUI playground. This is a separate function because importing anything
 * that instantiates the VM causes unsupported browsers to crash
 * {object} appTarget - the DOM element to render to
 */
export default appTarget => {
    setAppElement(appTarget);

    // TODO a hack for testing the backpack, allow backpack host to be set by url param
    const backpackHostMatches = window.location.href.match(/[?&]backpack_host=([^&]*)&?/);
    const backpackHost = backpackHostMatches ? backpackHostMatches[1] : null;

    const scratchDesktopMatches = window.location.href.match(/[?&]isScratchDesktop=([^&]+)/);
    let simulateScratchDesktop;
    if (scratchDesktopMatches) {
        try {
            // parse 'true' into `true`, 'false' into `false`, etc.
            simulateScratchDesktop = JSON.parse(scratchDesktopMatches[1]);
        } catch {
            // it's not JSON so just use the string
            // note that a typo like "falsy" will be treated as true
            simulateScratchDesktop = scratchDesktopMatches[1];
        }
    }

    if (process.env.NODE_ENV === 'production' && typeof window === 'object') {
        // Warn before navigating away
        window.onbeforeunload = () => true;
    }

    const queryParams = new URLSearchParams(window.location.search);
    const requestedTitle = String(queryParams.get('title') || '').trim();
    const requestedUsername = String(queryParams.get('username') || '').trim();
    const requestedAvatarUrl = String(queryParams.get('avatarUrl') || '').trim();
    const projectTitle = requestedTitle ? requestedTitle.slice(0, 100) : undefined;
    const username = /^[a-zA-Z0-9_-]{1,30}$/.test(requestedUsername) ? requestedUsername : undefined;
    let avatarUrl;

    try {
        const parsedAvatarUrl = new URL(requestedAvatarUrl);
        if (
            parsedAvatarUrl.protocol === 'https:' &&
            parsedAvatarUrl.hostname === 'uploads.scratch.mit.edu'
        ) {
            avatarUrl = parsedAvatarUrl.href;
        }
    } catch (error) {}

    const state = new EditorState({
        showTelemetryModal: simulateScratchDesktop
    });
    const gui = createStandaloneRoot(state, appTarget, {
        wrappers: [HashParserHOC]
    });

    // important: this is checking whether `simulateScratchDesktop` is truthy, not just defined!
    if (simulateScratchDesktop) {
        gui.render({
            canEditTitle: true,
            platform: PLATFORM.DESKTOP,
            showTelemetryModal: true,
            canSave: false,
            onTelemetryModalCancel: handleTelemetryModalCancel,
            onTelemetryModalOptIn: handleTelemetryModalOptIn,
            onTelemetryModalOptOut: handleTelemetryModalOptOut
        });
    } else {
        gui.render({
            canEditTitle: true,
            projectTitle,
            username,
            avatarUrl,
            backpackVisible: true,
            showComingSoon: true,
            enableCommunity: true,
            backpackHost,
            canSave: false,
            onClickLogo,
            onClickMyStuff: handleMyStuffPage,
            onSeeCommunity: handleSeeProjectPage
        });
    }
};
