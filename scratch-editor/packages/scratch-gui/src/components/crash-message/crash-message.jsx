import PropTypes from 'prop-types';
import React from 'react';
import Box from '../box/box.jsx';
import {FormattedMessage} from 'react-intl';

import styles from './crash-message.css';
import reloadIcon from './reload.svg';

const CrashMessage = props => (
    <div className={styles.crashWrapper}>
        <Box className={styles.body}>
            <img
                className={styles.reloadIcon}
                src={reloadIcon}
            />
            <h2>
                <FormattedMessage
                    defaultMessage="Oops! Something went wrong."
                    description="Crash Message title"
                    id="gui.crashMessage.label"
                />
            </h2>
            <p>
                <FormattedMessage
                    defaultMessage={'We are so sorry, but it looks like Scratch has crashed. This bug has been' +
                        ' automatically reported to the Scratch Team. Please refresh your page to try' +
                        ' again.'}
                    description="Message to inform the user that page has crashed."
                    id="gui.crashMessage.description"
                />
            </p>
            {props.eventId && (
                <p>
                    <FormattedMessage
                        defaultMessage="Your error was logged with id {errorId}"
                        description="Message to inform the user that page has crashed."
                        id="gui.crashMessage.errorNumber"
                        values={{
                            errorId: props.eventId
                        }}
                    />
                </p>
            )}
            {(props.errorMessage || props.errorStack || props.componentStack) && (
                <details style={{margin: '18px auto 0', maxWidth: '760px', textAlign: 'left', color: '#fff'}}>
                    <summary style={{cursor: 'pointer', fontWeight: 700, marginBottom: '8px'}}>
                        Technical details (for debugging)
                    </summary>
                    <pre style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: '260px', overflow: 'auto', fontSize: '12px', lineHeight: 1.45, padding: '12px', border: '1px solid #ffffff66', borderRadius: '6px', background: '#1765c466'}}>
{[props.errorMessage ? 'Error: ' + props.errorMessage : '', props.errorStack || '', props.componentStack ? 'Component stack:\\n' + props.componentStack : ''].filter(Boolean).join('\\n\\n')}
                    </pre>
                </details>
            )}
            <button
                className={styles.reloadButton}
                onClick={props.onReload}
            >
                <FormattedMessage
                    defaultMessage="Reload"
                    description="Button to reload the page when page crashes"
                    id="gui.crashMessage.reload"
                />
            </button>
        </Box>
    </div>
);

CrashMessage.propTypes = {
    eventId: PropTypes.string,
    errorMessage: PropTypes.string,
    errorStack: PropTypes.string,
    componentStack: PropTypes.string,
    onReload: PropTypes.func.isRequired
};

export default CrashMessage;
