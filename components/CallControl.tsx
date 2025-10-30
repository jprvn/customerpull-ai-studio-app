
import React from 'react';
import { CallStatus } from '../types';
import { PhoneIcon, PhoneOffIcon, LoaderIcon, AlertCircleIcon } from './icons';

interface CallControlProps {
    status: CallStatus;
    onStart: () => void;
    onStop: () => void;
}

export const CallControl: React.FC<CallControlProps> = ({ status, onStart, onStop }) => {
    const getStatusIndicator = () => {
        switch (status) {
            case CallStatus.IDLE:
                return <span className="flex items-center text-gray-400"><PhoneIcon className="w-4 h-4 mr-2" />Ready to Call</span>;
            case CallStatus.CONNECTING:
                return <span className="flex items-center text-yellow-400 animate-pulse"><LoaderIcon className="w-4 h-4 mr-2 animate-spin" />Connecting...</span>;
            case CallStatus.ACTIVE:
                return <span className="flex items-center text-green-400"><div className="w-3 h-3 rounded-full bg-green-500 mr-2 animate-pulse"></div>Active</span>;
            case CallStatus.ENDED:
                return <span className="flex items-center text-gray-400"><PhoneOffIcon className="w-4 h-4 mr-2" />Call Ended</span>;
            case CallStatus.ERROR:
                return <span className="flex items-center text-red-400"><AlertCircleIcon className="w-4 h-4 mr-2" />Error</span>;
        }
    };

    return (
        <div className="flex items-center space-x-4">
            <div className="text-sm font-medium p-2 rounded-lg bg-gray-700/50">
                {getStatusIndicator()}
            </div>
            {status === CallStatus.ACTIVE || status === CallStatus.CONNECTING ? (
                <button
                    onClick={onStop}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors flex items-center"
                    disabled={status === CallStatus.CONNECTING}
                >
                    <PhoneOffIcon className="w-5 h-5 mr-2" />
                    End Call
                </button>
            ) : (
                <button
                    onClick={onStart}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center"
                >
                    <PhoneIcon className="w-5 h-5 mr-2" />
                    Start Call
                </button>
            )}
        </div>
    );
};
