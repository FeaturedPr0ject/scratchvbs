import bindAll from 'lodash.bindall';
import PropTypes from 'prop-types';
import React from 'react';
import VM from '@scratch/scratch-vm';
import {connect} from 'react-redux';

import ControlsComponent from '../components/controls/controls.jsx';

class Controls extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            isPaused: false,
            isMuted: false
        };
        this.previousVolume = 1;
        bindAll(this, [
            'handleGreenFlagClick',
            'handleStopAllClick',
            'handlePauseClick',
            'handleMuteClick'
        ]);
    }
    handleGreenFlagClick (e) {
        e.preventDefault();
        if (e.shiftKey) {
            this.props.vm.setTurboMode(!this.props.turbo);
        } else {
            if (!this.props.isStarted || !this.props.vm.runtime._steppingInterval) {
                this.props.vm.start();
            }
            if (this.state.isPaused) {
                this.setState({isPaused: false});
            }
            this.props.vm.greenFlag();
        }
    }
    handleStopAllClick (e) {
        e.preventDefault();
        if (this.state.isPaused) {
            this.props.vm.start();
            this.setState({isPaused: false});
        }
        this.props.vm.stopAll();
    }
    handlePauseClick (e) {
        e.preventDefault();
        const runtime = this.props.vm.runtime;
        if (!runtime) return;

        if (this.state.isPaused) {
            runtime.start();
            this.setState({isPaused: false});
            return;
        }

        if (runtime._steppingInterval) {
            clearInterval(runtime._steppingInterval);
            runtime._steppingInterval = null;
        }
        this.setState({isPaused: true});
    }
    handleMuteClick (e) {
        e.preventDefault();
        const runtime = this.props.vm.runtime;
        const audioEngine = runtime && runtime.audioEngine;
        const gain = audioEngine && audioEngine.inputNode && audioEngine.inputNode.gain;
        if (!gain) return;

        if (this.state.isMuted) {
            gain.value = this.previousVolume;
            this.setState({isMuted: false});
            return;
        }

        this.previousVolume = gain.value;
        gain.value = 0;
        this.setState({isMuted: true});
    }
    render () {
        const {
            vm,
            isStarted,
            projectRunning,
            turbo,
            isFullScreen,
            ...props
        } = this.props;
        return (
            <ControlsComponent
                {...props}
                active={projectRunning}
                turbo={turbo}
                isPaused={this.state.isPaused}
                isMuted={this.state.isMuted}
                onGreenFlagClick={this.handleGreenFlagClick}
                onStopAllClick={this.handleStopAllClick}
                onPauseClick={this.handlePauseClick}
                onMuteClick={this.handleMuteClick}
                isFullScreen={isFullScreen}
            />
        );
    }
}

Controls.propTypes = {
    isFullScreen: PropTypes.bool,
    isStarted: PropTypes.bool.isRequired,
    projectRunning: PropTypes.bool.isRequired,
    turbo: PropTypes.bool.isRequired,
    vm: PropTypes.instanceOf(VM)
};

const mapStateToProps = state => ({
    isStarted: state.scratchGui.vmStatus.running,
    projectRunning: state.scratchGui.vmStatus.running,
    turbo: state.scratchGui.vmStatus.turbo
});
const mapDispatchToProps = () => ({});

export default connect(mapStateToProps, mapDispatchToProps)(Controls);
