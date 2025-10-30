
export enum CallStatus {
    IDLE = 'IDLE',
    CONNECTING = 'CONNECTING',
    ACTIVE = 'ACTIVE',
    ENDED = 'ENDED',
    ERROR = 'ERROR'
}

export interface TranscriptEntry {
    user: string;
    assistant: string;
}

export interface CallerIdentity {
    full_name?: string;
    phone?: string;
    email?: string;
    company?: string;
}

export interface Inquiry {
    intent?: 'sales' | 'status' | 'pricing' | 'support' | 'other';
    description?: string;
    urgency?: 'low' | 'medium' | 'high';
    channel_pref?: 'call' | 'sms' | 'email';
    preferred_time?: string;
}

export interface ProjectRef {
    project_name_or_id?: string;
    site_address?: string;
    client_name?: string;
    phase?: string;
}

export interface Consent {
    recording?: 'granted' | 'declined';
    data_storage?: 'granted' | 'declined';
}

export interface Language {
    current_language: string;
    switch_requested?: boolean;
}

export interface CallerInsightsData {
    sentiment: number; // -1 (negative) to 1 (positive)
    entities: string[];
}

export interface Followup {
    type: 'callback' | 'outbound_call';
    details: any;
    timestamp: Date;
}

export interface CallSlots {
    callerIdentity?: CallerIdentity;
    inquiry?: Inquiry;
    projectRef?: ProjectRef;
    consent?: Consent;
    language?: Language;
    key_answers?: string[];
    unresolved?: string[];
    disposition?: 'converted' | 'qualified' | 'info_given' | 'escalated' | 'callback_scheduled';
    followups?: Followup[];
    sentiment?: number;
    entities?: string[];
}

export interface ToolCall {
    name: string;
    args: any;
    timestamp: Date;
    status: 'pending' | 'success' | 'error';
    result?: any;
}