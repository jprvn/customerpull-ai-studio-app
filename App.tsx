import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveSession, LiveServerMessage, Modality } from '@google/genai';
import { CallControl } from './components/CallControl';
import { Transcript } from './components/Transcript';
import { CallSummary } from './components/CallSummary';
import { ToolCallLog } from './components/ToolCallLog';
import { KnowledgeUploader } from './components/KnowledgeUploader';
import { CallerInsights } from './components/CallerInsights';
import { CallStatus, TranscriptEntry, CallerIdentity, Inquiry, ToolCall, CallSlots, Language, Consent, ProjectRef, CallerInsightsData, Followup } from './types';
import { getSystemInstruction, ORG_NAME, PRIMARY_LANGUAGE, LANGUAGE_LIST, ALL_TOOLS } from './constants';
import { createPcmBlob, decode, decodeAudioData } from './utils/audio';
import { KeyIcon } from './components/icons';

const ApiKeyPrompt: React.FC<{ onSelectKey: () => void; }> = ({ onSelectKey }) => (
    <div className="absolute inset-0 bg-gray-900/80 flex flex-col items-center justify-center z-50 p-4">
        <div className="bg-gray-800 p-8 rounded-lg shadow-2xl text-center max-w-md w-full border border-gray-700">
            <KeyIcon className="w-12 h-12 mx-auto text-cyan-400 mb-4" />
            <h2 className="text-xl font-bold mb-2">API Key Required</h2>
            <p className="text-gray-400 mb-6">
                To use the CustomerPull AI Assistant, you need to select a Gemini API key.
                This allows the application to make calls to the model.
            </p>
            <button
                onClick={onSelectKey}
                className="px-6 py-3 bg-cyan-600 text-white font-semibold rounded-lg hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-opacity-50 transition-colors flex items-center justify-center w-full"
            >
                Select API Key
            </button>
            <p className="text-xs text-gray-500 mt-4">
                For information on API keys and billing, visit{' '}
                <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="underline hover:text-cyan-400">
                    ai.google.dev/gemini-api/docs/billing
                </a>.
            </p>
        </div>
    </div>
);


