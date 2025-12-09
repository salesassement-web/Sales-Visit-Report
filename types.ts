export enum FieldType {
  TEXT = 'TEXT',
  TEXTAREA = 'TEXTAREA',
  NUMBER = 'NUMBER',
  DATE = 'DATE',
  DROPDOWN = 'DROPDOWN',
  RADIO = 'RADIO',
  CHECKBOX = 'CHECKBOX',
  IMAGE = 'IMAGE',
  PRODUCT_FOCUS_MULTI = 'PRODUCT_FOCUS_MULTI',
  CALCULATED = 'CALCULATED'
}

export interface FormField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[]; // For dropdown, radio, checkbox, and product list
  placeholder?: string;
}

export interface FormConfig {
  id: string;
  title: string;
  description: string;
  targetPhone: string; // WhatsApp number (e.g., 62812345678)
  useGroupMode?: boolean; // If true, opens WA contact picker instead of direct chat
  googleSheetUrl?: string; // Google Apps Script Web App URL
  fields: FormField[];
}

export interface GeoLocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  googleMapsUrl: string;
}

export interface FormResponse {
  id: string;
  timestamp: string;
  data: Record<string, any>; // Changed to any to support complex objects
  location?: GeoLocationData; // Optional location data
  syncedToCloud?: boolean; // New flag
}

export enum AppView {
  EDITOR = 'EDITOR',
  PREVIEW = 'PREVIEW', // The actual form user fills
  RESPONSES = 'RESPONSES'
}