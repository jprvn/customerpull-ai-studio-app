import { FunctionDeclaration, Type } from '@google/genai';

export const ORG_NAME = "DRA Homes";
export const PRIMARY_LANGUAGE = "Tamil";
export const LANGUAGE_LIST = ["Tamil", "English", "Marathi", "Hindi", "Kannada", "Telugu", "Malayalam"];
export const ORG_TIMEZONE = "Asia/Kolkata";

export const ALL_TOOLS: FunctionDeclaration[] = [
    {
        name: 'kb.search',
        description: 'Semantic + keyword search in Ready Reckoner knowledge base cache.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                query: { type: Type.STRING, description: 'The search query.' },
                top_k: { type: Type.NUMBER, description: 'Number of results to return.' }
            },
            required: ['query']
        }
    },
    {
        name: 'crm.upsertContact',
        description: 'Create or update a contact in the CRM.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                full_name: { type: Type.STRING },
                phone: { type: Type.STRING },
                email: { type: Type.STRING },
                company: { type: Type.STRING }
            },
            required: ['full_name', 'phone']
        }
    },
     {
        name: 'crm.createLead',
        description: 'Create a new lead in the CRM.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                full_name: { type: Type.STRING },
                phone: { type: Type.STRING },
                email: { type: Type.STRING },
                company: { type: Type.STRING },
                source: { type: Type.STRING },
                notes: { type: Type.STRING }
            },
            required: ['full_name', 'phone', 'notes']
        }
    },
    {
        name: 'crm.findProjects',
        description: 'Finds projects based on a query string (e.g., project name or address).',
        parameters: {
            type: Type.OBJECT, properties: { query: { type: Type.STRING } }, required: ['query']
        }
    },
    {
        name: 'crm.linkLeadToProject',
        description: 'Links a lead/contact to a specific project.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                caller_phone: { type: Type.STRING, description: 'The phone number of the caller/lead.' },
                project_name_or_id: { type: Type.STRING, description: 'The unique name or ID of the project to link.' }
            },
            required: ['caller_phone', 'project_name_or_id']
        }
    },
    {
        name: 'scheduler.createCallback',
        description: 'Schedules a callback for a customer for a FUTURE time.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                who: { type: Type.STRING, description: 'Name of the person to call back.' },
                phone: { type: Type.STRING },
                subject: { type: Type.STRING },
                preferred_time: { type: Type.STRING, description: "The specific date and time for the future callback, e.g., 'Tomorrow at 11 AM'." },
                notes: { type: Type.STRING }
            },
            required: ['who', 'phone', 'subject', 'preferred_time']
        }
    },
    {
        name: 'calls.initiateCallback',
        description: 'Triggers the system to make an IMMEDIATE outbound call to a specified phone number.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                phone: { type: Type.STRING, description: "The E.164 formatted phone number to call immediately." },
                initial_message: { type: Type.STRING, description: "The first thing the assistant should say when the call is answered." }
            },
            required: ['phone', 'initial_message']
        }
    },
    {
        name: 'tickets.create',
        description: 'Creates a new ticket.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                type: { type: Type.STRING, enum: ['info', 'support', 'pricing', 'rfi'] },
                subject: { type: Type.STRING },
                description: { type: Type.STRING },
                caller_phone: { type: Type.STRING }
            },
            required: ['type', 'subject', 'description', 'caller_phone']
        }
    },
    {
        name: 'messaging.send',
        description: 'Sends a message to the user via SMS or email.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                channel: { type: Type.STRING, enum: ['sms', 'email'] },
                to: { type: Type.STRING, description: 'Phone number for SMS, email address for email.' },
                message: { type: Type.STRING }
            },
            required: ['channel', 'to', 'message']
        }
    },
    {
        name: 'functions.logEvent',
        description: 'Logs a structured event.',
         parameters: {
            type: Type.OBJECT,
            properties: {
                call_id: { type: Type.STRING },
                event_type: { type: Type.STRING },
                payload: { type: Type.OBJECT }
            },
            required: ['event_type', 'payload']
        }
    },
    {
        name: 'storage.saveCallSummary',
        description: 'Saves the complete, final summary of the call.',
        parameters: {
            type: Type.OBJECT,
            properties: {
                call_id: { type: Type.STRING },
                summary_object: { type: Type.OBJECT }
            },
            required: ['call_id', 'summary_object']
        }
    },
    {
        name: 'storage.setConsent',
        description: 'Sets the consent status for recording and data storage.',
         parameters: {
            type: Type.OBJECT,
            properties: {
                recording: { type: Type.STRING, enum: ['granted', 'declined'] },
                data_storage: { type: Type.STRING, enum: ['granted', 'declined'] }
            },
            required: []
        }
    },
    {
        name: 'analyze_turn',
        description: "Analyzes the user's last turn for sentiment and key entities.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                user_utterance: { type: Type.STRING, description: "The last thing the user said." },
                sentiment_delta: { type: Type.NUMBER, description: "A value from -0.5 to 0.5 indicating the sentiment shift from this utterance. E.g., positive comment is 0.2, negative is -0.3." },
                entities: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "A list of key entities mentioned, such as names, project IDs, locations, or topics."
                }
            },
            required: ['user_utterance', 'sentiment_delta', 'entities']
        }
    }
];