const App: React.FC = () => {
    const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.IDLE);
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    const [knowledgeBase, setKnowledgeBase] = useState<any[]>([]);
    const [knowledgeBaseFileName, setKnowledgeBaseFileName] = useState<string | null>(null);
    const [slots, setSlots] = useState<CallSlots>({});
    const [callerInsights, setCallerInsights] = useState<CallerInsightsData>({ sentiment: 0, entities: [] });
    const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
    const [selectedLanguage, setSelectedLanguage] = useState<string>(PRIMARY_LANGUAGE);
    const [isApiKeySelected, setIsApiKeySelected] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const audioStreamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const callIdRef = useRef<string | null>(null);

    const currentInputTranscriptionRef = useRef('');
    const currentOutputTranscriptionRef = useRef('');
    const nextStartTimeRef = useRef(0);
    const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());

    useEffect(() => {
        // Check for API key on initial load.
        const checkApiKey = async () => {
            if (window.hasOwnProperty('aistudio')) {
                const hasKey = await (window as any).aistudio.hasSelectedApiKey();
                setIsApiKeySelected(hasKey);
            } else {
                // Fallback for non-aistudio environments.
                setIsApiKeySelected(!!process.env.API_KEY);
            }
        };
        checkApiKey();

        // Load knowledge base from local storage
        try {
            const savedKb = localStorage.getItem('customerpull-knowledge-base');
            if (savedKb) {
                const { fileName, data } = JSON.parse(savedKb);
                if (fileName && Array.isArray(data)) {
                    setKnowledgeBase(data);
                    setKnowledgeBaseFileName(fileName);
                }
            }
        } catch (error) {
            console.error("Failed to load knowledge base from localStorage", error);
            localStorage.removeItem('customerpull-knowledge-base');
        }
    }, []);
    
    const handleSelectApiKey = async () => {
        if (window.hasOwnProperty('aistudio')) {
            await (window as any).aistudio.openSelectKey();
            // Assume success after dialog opens to improve UX responsiveness
            setIsApiKeySelected(true);
        }
    };


    const handleMessage = useCallback(async (message: LiveServerMessage) => {
        if (message.serverContent) {
            if (message.serverContent.inputTranscription) {
                currentInputTranscriptionRef.current += message.serverContent.inputTranscription.text;
                updateLastTranscriptEntry(true);
            }
            if (message.serverContent.outputTranscription) {
                currentOutputTranscriptionRef.current += message.serverContent.outputTranscription.text;
                updateLastTranscriptEntry(false);
            }
            if (message.serverContent.modelTurn?.parts[0]?.inlineData?.data) {
                const audioData = message.serverContent.modelTurn.parts[0].inlineData.data;
                playAudio(audioData);
            }
            if (message.serverContent.turnComplete) {
                finalizeTurn();
            }
        }

        if (message.toolCall) {
            for (const fc of message.toolCall.functionCalls) {
                const toolCallEntry: ToolCall = {
                    name: fc.name,
                    args: fc.args,
                    timestamp: new Date(),
                    status: 'pending',
                };
                setToolCalls(prev => [...prev, toolCallEntry]);
                
                try {
                    const result = await executeTool(fc.name, fc.args);
                    setToolCalls(prev => prev.map(tc => tc === toolCallEntry ? {...tc, status: 'success', result } : tc));
                     sessionPromiseRef.current?.then(session => {
                        session.sendToolResponse({
                            functionResponses: {
                                id: fc.id,
                                name: fc.name,
                                response: { result: JSON.stringify(result) },
                            }
                        });
                    });
                } catch (error) {
                     setToolCalls(prev => prev.map(tc => tc === toolCallEntry ? {...tc, status: 'error', result: { error: (error as Error).message } } : tc));
                }
            }
        }

        if (message.serverContent?.interrupted) {
            stopAllAudio();
        }
    }, [knowledgeBase]);

    const executeTool = (name: string, args: any): Promise<any> => {
        console.log(`Executing tool: ${name}`, args);

        if (name === 'calls.initiateCallback') {
            const logEventToolCall: ToolCall = {
                name: 'functions.logEvent',
                args: { event_type: 'outbound_call_initiated', payload: { phone: args.phone, initial_message: args.initial_message } },
                timestamp: new Date(),
                status: 'success',
                result: { logged: true }
            };
            setToolCalls(prev => [...prev, logEventToolCall]);
        }
        
        return new Promise((resolve) => {
            setSlots(currentSlots => {
                let newSlots = { ...currentSlots };
                let result: any = { success: true };

                switch(name) {
                    case 'crm.createLead':
                    case 'crm.upsertContact':
                        newSlots.callerIdentity = {
                            ...newSlots.callerIdentity,
                            full_name: args.full_name || newSlots.callerIdentity?.full_name,
                            phone: args.phone || newSlots.callerIdentity?.phone,
                            email: args.email || newSlots.callerIdentity?.email,
                            company: args.company || newSlots.callerIdentity?.company,
                        } as CallerIdentity;
                        break;
                    case 'tickets.create':
                        newSlots.inquiry = {
                            ...newSlots.inquiry,
                            intent: args.type || newSlots.inquiry?.intent,
                            description: args.description || newSlots.inquiry?.description,
                        } as Inquiry;
                        break;
                    case 'kb.search':
                        if (knowledgeBase.length === 0) {
                            result = { error: "Knowledge base is not loaded.", results: [] };
                        } else {
                            const query = (args.query || '').toLowerCase();
                            const queryTerms = query.split(/\s+/).filter(term => term.length > 2);

                            if (queryTerms.length === 0) {
                                result = { results: [] };
                            } else {
                                const results = knowledgeBase
                                    .map(row => {
                                        const rowText = Object.values(row).join(' ').toLowerCase();
                                        const score = new Set(queryTerms.filter(term => rowText.includes(term))).size;
                                        return { ...row, score };
                                    })
                                    .filter(row => row.score > 0)
                                    .sort((a, b) => b.score - a.score)
                                    .map(({ score, ...rest }) => rest);

                                result = { results: results.slice(0, 3) };
                            }
                        }
                        break;
                    case 'functions.logEvent':
                         if (args.event_type === 'language_set' && args.payload?.language) {
                            newSlots.language = {
                                ...newSlots.language,
                                current_language: args.payload.language,
                            } as Language;
                        }
                        break;
                    case 'storage.setConsent':
                        newSlots.consent = {
                            ...newSlots.consent,
                            recording: args.recording || newSlots.consent?.recording,
                            data_storage: args.data_storage || newSlots.consent?.data_storage,
                        } as Consent;
                        break;
                     case 'scheduler.createCallback':
                        const callback: Followup = { type: 'callback', details: args, timestamp: new Date() };
                        newSlots.followups = [...(newSlots.followups || []), callback];
                        newSlots.disposition = 'callback_scheduled';
                        break;
                     case 'calls.initiateCallback':
                        console.log(`SYSTEM: Initiating outbound call to ${args.phone}. Initial message: "${args.initial_message}"`);
                        const outboundCall: Followup = { type: 'outbound_call', details: args, timestamp: new Date() };
                        newSlots.followups = [...(newSlots.followups || []), outboundCall];
                        result = { success: true, message: `Outbound call to ${args.phone} initiated.` };
                        break;
                    case 'crm.findProjects':
                        const projectQuery = (args.query || '').toLowerCase();
                        const mockProjects = [
                            { project_name_or_id: 'Riverfront Tower A', client_name: 'Alpha Corp' },
                            { project_name_or_id: 'Riverfront Annex', client_name: 'Beta Inc' },
                            { project_name_or_id: 'Downtown Plaza', client_name: 'Gamma LLC' },
                        ];
                        result = { 
                            projects: mockProjects.filter(p => p.project_name_or_id.toLowerCase().includes(projectQuery))
                        };
                        break;
                    case 'crm.linkLeadToProject':
                        newSlots.projectRef = {
                            project_name_or_id: args.project_name_or_id
                        } as ProjectRef;
                        if (!newSlots.inquiry?.intent) {
                            newSlots.inquiry = {
                                ...newSlots.inquiry,
                                intent: 'sales'
                            };
                        }
                        result = { success: true, message: `Linked lead to project ${args.project_name_or_id}`};
                        break;
                    case 'messaging.send':
                        console.log(`MESSAGE SENT to ${args.to} via ${args.channel}:`, args.message);
                        result = { success: true, message: `Message sent to ${args.to}`};
                        break;
                    case 'storage.saveCallSummary':
                        newSlots.sentiment = callerInsights.sentiment;
                        newSlots.entities = callerInsights.entities;
                        console.log('--- SAVING CALL SUMMARY ---');
                        console.log({ ...args.summary_object, ...newSlots });
                        result = { success: true, call_id: args.call_id };
                        break;
                    case 'analyze_turn':
                        setCallerInsights(prev => {
                            const newSentiment = prev.sentiment + (args.sentiment_delta || 0);
                            const newEntities = [...prev.entities, ...(args.entities || [])];
                            const uniqueEntities = [...new Set(newEntities)];
                            return { sentiment: Math.max(-1, Math.min(1, newSentiment)), entities: uniqueEntities };
                        });
                        result = { analysis_logged: true };
                        break;
                    case 'kb.get':
                         result = { success: true, message: `${name} (mock) executed.`};
                        break;
                }
                
                resolve(result);
                return newSlots;
            });
        });
    };


    const updateLastTranscriptEntry = (isUser: boolean) => {
        setTranscript(prev => {
            const newTranscript = [...prev];
            const lastEntry = newTranscript[newTranscript.length - 1];
            if (lastEntry) {
                if (isUser) {
                    lastEntry.user = currentInputTranscriptionRef.current;
                } else {
                    lastEntry.assistant = currentOutputTranscriptionRef.current;
                }
            }
            return newTranscript;
        });
    };

    const finalizeTurn = () => {
        currentInputTranscriptionRef.current = '';
        currentOutputTranscriptionRef.current = '';
        setTranscript(prev => [...prev, { user: '', assistant: '' }]);
    };
    
    const playAudio = async (base64Audio: string) => {
        if (!outputAudioContextRef.current) return;
        const ctx = outputAudioContextRef.current;
        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
        const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.addEventListener('ended', () => {
            audioSourcesRef.current.delete(source);
        });
        source.start(nextStartTimeRef.current);
        nextStartTimeRef.current += audioBuffer.duration;
        audioSourcesRef.current.add(source);
    };

    const stopAllAudio = () => {
        audioSourcesRef.current.forEach(source => {
            source.stop();
        });
        audioSourcesRef.current.clear();
        nextStartTimeRef.current = 0;
    };

    const startCall = useCallback(async () => {
        setErrorMessage(null);
        if (!isApiKeySelected) {
            setErrorMessage("Please select an API Key before starting a call.");
            return;
        }
        setCallStatus(CallStatus.CONNECTING);
        setTranscript([]);
        setToolCalls([]);
        setCallerInsights({ sentiment: 0, entities: [] });
        callIdRef.current = `call_${Date.now()}`;
        setSlots({ 
            language: { current_language: selectedLanguage },
            consent: { recording: 'granted' } // Assume granted for this demo, model will confirm
        });
        
        let initialGreeting = `Hello, you’ve reached ${ORG_NAME}. I’m the AI assistant. This call may be recorded to improve service. How can I help you today?`;
        if (selectedLanguage === 'Tamil') {
            initialGreeting = `வணக்கம், நீங்கள் ${ORG_NAME} அழைத்துள்ளீர்கள். நான் AI உதவியாளர். இந்த அழைப்பு சேவையை மேம்படுத்த பதிவுசெய்யப்படலாம். உங்களுக்கு நான் இன்று எப்படி உதவ முடியும்?`;
        }

        try {
            inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            audioStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });

            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setCallStatus(CallStatus.ACTIVE);
                        setTranscript([{ user: '', assistant: '' }]);
                        const source = inputAudioContextRef.current!.createMediaStreamSource(audioStreamRef.current!);
                        scriptProcessorRef.current = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createPcmBlob(inputData);
                            sessionPromiseRef.current?.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        source.connect(scriptProcessorRef.current);
                        scriptProcessorRef.current.connect(inputAudioContextRef.current!.destination);
                    },
                    onmessage: handleMessage,
                    onerror: (e: ErrorEvent) => {
                        console.error('API Error:', e);
                        const errorMessage = (e.message || 'Connection failed.').toLowerCase();
                        if (errorMessage.includes('api key not valid') || errorMessage.includes('requested entity was not found')) {
                            setErrorMessage('Your API key appears to be invalid. Please select a new, valid API key and try again.');
                            setIsApiKeySelected(false);
                        } else {
                            setErrorMessage('Connection failed. This may be due to a network issue or an invalid API key. Please check your connection and API key, then try again.');
                        }
                        setCallStatus(CallStatus.ERROR);
                    },
                    onclose: (e: CloseEvent) => {
                        console.log('Connection closed.');
                    },
                },
                config: {
                    systemInstruction: getSystemInstruction(selectedLanguage),
                    responseModalities: [Modality.AUDIO],
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                    tools: [{functionDeclarations: ALL_TOOLS}]
                },
            });
            
            await sessionPromiseRef.current;
            sessionPromiseRef.current.then(session => session.sendRealtimeInput({ text: initialGreeting }));

        } catch (error) {
            console.error('Failed to start call:', error);
            setErrorMessage((error as Error).message);
            setCallStatus(CallStatus.ERROR);
        }
    }, [selectedLanguage, handleMessage, isApiKeySelected]);

    const stopCall = useCallback(async () => {
        // Log final summary as a fallback
        const finalSummary = {
            call_id: callIdRef.current,
            summary_object: {
                ...slots,
                sentiment: callerInsights.sentiment,
                entities: callerInsights.entities,
                transcript: transcript.filter(t => t.user || t.assistant)
            }
        };
        console.log("--- FINAL CALL SUMMARY (USER-INITIATED HANGUP) ---");
        console.log(finalSummary);

        setCallStatus(CallStatus.ENDED);
        stopAllAudio();

        audioStreamRef.current?.getTracks().forEach(track => track.stop());
        scriptProcessorRef.current?.disconnect();
        inputAudioContextRef.current?.close();
        outputAudioContextRef.current?.close();

        sessionPromiseRef.current?.then(session => session.close());
        sessionPromiseRef.current = null;
    }, [slots, transcript, callerInsights]);

    const handleKnowledgeUpload = (data: any[], fileName: string) => {
        setKnowledgeBase(data);
        setKnowledgeBaseFileName(fileName);
        try {
            localStorage.setItem('customerpull-knowledge-base', JSON.stringify({ fileName, data }));
        } catch (error) {
            console.error("Failed to save knowledge base to localStorage", error);
        }
    };
    
    const handleExport = () => {
        const headers = [
            "call_id", "full_name", "phone", "email", "company", "intent",
            "description", "urgency", "disposition", "project_reference", "final_sentiment",
            "entities", "full_transcript"
        ];

        const fullTranscript = transcript
            .map(t => `User: ${t.user || '(no input)'}\nAssistant: ${t.assistant || '(no output)'}`)
            .join('\n\n');

        const data = [
            callIdRef.current || 'N/A',
            slots.callerIdentity?.full_name || '',
            slots.callerIdentity?.phone || '',
            slots.callerIdentity?.email || '',
            slots.callerIdentity?.company || '',
            slots.inquiry?.intent || '',
            slots.inquiry?.description || '',
            slots.inquiry?.urgency || '',
            slots.disposition || '',
            slots.projectRef?.project_name_or_id || '',
            callerInsights.sentiment.toFixed(2),
            callerInsights.entities.join(', '),
            `"${fullTranscript.replace(/"/g, '""')}"` // Escape double quotes
        ];

        const csvContent = "data:text/csv;charset=utf-8," 
            + headers.join(",") + "\n" 
            + data.join(",");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `call_summary_${callIdRef.current}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };


    return (
        <div className="min-h-screen bg-gray-900 text-white font-sans flex flex-col p-4 sm:p-6 lg:p-8 relative">
            {!isApiKeySelected && <ApiKeyPrompt onSelectKey={handleSelectApiKey} />}
            <div className={`flex flex-col h-full ${!isApiKeySelected ? 'blur-sm pointer-events-none' : ''}`}>
                <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 border-b border-gray-700 pb-4">
                    <div>
                        <h1 className="text-2xl font-bold text-white">CustomerPull AI Assistant</h1>
                        <p className="text-sm text-gray-400">Voice call assistant for {ORG_NAME}</p>
                    </div>
                    <div className="mt-4 sm:mt-0 flex items-center space-x-4">
                        <div className="flex-grow sm:flex-grow-0">
                            <label htmlFor="language-select" className="sr-only">Language</label>
                            <select
                                id="language-select"
                                value={selectedLanguage}
                                onChange={(e) => setSelectedLanguage(e.target.value)}
                                disabled={callStatus === CallStatus.ACTIVE || callStatus === CallStatus.CONNECTING}
                                className="w-full bg-gray-700 border border-gray-600 rounded-md py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm"
                            >
                                {LANGUAGE_LIST.map(lang => <option key={lang} value={lang}>{lang}</option>)}
                            </select>
                        </div>
                        <CallControl status={callStatus} onStart={startCall} onStop={stopCall} />
                    </div>
                </header>
                
                {errorMessage && (
                    <div className="my-4 p-3 bg-red-900/50 border border-red-700 text-red-300 rounded-lg text-sm" role="alert">
                        <strong>Error:</strong> {errorMessage}
                    </div>
                )}

                <main className="flex-grow grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-gray-800/50 p-4 rounded-lg flex flex-col">
                        <h2 className="text-lg font-semibold mb-4 text-gray-200">Live Transcript</h2>
                        <div className="flex-grow overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
                            <Transcript entries={transcript} />
                        </div>
                    </div>

                    <div className="space-y-6">
                        <div className="bg-gray-800/50 p-4 rounded-lg">
                             <h2 className="text-lg font-semibold mb-4 text-gray-200">Pre-flight Setup</h2>
                             <KnowledgeUploader onUpload={handleKnowledgeUpload} initialFileName={knowledgeBaseFileName} />
                        </div>
                        <div className="bg-gray-800/50 p-4 rounded-lg">
                            <h2 className="text-lg font-semibold mb-4 text-gray-200">Caller Insights</h2>
                            <CallerInsights insights={callerInsights} />
                        </div>
                        <div className="bg-gray-800/50 p-4 rounded-lg">
                            <h2 className="text-lg font-semibold mb-4 text-gray-200">Call Summary</h2>
                            <CallSummary slots={slots} onExport={handleExport} />
                        </div>
                        <div className="bg-gray-800/50 p-4 rounded-lg">
                            <h2 className="text-lg font-semibold mb-4 text-gray-200">Tool Call Log</h2>
                            <ToolCallLog calls={toolCalls} />
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default App;