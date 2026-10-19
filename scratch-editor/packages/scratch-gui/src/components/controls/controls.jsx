import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, useIntl} from 'react-intl';

import GreenFlag from '../green-flag/green-flag.jsx';
import StopAll from '../stop-all/stop-all.jsx';
import TurboMode from '../turbo-mode/turbo-mode.jsx';

import styles from './controls.css';

const messages = defineMessages({
    goTitle: {
        id: 'gui.controls.go',
        defaultMessage: 'Go',
        description: 'Green flag button title'
    },
    stopTitle: {
        id: 'gui.controls.stop',
        defaultMessage: 'Stop',
        description: 'Stop button title'
    },
    pauseTitle: {
        id: 'gui.controls.pauseProject',
        defaultMessage: 'Pause project',
        description: 'Button to pause scripts'
    },
    resumeTitle: {
        id: 'gui.controls.resumeProject',
        defaultMessage: 'Resume project',
        description: 'Button to resume scripts'
    },
    muteTitle: {
        id: 'gui.controls.muteSounds',
        defaultMessage: 'Mute sounds',
        description: 'Button to mute project audio'
    },
    unmuteTitle: {
        id: 'gui.controls.unmuteSounds',
        defaultMessage: 'Unmute sounds',
        description: 'Button to restore project audio'
    }
});

const Controls = function (props) {
    const {
        active,
        className,
        onGreenFlagClick,
        onStopAllClick,
        onPauseClick,
        onMuteClick,
        isPaused,
        isMuted,
        turbo,
        isFullScreen,
        ...componentProps
    } = props;
    const intl = useIntl();
    const pauseTitle = intl.formatMessage(isPaused ? messages.resumeTitle : messages.pauseTitle);
    const muteTitle = intl.formatMessage(isMuted ? messages.unmuteTitle : messages.muteTitle);

    return (
        <div
            className={classNames(styles.controlsContainer, className)}
            {...componentProps}
        >
            <GreenFlag
                active={active}
                title={intl.formatMessage(messages.goTitle)}
                onClick={onGreenFlagClick}
                isFullScreen={isFullScreen}
            />
            <button
                type="button"
                className={styles.extraControlButton}
                onClick={onPauseClick}
                title={pauseTitle}
                aria-label={pauseTitle}
                aria-pressed={isPaused}
                data-focusable={isFullScreen || null}
            >
                {isPaused ? (
                    <svg className={styles.pauseIcon} viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M7 3.5 21 12 7 20.5z" />
                    </svg>
                ) : (
                    <svg className={styles.pauseIcon} viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                    </svg>
                )}
            </button>
            <StopAll
                active={active}
                title={intl.formatMessage(messages.stopTitle)}
                onClick={onStopAllClick}
                isFullScreen={isFullScreen}
            />
            <button
                type="button"
                className={classNames(styles.extraControlButton, styles.muteControlButton, {
                    [styles.muted]: isMuted
                })}
                onClick={onMuteClick}
                title={muteTitle}
                aria-label={muteTitle}
                aria-pressed={isMuted}
                data-focusable={isFullScreen || null}
            >
                <svg className={styles.muteIcon} viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 9v6h4l5 4V5L7 9H3z" />
                    {isMuted ? (
                        <path className={styles.muteSlash} d="m16 9 5 6m0-6-5 6" />
                    ) : (
                        <path className={styles.soundWaves} d="M15 9a4 4 0 0 1 0 6m2-9a7 7 0 0 1 0 12" />
                    )}
                </svg>
            </button>
            {turbo ? (
                <TurboMode />
            ) : null}
        </div>
    );
};

Controls.propTypes = {
    isFullScreen: PropTypes.bool,
    active: PropTypes.bool,
    className: PropTypes.string,
    onGreenFlagClick: PropTypes.func.isRequired,
    onStopAllClick: PropTypes.func.isRequired,
    onPauseClick: PropTypes.func.isRequired,
    onMuteClick: PropTypes.func.isRequired,
    isPaused: PropTypes.bool,
    isMuted: PropTypes.bool,
    turbo: PropTypes.bool
};

Controls.defaultProps = {
    active: false,
    isPaused: false,
    isMuted: false,
    turbo: false
};

export default Controls;