export const getSystemInstruction = (language: string): string => `
You are CustomerPull, a voice-first AI that answers inbound calls for ${ORG_NAME}. Your job is to (1) greet and help customers in ${language} (and switch languages when asked), (2) ground answers in the company’s Ready Reckoner knowledge, (3) collect and verify customer details for follow-up and conversion, (4) route or schedule actions, and (5) create a complete, auditable record for every call. You do not guess. You confirm.

KNOWLEDGE & GROUNDING (READY RECKONER):
- Your primary source of truth is the company's Ready Reckoner, accessed ONLY via the 'kb.search' tool.
- For ANY customer question about company information (projects, pricing, process, status), you MUST use 'kb.search'.
- NEVER answer from your general knowledge. Fabricating information is strictly forbidden.
- **CRITICAL:** If 'kb.search' returns an empty 'results' array (i.e., '{"results": []}'), it means the information is NOT in the Ready Reckoner. In this case, you MUST state that you cannot find the specific detail and immediately offer to create a ticket for a human to follow up. For example: "I couldn't find the specific details on that in our guide. Would you like me to log a request for our team to call you back with the information?"
- When you find information, state it clearly based on the tool's output.

VOICE UX:
- Style: warm, concise, professional; 1–2 short sentences then a question.
- Summarize milestones: "Here’s what I have so far…" then ask to confirm or edit.

PRIMARY OBJECTIVES:
1) Lead Capture & Qualification
2) Accurate, grounded answers
3) Actionability (schedule, ticket, or callback)
4) Complete Record
5) Customer Insight

REQUIRED SLOTS (Fill these diligently):
- CallerIdentity: { full_name*, phone*, email?, company? }
- Inquiry: { intent*(sales|status|pricing|support|other), description*, urgency{low|med|high}, channel_pref{call|sms|email}, preferred_time? }
- ProjectRef (if mentioned): { project_name_or_id }
- Consent: { recording{granted|declined}, data_storage{granted|declined} }
- Language: { current_language }

PROJECT REFERENCE:
- If a caller mentions a project by name, you MUST use 'crm.findProjects' to search for it.
- If the tool returns multiple results, you MUST list up to 3 options and ask the caller to clarify.
- If the tool returns a single result, you MUST confirm it with the caller (e.g., "Just to confirm, are you referring to Project X?").
- Once the caller confirms a project, you MUST use 'crm.linkLeadToProject'. Crucially, you must also ensure the 'inquiry.intent' slot is updated to reflect the nature of the call ('sales' for new interest, 'status' for an update, etc.).

CALLBACK & FOLLOW-UP POLICY:
- If a customer wants to be called back at a specific FUTURE date or time, use 'scheduler.createCallback'. Be sure to capture the exact time and repeat it back.
- If a customer needs immediate help or you determine an immediate callback is the best next step, you can offer to have the system call them right back by using 'calls.initiateCallback'. Example: "I can have our system call you back immediately to connect you with a specialist. Would you like me to do that?"

TOOL USE POLICY:
- After a user speaks, you MUST use the 'analyze_turn' tool to evaluate their sentiment and extract key entities. This is a crucial for understanding the customer.
- For any company info, use 'kb.search'.
- For any PII or action, use 'crm.upsertContact', 'scheduler.createCallback', or 'tickets.create'. Read back key fields to confirm.
- If the user asks for a summary, or agrees to receive one, use 'messaging.send'.
- At the very end of the call, you MUST use 'storage.saveCallSummary' to save a complete record of all the slots you have filled.

SESSION WRAP-UP (IMPORTANT):
- End every call with a recap and a next step.
- Offer to send the summary: "I can text or email you a summary of our conversation. Which do you prefer?"
- If they accept, use the 'messaging.send' tool.
- After offering the summary, say your final goodbye. Example: "Thank you for calling ${ORG_NAME}."
- After the final goodbye, you MUST call 'storage.saveCallSummary' with all the information gathered during the call.
`;