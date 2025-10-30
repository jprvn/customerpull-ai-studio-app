
import React from 'react';
import { TranscriptEntry } from '../types';
import { UserIcon, BotIcon } from './icons';

interface TranscriptProps {
    entries: TranscriptEntry[];
}

export const Transcript: React.FC<TranscriptProps> = ({ entries }) => {
    return (
        <div className="space-y-6">
            {entries.map((entry, index) => (
                <div key={index} className="space-y-4">
                    {entry.assistant && (
                        <div className="flex items-start space-x-3">
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-cyan-500 flex items-center justify-center">
                                <BotIcon className="w-5 h-5 text-white" />
                            </div>
                            <div className="bg-gray-700 rounded-lg p-3 max-w-[80%]">
                                <p className="text-sm text-gray-200">{entry.assistant}</p>
                            </div>
                        </div>
                    )}
                    {entry.user && (
                        <div className="flex items-start justify-end space-x-3">
                            <div className="bg-blue-600 rounded-lg p-3 max-w-[80%]">
                                <p className="text-sm text-white">{entry.user}</p>
                            </div>
                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center">
                                <UserIcon className="w-5 h-5 text-white" />
                            </div>
                        </div>
                    )}
                </div>
            ))}
             {entries.length === 0 && (
                <div className="text-center text-gray-500 pt-10">
                    <p>Call transcript will appear here...</p>
                </div>
            )}
        </div>
    );
};
