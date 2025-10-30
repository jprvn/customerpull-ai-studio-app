
import React from 'react';
import { CallerInsightsData } from '../types';

interface CallerInsightsProps {
    insights: CallerInsightsData;
}

const SentimentIndicator: React.FC<{ score: number }> = ({ score }) => {
    const sentimentPercentage = (score + 1) * 50; // Convert score from [-1, 1] to [0, 100]
    let colorClass = 'bg-yellow-500'; // Neutral
    if (score > 0.2) colorClass = 'bg-green-500';
    if (score < -0.2) colorClass = 'bg-red-500';
    
    let sentimentLabel = 'Neutral';
    if (score > 0.5) sentimentLabel = 'Very Positive';
    else if (score > 0.2) sentimentLabel = 'Positive';
    else if (score < -0.5) sentimentLabel = 'Very Negative';
    else if (score < -0.2) sentimentLabel = 'Negative';

    return (
        <div>
            <dt className="text-sm font-medium text-gray-400">Sentiment ({sentimentLabel})</dt>
            <dd className="mt-2">
                <div className="w-full bg-gray-700 rounded-full h-2.5">
                    <div className={`${colorClass} h-2.5 rounded-full`} style={{ width: `${sentimentPercentage}%` }}></div>
                </div>
            </dd>
        </div>
    );
};

export const CallerInsights: React.FC<CallerInsightsProps> = ({ insights }) => {
    return (
        <div className="space-y-4">
            <SentimentIndicator score={insights.sentiment} />
            <div>
                <dt className="text-sm font-medium text-gray-400">Key Entities</dt>
                <dd className="mt-1 text-sm text-white">
                    {insights.entities.length > 0 ? (
                        <div className="flex flex-wrap gap-2 mt-2">
                            {insights.entities.map((entity, index) => (
                                <span key={index} className="px-2 py-1 bg-cyan-800/50 text-cyan-200 text-xs font-medium rounded-full">
                                    {entity}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <span className="text-gray-500">...</span>
                    )}
                </dd>
            </div>
        </div>
    );
};
