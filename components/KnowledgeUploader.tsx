
import React, { useState, useCallback, useEffect } from 'react';
import { UploadIcon, CheckCircleIcon, AlertCircleIcon } from './icons';

interface KnowledgeUploaderProps {
    onUpload: (data: any[], fileName: string) => void;
    initialFileName: string | null;
}

/**
 * A more robust CSV to JSON parser.
 * It handles:
 *  - Quoted fields containing commas.
 *  - Escaped double quotes ("") inside fields.
 *  - Potential Byte Order Mark (BOM) at the start of the file.
 *  - Applies the same robust parsing to headers and data rows.
 * @param csvText The raw CSV string.
 * @returns An array of objects, where each object represents a row.
 */
const csvToJSON = (csvText: string): any[] => {
    // 1. Handle potential BOM at the start of the file
    if (csvText.charCodeAt(0) === 0xFEFF) {
        csvText = csvText.slice(1);
    }

    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
        console.warn("CSV has no data rows.");
        return [];
    }

    // Regex to split by comma, but ignore commas inside double-quoted fields.
    const csvRegex = /,(?=(?:(?:[^"]*"){2})*[^"]*$)/;

    const parseRow = (row: string): string[] => {
        if (!row) return [];
        return row.split(csvRegex).map(field => {
            let value = field.trim();
            // Remove surrounding quotes if they exist on both ends
            if (value.startsWith('"') && value.endsWith('"')) {
                value = value.substring(1, value.length - 1);
            }
            // Replace escaped double-quotes ("") with a single quote (")
            return value.replace(/""/g, '"');
        });
    };
    
    const headers = parseRow(lines[0]);
    const jsonResult = [];

    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue; // Skip empty lines

        const values = parseRow(lines[i]);
        const obj: { [key: string]: string } = {};

        if (values.length !== headers.length) {
            console.warn(`Row ${i+1} has a different number of columns (${values.length}) than the header (${headers.length}). Skipping row. Content: [${lines[i]}]`);
            continue;
        }

        headers.forEach((header, index) => {
            obj[header] = values[index] || ''; // Ensure undefined becomes empty string
        });
        jsonResult.push(obj);
    }
    return jsonResult;
};


export const KnowledgeUploader: React.FC<KnowledgeUploaderProps> = ({ onUpload, initialFileName }) => {
    const [fileName, setFileName] = useState<string | null>(initialFileName);
    const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
        if(initialFileName) {
            setFileName(initialFileName);
            setStatus('success');
        }
    }, [initialFileName]);

    const handleFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setFileName(file.name);
        const reader = new FileReader();

        reader.onload = (e) => {
            const text = e.target?.result as string;
            try {
                const data = csvToJSON(text);
                if (data.length > 0) {
                    onUpload(data, file.name);
                    setStatus('success');
                } else {
                    // This error is thrown if the file has a header but no data rows, or all rows were malformed.
                    throw new Error("CSV parsing resulted in no data. Please check the file format and content.");
                }
            } catch (error) {
                console.error("CSV parsing error:", error);
                setStatus('error');
            }
        };

        reader.onerror = () => {
            console.error("File reading error");
            setStatus('error');
        };

        reader.readAsText(file);
    }, [onUpload]);

    const handleButtonClick = () => {
        fileInputRef.current?.click();
    };

    return (
         <div className="flex flex-col items-center">
            <input
                type="file"
                accept=".csv"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload Knowledge Base CSV"
            />
            <button
                onClick={handleButtonClick}
                className="w-full px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-opacity-50 transition-colors flex items-center justify-center text-sm"
            >
                <UploadIcon className="w-4 h-4 mr-2" />
                Upload Knowledge Base (.csv)
            </button>
            {fileName && (
                <div className={`mt-2 text-xs flex items-center ${status === 'success' ? 'text-green-400' : status === 'error' ? 'text-red-400' : 'text-gray-400'}`}>
                    {status === 'success' && <CheckCircleIcon className="w-3 h-3 mr-1" />}
                    {status === 'error' && <AlertCircleIcon className="w-3 h-3 mr-1" />}
                    <span className="truncate max-w-[200px] sm:max-w-xs">{fileName}</span>
                </div>
            )}
        </div>
    );
};
