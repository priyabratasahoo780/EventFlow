import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Switch,
  Platform,
  ToastAndroid,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check, SlidersHorizontal, Sparkles, Bell, Clock, RotateCcw } from 'lucide-react-native';
import { useThemeStore } from '../store/useThemeStore';
import { ColorTheme } from '../constants/theme';
import * as Haptics from '../services/haptics';
import {
  TaskDefaultTemplate,
  DEFAULT_TASK_TEMPLATE,
  getTaskDefaultTemplate,
  saveTaskDefaultTemplate,
} from '../services/taskDefaultsService';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved?: (template: TaskDefaultTemplate) => void;
}

const CATEGORIES = [
  'Work',
  'Academic',
  'Personal',
  'Appointment',
  'Interview',
  'Hackathon',
  'Meeting',
  'Health',
  'Shopping',
  'Other',
];

const PRIORITIES = [
  { key: 'low', label: 'LOW', color: '#10B981' },
  { key: 'medium', label: 'MEDIUM', color: '#F59E0B' },
  { key: 'high', label: 'HIGH', color: '#EF4444' },
  { key: 'critical', label: 'CRITICAL', color: '#DC2626' },
] as const;

const COLORS = ['#3B82F6', '#FFD600', '#FF90E8', '#10B981', '#F97316', '#8B5CF6'];

const PRESET_DURATIONS = [
  { label: '15 Min', val: '15', unit: 'minutes' as const },
  { label: '30 Min', val: '30', unit: 'minutes' as const },
  { label: '45 Min', val: '45', unit: 'minutes' as const },
  { label: '1 Hour', val: '1', unit: 'hours' as const },
  { label: '2 Hours', val: '2', unit: 'hours' as const },
];

const REMINDER_OPTIONS = [
  { key: 'none', label: 'Off' },
  { key: 'at_time', label: 'At Time' },
  { key: '10_min', label: '10m Before' },
  { key: '15_min', label: '15m Before' },
  { key: '30_min', label: '30m Before' },
  { key: '1_hour', label: '1h Before' },
] as const;

