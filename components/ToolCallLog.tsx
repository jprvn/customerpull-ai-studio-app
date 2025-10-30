
import React from 'react';
import { ToolCall } from '../types';
import { CheckCircleIcon, LoaderIcon, AlertCircleIcon, WrenchIcon } from './icons';

interface ToolCallLogProps {
    calls: ToolCall[];
}

const StatusIcon: React.FC<{ status: 'pending' | 'success' | 'error' }> = ({ status }) => {
    switch (status) {
        case 'pending':
            return <LoaderIcon className="w-4 h-4 text-yellow-400 animate-spin" />;
        case 'success':
            return <CheckCircleIcon className="w-4 h-4 text-green-400" />;
        case 'error':
            return <AlertCircleIcon className="w-4 h-4 text-red-400" />;
    }
};

export const ToolCallLog: React.FC<ToolCallLogProps> = ({ calls }) => {
    return (
        <div className="h-40 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
            {calls.length === 0 && <p className="text-sm text-gray-500 text-center pt-4">Tool calls will be logged here...</p>}
            {calls.slice().reverse().map((call, index) => (
                <div key={index} className="bg-gray-700/50 p-2 rounded-md text-xs">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <WrenchIcon className="w-4 h-4 text-cyan-400" />
                            <span className="font-mono font-semibold text-white">{call.name}</span>
                        </div>
                        <StatusIcon status={call.status} />
                    </div>
                    <pre className="text-gray-400 mt-1 text-[10px] bg-gray-900 p-1 rounded overflow-x-auto">
                        {JSON.stringify(call.args, null, 2)}
                    </pre>
                </div>
            ))}
        </div>
    );
};
