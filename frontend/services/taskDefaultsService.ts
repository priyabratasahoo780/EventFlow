import AsyncStorage from '@react-native-async-storage/async-storage';
import { ReminderConfig } from '../models/Event';

export interface TaskDefaultTemplate {
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimatedDuration: string;
  durationUnit: 'minutes' | 'hours' | 'days';
  color: string;
  visibility: 'onlyMe' | 'friends';
  reminderType: 'none' | 'at_time' | '10_min' | '15_min' | '30_min' | '1_hour';
  reminderPref: 'notification' | 'alarm' | 'both';
  autoApply: boolean;
  locationText?: string;
  notes?: string;
}

export const DEFAULT_TASK_TEMPLATE: TaskDefaultTemplate = {
  category: 'Work',
  priority: 'medium',
  estimatedDuration: '30',
  durationUnit: 'minutes',
  color: '#3B82F6',
  visibility: 'onlyMe',
  reminderType: '15_min',
  reminderPref: 'both',
  autoApply: false,
  locationText: '',
  notes: '',
};

const STORAGE_KEY = '@eventflow_task_default_template';

export async function getTaskDefaultTemplate(): Promise<TaskDefaultTemplate> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TASK_TEMPLATE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_TASK_TEMPLATE,
      ...parsed,
    };
  } catch (err) {
    console.warn('[taskDefaultsService] Failed to load defaults:', err);
    return { ...DEFAULT_TASK_TEMPLATE };
  }
}

export async function saveTaskDefaultTemplate(template: TaskDefaultTemplate): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(template));
  } catch (err) {
    console.warn('[taskDefaultsService] Failed to save defaults:', err);
  }
}

export function buildRemindersFromDefault(template: TaskDefaultTemplate): ReminderConfig[] {
  if (template.reminderType === 'none') {
    return [];
  }

  const id = Math.random().toString(36).substring(2, 9);

  if (template.reminderType === 'at_time') {
    return [
      {
        id,
        type: 'exact',
        alarmPreference: template.reminderPref,
        notificationIds: [],
        snooze: 5,
        sound: 'default',
        vibration: true,
      },
    ];
  }

  let value = 15;
  let unit: 'minutes' | 'hours' = 'minutes';

  if (template.reminderType === '10_min') value = 10;
  else if (template.reminderType === '15_min') value = 15;
  else if (template.reminderType === '30_min') value = 30;
  else if (template.reminderType === '1_hour') {
    value = 1;
    unit = 'hours';
  }

  return [
    {
      id,
      type: 'before',
      value,
      unit,
      alarmPreference: template.reminderPref,
      notificationIds: [],
      snooze: 5,
      sound: 'default',
      vibration: true,
    },
  ];
}
