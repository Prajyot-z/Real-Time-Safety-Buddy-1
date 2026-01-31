
export enum SafetyLevel {
  LEVEL_1_SAFE = 1,
  LEVEL_2_UNEASY = 2,
  LEVEL_3_DANGER = 3
}

export enum SafetyStatus {
  SAFE = 'SAFE',
  CAUTION = 'CAUTION',
  DANGER = 'DANGER',
  ALERT_TRIGGERED = 'ALERT_TRIGGERED'
}

export interface UserSettings {
  uneasyDuration: number; // seconds before escalation
  emergencySound: 'siren' | 'chime' | 'alert' | 'none';
  autoEscalate: boolean;
  hapticFeedback: boolean;
  emergencyMessage: string; // Personalized message for contacts
}

export interface SafetyAssessment {
  level: SafetyLevel;
  reasoning: string;
  advice: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export interface UserLocation {
  lat: number;
  lng: number;
  accuracy: number;
}

export interface SafetyContext {
  time: string;
  location: UserLocation | null;
  activity: string;
  batteryLevel: number | null;
}
