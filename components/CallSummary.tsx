import React from 'react';
import { CallSlots } from '../types';
import { DownloadIcon, CalendarClockIcon } from './icons';

interface CallSummaryProps {
    slots: CallSlots;
    onExport: () => void;
}

const SummaryItem: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
    <div>
        <dt className="text-sm font-medium text-gray-400">{label}</dt>
        <dd className="mt-1 text-sm text-white">{value || <span className="text-gray-500">...</span>}</dd>
    </div>
);

export const CallSummary: React.FC<CallSummaryProps> = ({ slots, onExport }) => {
    return (
        <>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-6">
                <SummaryItem label="Full Name" value={slots.callerIdentity?.full_name} />
                <SummaryItem label="Phone Number" value={slots.callerIdentity?.phone} />
                <SummaryItem label="Email" value={slots.callerIdentity?.email} />
                <SummaryItem label="Company" value={slots.callerIdentity?.company} />
                <SummaryItem label="Intent" value={slots.inquiry?.intent} />
                <SummaryItem label="Urgency" value={slots.inquiry?.urgency} />
                <div className="sm:col-span-2">
                     <SummaryItem label="Project Reference" value={slots.projectRef?.project_name_or_id} />
                </div>
                <div className="sm:col-span-2">
                    <SummaryItem label="Description" value={slots.inquiry?.description} />
                </div>
            </dl>
            
            {slots.followups && slots.followups.length > 0 && (
                <div className="mt-6 border-t border-gray-700 pt-4">
                    <h3 className="text-sm font-medium text-gray-300 mb-2">Follow-ups</h3>
                    <ul className="space-y-2">
                        {slots.followups.map((followup, index) => (
                            <li key={index} className="flex items-start text-sm bg-gray-700/50 p-2 rounded-md">
                                <CalendarClockIcon className="w-4 h-4 text-cyan-400 mr-2 mt-0.5 flex-shrink-0" />
                                <div>
                                    <span className="font-semibold text-white capitalize">{followup.type.replace('_', ' ')}</span>
                                    <p className="text-xs text-gray-400">
                                        {followup.type === 'callback' 
                                            ? `${followup.details.who} @ ${followup.details.phone} on ${followup.details.preferred_time}`
                                            : `Immediate call to ${followup.details.phone}`
                                        }
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div className="mt-6">
                <button
                    onClick={onExport}
                    className="w-full px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-opacity-50 transition-colors flex items-center justify-center text-sm disabled:bg-gray-600 disabled:cursor-not-allowed"
                    disabled={!slots.callerIdentity?.phone}
                    title={!slots.callerIdentity?.phone ? "Call must be active to export" : "Export call summary as CSV"}
                >
                    <DownloadIcon className="w-4 h-4 mr-2" />
                    Export Summary
                </button>
            </div>
        </>
    );
};