export default function DefaultTaskTemplateModal({ visible, onClose, onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const { getColors } = useThemeStore();
  const colors = getColors();
  const styles = getStyles(colors);

  const [template, setTemplate] = useState<TaskDefaultTemplate>(DEFAULT_TASK_TEMPLATE);
  const [loading, setLoading] = useState(false);

  // Generous bottom padding to ensure buttons sit cleanly above Android navigation bars and iOS home indicators
  const bottomPadding = Math.max(insets.bottom, Platform.OS === 'android' ? 44 : 20) + 16;

  useEffect(() => {
    if (visible) {
      getTaskDefaultTemplate().then(setTemplate);
    }
  }, [visible]);

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLoading(true);
    try {
      await saveTaskDefaultTemplate(template);
      if (Platform.OS === 'android') {
        ToastAndroid.show('Default template saved! ✨', ToastAndroid.SHORT);
      } else {
        Alert.alert('Saved!', 'Your default task template has been updated.');
      }
      onSaved?.(template);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTemplate({ ...DEFAULT_TASK_TEMPLATE });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIconBadge, { backgroundColor: colors.secondaryLight }]}>
                <SlidersHorizontal color={colors.secondary} size={18} strokeWidth={2.5} />
              </View>
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.title}>Default Task Template</Text>
                <Text style={styles.subtitle}>Auto-fill settings for creating new tasks</Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X color={colors.textSecondary} size={20} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Auto-apply toggle */}
            <View style={styles.autoApplyRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Sparkles color={colors.secondary} size={16} strokeWidth={2.5} />
                  <Text style={[styles.sectionTitle, { marginLeft: 6, marginBottom: 0 }]}>
                    Auto-Fill On New Task
                  </Text>
                </View>
                <Text style={styles.helperText}>
                  Automatically pre-fill these defaults whenever you tap New Task
                </Text>
              </View>
              <Switch
                value={template.autoApply}
                onValueChange={(val) => {
                  Haptics.selectionAsync();
                  setTemplate((prev) => ({ ...prev, autoApply: val }));
                }}
                trackColor={{ false: colors.border, true: colors.secondary }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            {/* Category */}
            <Text style={styles.sectionTitle}>DEFAULT CATEGORY</Text>
            <View style={styles.chipGrid}>
              {CATEGORIES.map((cat) => {
                const isSelected = template.category.toLowerCase() === cat.toLowerCase();
                return (
                  <Pressable
                    key={cat}
                    style={[
                      styles.chip,
                      isSelected && {
                        backgroundColor: colors.secondary,
                        borderColor: colors.secondary,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTemplate((prev) => ({ ...prev, category: cat }));
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold' },
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Priority */}
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>DEFAULT PRIORITY</Text>
            <View style={styles.chipRow}>
              {PRIORITIES.map((p) => {
                const isSelected = template.priority === p.key;
                return (
                  <Pressable
                    key={p.key}
                    style={[
                      styles.priorityChip,
                      isSelected && { backgroundColor: p.color, borderColor: p.color },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTemplate((prev) => ({ ...prev, priority: p.key }));
                    }}
                  >
                    <Text
                      style={[
                        styles.priorityChipText,
                        isSelected && { color: '#FFFFFF', fontFamily: 'Poppins_700Bold' },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Estimated Duration */}
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>DEFAULT DURATION</Text>
            <View style={styles.chipRow}>
              {PRESET_DURATIONS.map((dur) => {
                const isSelected =
                  template.estimatedDuration === dur.val && template.durationUnit === dur.unit;
                return (
                  <Pressable
                    key={dur.label}
                    style={[
                      styles.chip,
                      isSelected && {
                        backgroundColor: colors.secondary,
                        borderColor: colors.secondary,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTemplate((prev) => ({
                        ...prev,
                        estimatedDuration: dur.val,
                        durationUnit: dur.unit,
                      }));
                    }}
                  >
                    <Clock
                      color={isSelected ? '#FFF' : colors.textSecondary}
                      size={13}
                      strokeWidth={2}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold' },
                      ]}
                    >
                      {dur.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Color Accent */}
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>DEFAULT COLOR ACCENT</Text>
            <View style={styles.colorRow}>
              {COLORS.map((c) => {
                const isSelected = template.color.toLowerCase() === c.toLowerCase();
                return (
                  <Pressable
                    key={c}
                    style={[
                      styles.colorCircle,
                      { backgroundColor: c },
                      isSelected && styles.colorCircleSelected,
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTemplate((prev) => ({ ...prev, color: c }));
                    }}
                  >
                    {isSelected && <Check color="#FFFFFF" size={16} strokeWidth={3} />}
                  </Pressable>
                );
              })}
            </View>

            {/* Default Reminder */}
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>DEFAULT REMINDER & ALARM</Text>
            <View style={styles.chipGrid}>
              {REMINDER_OPTIONS.map((opt) => {
                const isSelected = template.reminderType === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    style={[
                      styles.chip,
                      isSelected && {
                        backgroundColor: colors.secondary,
                        borderColor: colors.secondary,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTemplate((prev) => ({ ...prev, reminderType: opt.key }));
                    }}
                  >
                    <Bell
                      color={isSelected ? '#FFF' : colors.textSecondary}
                      size={13}
                      strokeWidth={2}
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold' },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {template.reminderType !== 'none' && (
              <View style={[styles.chipRow, { marginTop: 10 }]}>
                {(['both', 'alarm', 'notification'] as const).map((pref) => {
                  const isSelected = template.reminderPref === pref;
                  const label =
                    pref === 'both' ? '🔔+⏰ Both' : pref === 'alarm' ? '⏰ Alarm Only' : '🔔 Notification';
                  return (
                    <Pressable
                      key={pref}
                      style={[
                        styles.chip,
                        isSelected && {
                          backgroundColor: colors.primary,
                          borderColor: colors.primary,
                        },
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setTemplate((prev) => ({ ...prev, reminderPref: pref }));
                      }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          isSelected && { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold' },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Visibility */}
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>DEFAULT VISIBILITY</Text>
            <View style={styles.chipRow}>
              {(['onlyMe', 'friends'] as const).map((vis) => {
                const isSelected = template.visibility === vis;
                return (
                  <Pressable
                    key={vis}
                    style={[
                      styles.chip,
                      { flex: 1 },
                      isSelected && {
                        backgroundColor: colors.secondary,
                        borderColor: colors.secondary,
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync();
                      setTemplate((prev) => ({ ...prev, visibility: vis }));
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        isSelected && { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold' },
                      ]}
                    >
                      {vis === 'onlyMe' ? '🔒 Only Me' : '👥 Share with Friends'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Optional Default Location */}
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>DEFAULT LOCATION (OPTIONAL)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Office / Home / Campus"
              placeholderTextColor={colors.textSecondary}
              value={template.locationText || ''}
              onChangeText={(val) => setTemplate((prev) => ({ ...prev, locationText: val }))}
            />

            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Footer Actions */}
          <View style={[styles.footer, { paddingBottom: bottomPadding }]}>
            <Pressable style={styles.resetBtn} onPress={handleReset}>
              <RotateCcw color={colors.textSecondary} size={15} strokeWidth={2} />
              <Text style={styles.resetBtnText}>Reset</Text>
            </Pressable>

            <Pressable
              style={[styles.saveBtn, loading && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={loading}
            >
              <Check color="#FFFFFF" size={17} strokeWidth={2.5} />
              <Text style={styles.saveBtnText}>Save Defaults</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const getStyles = (colors: ColorTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      justifyContent: 'flex-end',
    },
    backdrop: {
      flex: 1,
    },
    card: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      height: '84%',
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 0,
      borderTopWidth: 1,
      borderColor: colors.border,
      flexDirection: 'column',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    headerIconBadge: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontFamily: 'Poppins_700Bold',
      fontSize: 16,
      color: colors.text,
    },
    subtitle: {
      fontFamily: 'Poppins_400Regular',
      fontSize: 11,
      color: colors.textSecondary,
    },
    closeBtn: {
      padding: 6,
    },
    scroll: {
      flex: 1,
      marginTop: 12,
    },
    autoApplyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 10,
    },
    sectionTitle: {
      fontFamily: 'Poppins_700Bold',
      fontSize: 11,
      letterSpacing: 0.8,
      color: colors.textSecondary,
      marginBottom: 8,
    },
    helperText: {
      fontFamily: 'Poppins_400Regular',
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    chipGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBackground || colors.surface,
    },
    chipText: {
      fontFamily: 'Poppins_500Medium',
      fontSize: 12,
      color: colors.text,
    },
    priorityChip: {
      flex: 1,
      minWidth: 70,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBackground || colors.surface,
    },
    priorityChipText: {
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 11,
      color: colors.textSecondary,
    },
    colorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    colorCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    colorCircleSelected: {
      borderWidth: 3,
      borderColor: '#FFFFFF',
      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 4,
    },
    textInput: {
      fontFamily: 'Poppins_500Medium',
      fontSize: 13,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: colors.inputBackground || colors.surface,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingTop: 14,
      borderTopWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    resetBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.inputBackground || colors.surface,
      gap: 6,
    },
    resetBtnText: {
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 13,
      color: colors.textSecondary,
    },
    saveBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: colors.secondary,
      gap: 8,
      shadowColor: colors.secondary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 4,
    },
    saveBtnText: {
      fontFamily: 'Poppins_700Bold',
      fontSize: 14,
      color: '#FFFFFF',
      letterSpacing: 0.2,
    },
  });
