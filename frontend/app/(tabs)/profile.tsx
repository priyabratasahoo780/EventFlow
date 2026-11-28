import { useState } from 'react';
import { 
  View, Text, StyleSheet, Pressable, Alert, Share, 
  Image, ActivityIndicator, TextInput, ScrollView, Modal 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../store/useAuthStore';
import { generateSecureUniqueId } from '../../services/secureStorage';
import { useThemeStore } from '../../store/useThemeStore';
import { ColorTheme } from '../../constants/theme';
import { useResponsive } from '../../constants/responsive';
import { 
  Copy, Share2, LogOut, Camera, Image as ImageIcon, 
  Edit3, Check, Trash2, X, RefreshCw, SlidersHorizontal 
} from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from '../../services/haptics';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import api, { resolveMediaUrl } from '../../services/api';
import { saveMediaToDevice, deleteLocalMediaIfOwned, uploadMediaToCloud } from '../../services/localMediaService';
import { LinearGradient } from 'expo-linear-gradient';
import DefaultTaskTemplateModal from '../../components/DefaultTaskTemplateModal';

export default function ProfileScreen() {
  const { user, logout, updateUserProfile } = useAuthStore();
  const { getColors } = useThemeStore();
  const { containerStyle } = useResponsive();
  const colors = getColors();
  const styles = getStyles(colors);
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [showDefaultsModal, setShowDefaultsModal] = useState(false);

  if (!user) return null;

  const userInitial = (user.name?.charAt(0) || user.email?.charAt(0) || 'U').toUpperCase();
  const hasValidPhoto = !!user.profilePhoto && !user.profilePhoto.includes('unsplash.com');

  const copyId = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Clipboard.setStringAsync(user.uniqueId);
    Alert.alert('Copied!', 'Unique ID copied to clipboard');
  };

  const shareId = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Share.share({
        message: `Add me on EventFlow using my Unique ID: ${user.uniqueId}`,
        title: 'Share Unique ID',
      });
    } catch (e) {
      console.log(e);
    }
  };

  const saveProfilePhoto = async (asset: ImagePicker.ImagePickerAsset) => {
    setUploading(true);
    setShowPhotoModal(false);

    try {
      const previousPhoto = user?.profilePhoto;
      // 1. Immediately cache photo on local device for instant preview
      const localUri = await saveMediaToDevice(asset.uri, 'profile');

      if (previousPhoto && previousPhoto !== localUri && previousPhoto.startsWith('file://')) {
        await deleteLocalMediaIfOwned(previousPhoto);
      }

      // Update local state immediately so user sees their new avatar with zero delay
      await updateUserProfile({ profilePhoto: localUri });

      // 2. Upload to Cloud / Server so photo is permanently saved in MongoDB
      try {
        const cloudUrl = await uploadMediaToCloud(localUri, 'image');
        if (cloudUrl) {
          await api.put('/users/profile', { profilePhoto: cloudUrl });
          await updateUserProfile({ profilePhoto: cloudUrl });
        }
      } catch (uploadErr) {
        console.warn('[Profile] Cloud sync delayed, kept local photo:', uploadErr);
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Profile Photo Updated! ✨', 'Your profile photo has been saved permanently.');
    } catch (_err: any) {
      Alert.alert('Save Error', 'Could not save profile photo. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  // 1. Take Photo with Camera
  const takePhotoWithCamera = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Please allow camera permissions to take a profile picture.');
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await saveProfilePhoto(result.assets[0]);
      }
    } catch (err) {
      console.warn('Camera error:', err);
    }
  };

  // 2. Pick Image from Gallery
  const pickFromGallery = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Please allow photo gallery permissions to choose a picture.');
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await saveProfilePhoto(result.assets[0]);
      }
    } catch (err) {
      console.warn('Gallery pick error:', err);
    }
  };

  // 3. Remove Photo
  const removePhoto = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowPhotoModal(false);
    setUploading(true);

    try {
      await deleteLocalMediaIfOwned(user?.profilePhoto);
      await updateUserProfile({ profilePhoto: '' });
      try {
        await api.put('/users/profile', { profilePhoto: '' });
      } catch (_e) {}
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setUploading(false);
    }
  };

  const handleRegenerateId = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const newId = generateSecureUniqueId();

    await updateUserProfile({ uniqueId: newId });
    try {
      await api.post('/auth/sync', { uniqueId: newId });
    } catch {}

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('New Unique ID Generated! ✨', `Your 8-character Unique ID is:\n\n${newId}`);
  };

  const handleSaveName = async () => {
    if (!nameInput.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await updateUserProfile({ name: nameInput.trim() });
      try {
        await api.put('/users/profile', { name: nameInput.trim() });
      } catch (e) {}
      setIsEditingName(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Alert.alert('Error', 'Could not update name');
    }
  };

  const handleLogout = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await logout();
    router.replace('/(auth)/welcome');
  };

  return (
    <View style={styles.root}>
      {/* Soft Glow Background */}
      <View style={styles.bgGlow} />

      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.headerBox}>
          <Text style={styles.header}>PROFILE</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, containerStyle]}>
          
          <View style={styles.content}>
            <View style={styles.premiumCard}>
              {/* Avatar with Interactive Edit Badge */}
              <View style={styles.avatarWrapper}>
                <Pressable 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setShowPhotoModal(true);
                  }} 
                  disabled={uploading}
                >
                  <View style={styles.avatarContainer}>
                    {uploading ? (
                      <View style={styles.avatarFallback}>
                        <ActivityIndicator size="large" color={colors.secondary} />
                      </View>
                    ) : hasValidPhoto ? (
                      <Image source={{ uri: resolveMediaUrl(user.profilePhoto) }} style={styles.avatarImage} />
                    ) : (
                      <LinearGradient colors={[colors.primary, '#3F35C8']} style={styles.avatarFallback}>
                        <Text style={styles.avatarText}>{userInitial}</Text>
                      </LinearGradient>
                    )}
                  </View>

                  <View style={styles.cameraIconBadge}>
                    <Camera color="#FFF" size={14} strokeWidth={2.5} />
                  </View>
                </Pressable>
              </View>

              {hasValidPhoto && (
                <Pressable onPress={removePhoto} style={styles.removePhotoBtn}>
                  <Trash2 color={colors.error} size={14} strokeWidth={2.2} />
                  <Text style={styles.removePhotoText}>Remove Photo</Text>
                </Pressable>
              )}

              {/* Editable Name */}
              {isEditingName ? (
                <View style={styles.editNameRow}>
                  <TextInput
                    style={styles.nameInput}
                    value={nameInput}
                    onChangeText={setNameInput}
                    placeholder="Your Name"
                    placeholderTextColor={colors.textSecondary}
                    autoFocus
                  />
                  <Pressable onPress={handleSaveName} style={styles.saveNameBtn}>
                    <LinearGradient colors={[colors.success, colors.success]} style={styles.saveNameGrad}>
                      <Check color="#FFF" size={16} strokeWidth={2.5} />
                    </LinearGradient>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => setIsEditingName(true)} style={styles.nameRow}>
                  <Text style={styles.name}>{user.name}</Text>
                  <Edit3 color={colors.textSecondary} size={14} strokeWidth={2.2} style={{ marginTop: 2 }} />
                </Pressable>
              )}

              <Text style={styles.username}>@{user.username || user.email.split('@')[0]}</Text>
              <Text style={styles.email}>{user.email}</Text>
              
              {/* Unique ID Box with Refresh Button */}
              <View style={styles.idBox}>
                <View style={styles.idHeaderRow}>
                  <Text style={styles.idLabel}>YOUR UNIQUE ID</Text>
                  <Pressable onPress={handleRegenerateId} style={styles.refreshIdBtn}>
                    <RefreshCw color={colors.secondary} size={12} strokeWidth={2.5} />
                    <Text style={styles.refreshIdText}>Refresh ID</Text>
                  </Pressable>
                </View>
                <Text style={styles.uniqueId}>{user.uniqueId}</Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionRow}>
                <Pressable style={styles.actionBtn} onPress={copyId}>
                  <Copy color={colors.text} size={18} strokeWidth={2} />
                  <Text style={styles.actionText}>Copy ID</Text>
                </Pressable>
                
                <Pressable style={styles.actionBtn} onPress={shareId}>
                  <Share2 color={colors.text} size={18} strokeWidth={2} />
                  <Text style={styles.actionText}>Share ID</Text>
                </Pressable>
              </View>

              {/* Default Task Template Option — Premium Settings Row */}
              <Pressable
                style={({ pressed }) => [
                  styles.defaultsBtn,
                  pressed && { transform: [{ scale: 0.975 }], opacity: 0.82 },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowDefaultsModal(true);
                }}
              >
                {/* Left orange accent bar */}
                <View style={styles.defaultsAccentBar} />
                {/* Icon badge */}
                <View style={styles.defaultsIconBadge}>
                  <SlidersHorizontal color="#FFFFFF" size={18} strokeWidth={2.5} />
                </View>
                {/* Text block */}
                <View style={styles.defaultsTextBlock}>
                  <Text style={styles.defaultsBtnText}>Customize Task Defaults</Text>
                  <Text style={styles.defaultsBtnSub}>Set category, priority & reminders</Text>
                </View>
                {/* Right chevron */}
                <View style={styles.defaultsChevron}>
                  <Text style={styles.defaultsChevronText}>›</Text>
                </View>
              </Pressable>
            </View>

            {/* Premium Logout Button */}
            <Pressable
              style={({ pressed }) => [styles.logoutBtn, pressed && { transform: [{ scale: 0.975 }], opacity: 0.82 }]}
              onPress={handleLogout}
            >
              <LinearGradient
                colors={['#D93025', '#B71C1C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoutBtnGradient}
              >
                <View style={styles.logoutBtnIconWrap}>
                  <LogOut color="#FFFFFF" size={18} strokeWidth={2.5} />
                </View>
                <Text style={styles.logoutBtnText}>Log Out</Text>
              </LinearGradient>
            </Pressable>
          </View>
        </ScrollView>

        {/* Interactive Photo Selection Modal (Camera vs Gallery) */}
        <DefaultTaskTemplateModal
          visible={showDefaultsModal}
          onClose={() => setShowDefaultsModal(false)}
        />

        <Modal
          visible={showPhotoModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPhotoModal(false)}
        >
          <View style={styles.modalOverlay}>
            <Pressable style={{flex: 1}} onPress={() => setShowPhotoModal(false)} />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>UPDATE PHOTO</Text>
                <Pressable onPress={() => setShowPhotoModal(false)} style={styles.modalCloseBtn}>
                  <X color={colors.textSecondary} size={20} strokeWidth={2.5} />
                </Pressable>
              </View>

              <View style={styles.modalOptionsContainer}>
                {/* Option 1: Take Photo */}
                <Pressable style={styles.modalOptionBtn} onPress={takePhotoWithCamera}>
                  <View style={[styles.modalOptionIconBox, { backgroundColor: colors.primaryLight }]}>
                    <Camera color={colors.primary} size={20} strokeWidth={2.5} />
                  </View>
                  <View style={styles.modalOptionTextCol}>
                    <Text style={styles.modalOptionTitle}>Take Photo</Text>
                    <Text style={styles.modalOptionSub}>Use your phone camera</Text>
                  </View>
                </Pressable>

                {/* Option 2: Choose from Gallery */}
                <Pressable style={styles.modalOptionBtn} onPress={pickFromGallery}>
                  <View style={[styles.modalOptionIconBox, { backgroundColor: colors.secondaryLight }]}>
                    <ImageIcon color={colors.secondary} size={20} strokeWidth={2.5} />
                  </View>
                  <View style={styles.modalOptionTextCol}>
                    <Text style={styles.modalOptionTitle}>Choose from Gallery</Text>
                    <Text style={styles.modalOptionSub}>Upload from device photos</Text>
                  </View>
                </Pressable>

                {/* Option 3: Remove Photo (if set) */}
                {hasValidPhoto && (
                  <Pressable style={[styles.modalOptionBtn, styles.modalOptionDanger]} onPress={removePhoto}>
                    <View style={[styles.modalOptionIconBox, { backgroundColor: colors.dangerLight }]}>
                      <Trash2 color={colors.error} size={20} strokeWidth={2.5} />
                    </View>
                    <View style={styles.modalOptionTextCol}>
                      <Text style={[styles.modalOptionTitle, { color: colors.error }]}>Remove Photo</Text>
                      <Text style={styles.modalOptionSub}>Switch back to initial avatar</Text>
                    </View>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

const getStyles = (colors: ColorTheme) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  bgGlow: {
    position: 'absolute',
    top: -50,
    right: -100,
    width: 300,
    height: 300,
    backgroundColor: colors.secondaryLight,
    opacity: 0.6,
    borderRadius: 150,
    transform: [{ scaleX: 1.5 }],
  },
  container: {
    flex: 1,
  },
  headerBox: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  header: { 
    fontFamily: 'Poppins_800ExtraBold', 
    fontSize: 26, 
    color: colors.text, 
  },
  scroll: { 
    paddingBottom: 40 
  },
  content: { 
    padding: 20, 
    gap: 16 
  },
  premiumCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 4,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 10,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: 'hidden',
    backgroundColor: colors.secondaryLight,
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { 
    fontFamily: 'Poppins_800ExtraBold', 
    fontSize: 36, 
    color: colors.card,
    marginTop: 4,
  },
  cameraIconBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.secondary,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  removePhotoText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 11,
    color: colors.error,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  name: { 
    fontFamily: 'Poppins_700Bold', 
    fontSize: 22, 
    color: colors.text, 
    textAlign: 'center' 
  },
  editNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4,
  },
  nameInput: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
    color: colors.text,
    minWidth: 180,
  },
  saveNameBtn: {
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveNameGrad: {
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  username: { 
    fontFamily: 'Poppins_600SemiBold', 
    fontSize: 14, 
    color: colors.textSecondary, 
    marginBottom: 2 
  },
  email: { 
    fontFamily: 'Poppins_500Medium', 
    fontSize: 13, 
    color: colors.textSecondary, 
    marginBottom: 24 
  },
  idBox: { 
    width: '100%', 
    backgroundColor: colors.secondaryLight, 
    padding: 16, 
    borderRadius: 16, 
    alignItems: 'center', 
    marginBottom: 24 
  },
  idHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 6,
  },
  idLabel: { 
    fontFamily: 'Poppins_700Bold', 
    fontSize: 11, 
    color: colors.secondary, 
    letterSpacing: 0.8,
  },
  refreshIdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  refreshIdText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 10,
    color: colors.secondary,
  },
  uniqueId: { 
    fontFamily: 'Poppins_800ExtraBold', 
    fontSize: 24, 
    color: colors.text, 
    letterSpacing: 1.5,
  },
  actionRow: { 
    flexDirection: 'row', 
    gap: 12, 
    width: '100%' 
  },
  actionBtn: { 
    flex: 1, 
    backgroundColor: colors.card, 
    paddingVertical: 14, 
    borderRadius: 14, 
    borderWidth: 1, 
    borderColor: colors.border, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    gap: 8,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  actionText: { 
    fontFamily: 'Poppins_600SemiBold', 
    fontSize: 13, 
    color: colors.text 
  },
  defaultsBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: colors.card,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,122,0,0.20)',
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  defaultsAccentBar: {
    width: 5,
    alignSelf: 'stretch',
    backgroundColor: colors.secondary,
    borderTopLeftRadius: 18,
    borderBottomLeftRadius: 18,
  },
  defaultsIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 14,
    marginVertical: 14,
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 3,
  },
  defaultsTextBlock: {
    flex: 1,
    paddingLeft: 12,
    paddingVertical: 14,
  },
  defaultsBtnText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 13.5,
    color: colors.text,
    letterSpacing: 0.1,
  },
  defaultsBtnSub: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
    letterSpacing: 0.1,
  },
  defaultsChevron: {
    paddingRight: 16,
    paddingLeft: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  defaultsChevronText: {
    fontSize: 26,
    color: colors.textSecondary,
    lineHeight: 30,
    fontWeight: '300',
  },
  logoutBtn: {
    width: '100%',
    borderRadius: 20,
    marginTop: 20,
    shadowColor: '#B71C1C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 7,
    overflow: 'hidden',
  },
  logoutBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 17,
    gap: 10,
  },
  logoutBtnIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtnText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 15,
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontFamily: 'Poppins_800ExtraBold',
    fontSize: 16,
    color: colors.text,
    letterSpacing: 0.5,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalOptionsContainer: {
    gap: 12,
  },
  modalOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
  },
  modalOptionDanger: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  modalOptionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOptionTextCol: {
    flex: 1,
  },
  modalOptionTitle: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    color: colors.text,
  },
  modalOptionSub: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
