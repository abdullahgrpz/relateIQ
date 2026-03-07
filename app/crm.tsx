import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { TimelineVisualizer } from '@/components/ui/TimelineVisualizer';
import { useI18n } from '@/services/i18n';
import { hasPremiumAccess } from '@/services/monetization';
import { useRelateStore, UserProfile } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

type CrmTab = 'overview' | 'timeline' | 'tasks';
type Stage = NonNullable<UserProfile['stage']>;
type IssueStatus = NonNullable<UserProfile['issueStatus']>;
type Mood = NonNullable<UserProfile['mood']>;
type TaskPriority = 'high' | 'medium' | 'low';
type TaskKind = 'followup' | 'risk' | 'issue' | 'proposal';

type TimelineItem = {
    id: string;
    createdAt: string;
    type: 'analysis' | 'stage' | 'action' | 'contact' | 'created';
    title: string;
    detail: string;
    color: string;
    icon: keyof typeof Ionicons.glyphMap;
};

type GeneratedTask = {
    id: string;
    profileId: string;
    profileName: string;
    kind: TaskKind;
    title: string;
    detail: string;
    dueAt: string;
    priority: TaskPriority;
};

const STATUS_ORDER: IssueStatus[] = ['open', 'pending', 'resolved'];
const MOOD_ORDER: Mood[] = ['angry', 'frustrated', 'neutral', 'happy'];
const STAGE_ORDER: Stage[] = ['lead', 'meeting', 'proposal', 'negotiation', 'won', 'lost'];

const statusLabelKeys: Record<IssueStatus, string> = {
    open: 'crm.status.open',
    pending: 'crm.status.pending',
    resolved: 'crm.status.resolved',
};

const statusColor: Record<IssueStatus, string> = {
    open: '#FF5252',
    pending: '#FFC107',
    resolved: '#25D366',
};

const moodLabelKeys: Record<Mood, string> = {
    angry: 'crm.mood.angry',
    frustrated: 'crm.mood.frustrated',
    neutral: 'crm.mood.neutral',
    happy: 'crm.mood.happy',
};

const moodIcon: Record<Mood, keyof typeof Ionicons.glyphMap> = {
    angry: 'flame',
    frustrated: 'warning',
    neutral: 'remove-circle',
    happy: 'happy',
};

const stageLabelKeys: Record<Stage, string> = {
    lead: 'crm.stage.lead',
    meeting: 'crm.stage.meeting',
    proposal: 'crm.stage.proposal',
    negotiation: 'crm.stage.negotiation',
    won: 'crm.stage.won',
    lost: 'crm.stage.lost',
};

const stageColor: Record<Stage, string> = {
    lead: '#00F0FF',
    meeting: '#9D4EDD',
    proposal: '#FFD700',
    negotiation: '#FF9F1C',
    won: '#25D366',
    lost: '#FF5252',
};

const tabsKeys: { key: CrmTab; labelKey: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'overview', labelKey: 'crm.tab.overview', icon: 'grid' },
    { key: 'timeline', labelKey: 'crm.tab.timeline', icon: 'git-network' },
    { key: 'tasks', labelKey: 'crm.tab.tasks', icon: 'checkmark-done' },
];

const nextFrom = <T,>(order: readonly T[], current: T): T => {
    const idx = order.indexOf(current);
    if (idx < 0 || idx === order.length - 1) return order[0];
    return order[idx + 1];
};

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

const parseDealValue = (raw: string): number | undefined => {
    const cleaned = raw.replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
    return parsed;
};

const formatCurrency = (value: number): string => `₺${Math.round(value).toLocaleString('tr-TR')}`;

const safeDate = (iso?: string): Date | null => {
    if (!iso) return null;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
};

const daysSince = (iso?: string): number | undefined => {
    const date = safeDate(iso);
    if (!date) return undefined;
    const diff = Date.now() - date.getTime();
    return Math.floor(diff / (24 * 60 * 60 * 1000));
};

const formatRelativeDate = (iso: string | undefined, t: (key: string, interpolate?: any) => string): string => {
    const date = safeDate(iso);
    if (!date) return t('crm.date.noRecord');
    const diff = daysSince(iso) ?? 0;
    if (diff <= 0) return t('crm.date.today');
    if (diff === 1) return t('crm.date.yesterday');
    if (diff < 7) return t('crm.date.daysAgo').replace('{{days}}', String(diff));
    return date.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
};

const computeHealthScore = (profile: UserProfile): number => {
    let score = 82;

    const riskScore = clamp(profile.riskScore ?? 45, 0, 100);
    score -= riskScore * 0.45;

    const status = profile.issueStatus ?? 'open';
    if (status === 'open') score -= 16;
    if (status === 'pending') score -= 8;
    if (status === 'resolved') score += 9;

    const mood = profile.mood ?? 'neutral';
    if (mood === 'angry') score -= 15;
    if (mood === 'frustrated') score -= 10;
    if (mood === 'happy') score += 8;

    const lastTouch = profile.lastContactAt ?? profile.lastAnalysis;
    const staleDays = daysSince(lastTouch);
    if (typeof staleDays === 'number') {
        if (staleDays >= 3) score -= 8;
        if (staleDays >= 7) score -= 12;
        if (staleDays <= 1) score += 4;
    }

    const stage = profile.stage ?? 'lead';
    if (stage === 'negotiation') score -= 4;
    if (stage === 'won') score += 12;
    if (stage === 'lost') score -= 12;

    return clamp(Math.round(score), 1, 99);
};

const sortTasks = (tasks: GeneratedTask[]): GeneratedTask[] => {
    const priorityOrder: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return [...tasks].sort((a, b) => {
        const p = priorityOrder[a.priority] - priorityOrder[b.priority];
        if (p !== 0) return p;
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    });
};

export default function CrmScreen() {
    const { t } = useI18n();
    const router = useRouter();
    const [name, setName] = useState('');
    const [company, setCompany] = useState('');
    const [dealValue, setDealValue] = useState('');
    const [nextActionInput, setNextActionInput] = useState('');
    const [searchText, setSearchText] = useState('');
    const [activeTab, setActiveTab] = useState<CrmTab>('overview');
    const [focusProfileId, setFocusProfileId] = useState<string | null>(null);
    const [showTimelineModal, setShowTimelineModal] = useState(false);
    const [showAddForm, setShowAddForm] = useState(false);

    const {
        profiles,
        analysisHistory,
        addProfile,
        updateProfile,
        setSelectedProfile,
        setAnalysisMode,
        quota,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
    } = useRelateStore();

    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });

    const allBusinessProfiles = useMemo(
        () => profiles.filter((p) => p.type === 'business'),
        [profiles]
    );

    const filteredBusinessProfiles = useMemo(() => {
        const query = searchText.trim().toLowerCase();
        if (!query) return allBusinessProfiles;
        return allBusinessProfiles.filter((p) => {
            const haystack = `${p.name} ${p.businessType ?? ''} ${p.nextAction ?? ''}`.toLowerCase();
            return haystack.includes(query);
        });
    }, [allBusinessProfiles, searchText]);

    const selectedProfile = useMemo(() => {
        if (!allBusinessProfiles.length) return null;
        return allBusinessProfiles.find((p) => p.id === focusProfileId) ?? allBusinessProfiles[0];
    }, [allBusinessProfiles, focusProfileId]);

    const expectedRevenue = useMemo(
        () => allBusinessProfiles.reduce((sum, profile) => {
            const amount = profile.expectedValue ?? 0;
            const probability = clamp(profile.closeProbability ?? 35, 0, 100) / 100;
            return sum + amount * probability;
        }, 0),
        [allBusinessProfiles]
    );

    const activeCustomers = useMemo(
        () => allBusinessProfiles.filter((p) => {
            const stage = p.stage ?? 'lead';
            return stage !== 'won' && stage !== 'lost';
        }).length,
        [allBusinessProfiles]
    );

    const riskyCustomers = useMemo(
        () => allBusinessProfiles.filter((p) => {
            const health = computeHealthScore(p);
            return health < 45 || (p.issueStatus ?? 'open') === 'open';
        }).length,
        [allBusinessProfiles]
    );

    const pipelineCounts = useMemo(() => {
        const base: Record<Stage, number> = {
            lead: 0,
            meeting: 0,
            proposal: 0,
            negotiation: 0,
            won: 0,
            lost: 0,
        };
        allBusinessProfiles.forEach((p) => {
            const stage = p.stage ?? 'lead';
            base[stage] += 1;
        });
        return base;
    }, [allBusinessProfiles]);

    const generatedTasks = useMemo(() => {
        const tasks: GeneratedTask[] = [];
        const now = new Date();
        const todayIso = now.toISOString();
        const tomorrowIso = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

        allBusinessProfiles.forEach((profile) => {
            const status = profile.issueStatus ?? 'open';
            const stage = profile.stage ?? 'lead';
            const risk = profile.riskScore ?? 50;
            const staleDays = daysSince(profile.lastContactAt ?? profile.lastAnalysis);
            const probability = profile.closeProbability ?? 35;

            if (typeof staleDays !== 'number' || staleDays >= 2) {
                tasks.push({
                    id: `${profile.id}-followup`,
                    profileId: profile.id,
                    profileName: profile.name,
                    kind: 'followup',
                    title: t('crm.task.followup.title'),
                    detail: typeof staleDays === 'number'
                        ? t('crm.task.followup.detail.days').replace('{{name}}', profile.name).replace('{{days}}', String(staleDays))
                        : t('crm.task.followup.detail.noContact').replace('{{name}}', profile.name),
                    dueAt: todayIso,
                    priority: typeof staleDays === 'number' && staleDays >= 5 ? 'high' : 'medium',
                });
            }

            if (risk >= 70) {
                tasks.push({
                    id: `${profile.id}-risk`,
                    profileId: profile.id,
                    profileName: profile.name,
                    kind: 'risk',
                    title: t('crm.task.risk.title'),
                    detail: t('crm.task.risk.detail').replace('{{risk}}', String(risk)),
                    dueAt: todayIso,
                    priority: 'high',
                });
            }

            if (status === 'open') {
                tasks.push({
                    id: `${profile.id}-issue`,
                    profileId: profile.id,
                    profileName: profile.name,
                    kind: 'issue',
                    title: t('crm.task.issue.title'),
                    detail: t('crm.task.issue.detail'),
                    dueAt: tomorrowIso,
                    priority: 'medium',
                });
            }

            if (stage === 'proposal' && probability < 50) {
                tasks.push({
                    id: `${profile.id}-proposal`,
                    profileId: profile.id,
                    profileName: profile.name,
                    kind: 'proposal',
                    title: t('crm.task.proposal.title'),
                    detail: t('crm.task.proposal.detail'),
                    dueAt: tomorrowIso,
                    priority: 'medium',
                });
            }
        });

        return sortTasks(tasks);
    }, [allBusinessProfiles, t]);

    const dueTodayCount = useMemo(() => {
        const today = new Date().toDateString();
        return generatedTasks.filter((task) => new Date(task.dueAt).toDateString() === today).length;
    }, [generatedTasks]);

    const timelineItems = useMemo<TimelineItem[]>(() => {
        if (!selectedProfile) return [];

        const analysisEvents = analysisHistory
            .filter((report) => report.profileId === selectedProfile.id)
            .map((report) => ({
                id: `analysis-${report.id}`,
                createdAt: report.createdAt,
                type: 'analysis' as const,
                title: t('crm.timeline.analysis.title').replace('{{risk}}', String(report.riskScore)),
                detail: report.summary,
                color: report.riskScore > 70 ? '#FF5252' : report.riskScore > 40 ? '#FFC107' : '#25D366',
                icon: 'analytics' as const,
            }));

        const stage = selectedProfile.stage ?? 'lead';
        const markerBaseDate = selectedProfile.lastAnalysis ?? selectedProfile.lastContactAt ?? new Date().toISOString();

        const items: TimelineItem[] = [
            ...analysisEvents,
            {
                id: `stage-${selectedProfile.id}`,
                createdAt: markerBaseDate,
                type: 'stage',
                title: t('crm.timeline.stage.title').replace('{{stage}}', t(stageLabelKeys[stage])),
                detail: t('crm.timeline.stage.detail').replace('{{name}}', selectedProfile.name).replace('{{stage}}', t(stageLabelKeys[stage])),
                color: stageColor[stage],
                icon: 'git-branch',
            },
        ];

        if (selectedProfile.lastContactAt) {
            items.push({
                id: `contact-${selectedProfile.id}`,
                createdAt: selectedProfile.lastContactAt,
                type: 'contact',
                title: t('crm.timeline.contact.title'),
                detail: t('crm.timeline.contact.detail').replace('{{name}}', selectedProfile.name).replace('{{date}}', formatRelativeDate(selectedProfile.lastContactAt, t)),
                color: '#00F0FF',
                icon: 'call',
            });
        }

        if (selectedProfile.nextAction) {
            items.push({
                id: `action-${selectedProfile.id}`,
                createdAt: markerBaseDate,
                type: 'action',
                title: t('crm.timeline.action.title'),
                detail: selectedProfile.nextAction,
                color: '#FFD700',
                icon: 'flash',
            });
        }

        // Add a 'profile created' event if available
        const profileCreatedAt = selectedProfile.createdAt;
        if (profileCreatedAt) {
            items.push({
                id: `${selectedProfile.id}-created`,
                title: t('crm.timeline.created.title'),
                detail: t('crm.timeline.created.detail').replace('{{name}}', selectedProfile.name),
                createdAt: profileCreatedAt,
                icon: 'person-add',
                color: '#B1A8D9',
                type: 'created',
            });
        }


        return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [selectedProfile, analysisHistory, t]);

    const selectedProfileReports = useMemo(() => {
        if (!selectedProfile) return [];
        return analysisHistory.filter((r) => r.profileId === selectedProfile.id);
    }, [selectedProfile, analysisHistory]);

    const addCustomer = () => {
        const trimmedName = name.trim();
        if (!trimmedName) return;

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const now = new Date().toISOString();
        addProfile({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: trimmedName,
            type: 'business',
            icon: 'storefront',
            color: '#00F0FF',
            analysisCount: 0,
            businessType: company.trim() || undefined,
            issueStatus: 'open',
            mood: 'neutral',
            stage: 'lead',
            expectedValue: parseDealValue(dealValue),
            closeProbability: 35,
            nextAction: nextActionInput.trim() || 'İlk temas mesajını gönder',
            lastContactAt: now,
            createdAt: now, // Add createdAt for new profiles
        });

        setName('');
        setCompany('');
        setDealValue('');
        setNextActionInput('');
        setShowAddForm(false);
    };

    const startBusinessAnalysis = (profileId: string) => {
        setAnalysisMode('business');
        setSelectedProfile(profileId);
        router.push('/upload-business' as any);
    };

    const cycleStage = (profile: UserProfile) => {
        const currentStage = profile.stage ?? 'lead';
        const nextStage = nextFrom(STAGE_ORDER, currentStage);
        const patch: Partial<UserProfile> = { stage: nextStage };

        if (nextStage === 'won') {
            patch.closeProbability = 100;
            patch.issueStatus = 'resolved';
            patch.nextAction = 'Satış kapandı. Onboarding başlat.';
        }

        if (nextStage === 'lost') {
            patch.closeProbability = 0;
            patch.nextAction = 'Kaybedilen fırsatı analiz et ve 30 gün sonra tekrar dene.';
        }

        updateProfile(profile.id, patch);
        Haptics.selectionAsync();
    };

    const toggleEnhancedTask = (profileId: string, taskId: string) => {
        const profile = allBusinessProfiles.find(p => p.id === profileId);
        if (!profile || !profile.tasks) return;

        const updatedTasks = profile.tasks.map(t =>
            t.id === taskId ? { ...t, isCompleted: !t.isCompleted } : t
        );

        updateProfile(profileId, { tasks: updatedTasks });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <Ionicons name="chevron-back" size={28} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>İş CRM Pro</Text>
                    <View style={styles.proBadge}>
                        <Ionicons name="diamond" size={13} color={isPremiumActive ? '#FFD700' : '#B1A8D9'} />
                        <Text style={[styles.proBadgeText, isPremiumActive && { color: '#FFD700' }]}>
                            {isPremiumActive ? 'PRO' : 'FREE'}
                        </Text>
                    </View>
                </View>

                <View style={styles.tabRow}>
                    {tabsKeys.map((tab) => (
                        <TouchableOpacity
                            key={tab.key}
                            style={[styles.tabChip, activeTab === tab.key && styles.tabChipActive]}
                            onPress={() => setActiveTab(tab.key)}
                        >
                            <Ionicons
                                name={tab.icon}
                                size={14}
                                color={activeTab === tab.key ? '#00F0FF' : '#B1A8D9'}
                            />
                            <Text style={[styles.tabChipText, activeTab === tab.key && styles.tabChipTextActive]}>
                                {t(tab.labelKey)}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    {activeTab === 'overview' && (
                        <>
                            <Animated.View entering={FadeInDown.duration(450)}>
                                <GlassCard style={styles.createCard}>
                                    <TouchableOpacity
                                        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                                        onPress={() => setShowAddForm(!showAddForm)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={styles.cardTitle}>Yeni Müşteri Ekle</Text>
                                        <Ionicons name={showAddForm ? 'chevron-up' : 'chevron-down'} size={20} color="#B1A8D9" />
                                    </TouchableOpacity>

                                    {showAddForm && (
                                        <Animated.View entering={FadeInDown.duration(300)} style={{ gap: 12, marginTop: 16 }}>
                                            <TextInput
                                                value={name}
                                                onChangeText={setName}
                                                placeholder="Müşteri adı"
                                                placeholderTextColor="rgba(177, 168, 217, 0.45)"
                                                style={styles.input}
                                            />
                                            <TextInput
                                                value={company}
                                                onChangeText={setCompany}
                                                placeholder="Şirket (opsiyonel)"
                                                placeholderTextColor="rgba(177, 168, 217, 0.45)"
                                                style={styles.input}
                                            />
                                            <View style={styles.row}>
                                                <TextInput
                                                    value={dealValue}
                                                    onChangeText={setDealValue}
                                                    placeholder="Potansiyel gelir (₺)"
                                                    keyboardType="number-pad"
                                                    placeholderTextColor="rgba(177, 168, 217, 0.45)"
                                                    style={[styles.input, styles.rowInput]}
                                                />
                                                <TextInput
                                                    value={nextActionInput}
                                                    onChangeText={setNextActionInput}
                                                    placeholder="Sonraki adım"
                                                    placeholderTextColor="rgba(177, 168, 217, 0.45)"
                                                    style={[styles.input, styles.rowInput]}
                                                />
                                            </View>
                                            <NeonButton title="Müşteriyi Kaydet" onPress={addCustomer} fullWidth />
                                        </Animated.View>
                                    )}
                                </GlassCard>
                            </Animated.View>

                            <Animated.View entering={FadeInUp.delay(80).duration(450)} style={styles.kpiGrid}>
                                <GlassCard style={styles.kpiCard}>
                                    <Text style={styles.kpiValue}>{activeCustomers}</Text>
                                    <Text style={styles.kpiLabel}>Aktif Müşteri</Text>
                                </GlassCard>
                                <GlassCard style={styles.kpiCard}>
                                    <Text style={[styles.kpiValue, { color: '#FF5252' }]}>{riskyCustomers}</Text>
                                    <Text style={styles.kpiLabel}>Riskli Müşteri</Text>
                                </GlassCard>
                                <GlassCard style={styles.kpiCard}>
                                    <Text style={[styles.kpiValue, { color: '#FFD700' }]}>{dueTodayCount}</Text>
                                    <Text style={styles.kpiLabel}>Bugün Follow-up</Text>
                                </GlassCard>
                                <GlassCard style={styles.kpiCard}>
                                    <Text style={[styles.kpiValue, { fontSize: 18 }]}>{formatCurrency(expectedRevenue)}</Text>
                                    <Text style={styles.kpiLabel}>Beklenen Gelir</Text>
                                </GlassCard>
                            </Animated.View>

                            <Animated.View entering={FadeInUp.delay(120).duration(450)} style={styles.pipelineWrap}>
                                <Text style={styles.sectionLabel}>PIPELINE</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pipelineRow}>
                                    {STAGE_ORDER.map((stage) => (
                                        <View key={stage} style={[styles.pipelineChip, { borderColor: `${stageColor[stage]}55` }]}>
                                            <Text style={[styles.pipelineChipValue, { color: stageColor[stage] }]}>{pipelineCounts[stage]}</Text>
                                            <Text style={styles.pipelineChipLabel}>{t(stageLabelKeys[stage])}</Text>
                                        </View>
                                    ))}
                                </ScrollView>
                            </Animated.View>

                            <View style={styles.searchRow}>
                                <Ionicons name="search" size={16} color="#B1A8D9" />
                                <TextInput
                                    value={searchText}
                                    onChangeText={setSearchText}
                                    placeholder="Müşteri ara veya sonraki adım ara..."
                                    placeholderTextColor="rgba(177, 168, 217, 0.45)"
                                    style={styles.searchInput}
                                />
                            </View>

                            <Text style={styles.sectionLabel}>MÜŞTERİ LİSTESİ</Text>
                            {filteredBusinessProfiles.length === 0 ? (
                                <GlassCard style={styles.emptyCard}>
                                    <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(157, 78, 221, 0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                                        <Ionicons name="briefcase-outline" size={32} color="#9D4EDD" />
                                    </View>
                                    <Text style={styles.emptyTitle}>CRM Henüz Boş</Text>
                                    <Text style={[styles.emptyDesc, { paddingHorizontal: 16, marginBottom: 8 }]}>
                                        Burası senin akıllı satış asistanın. Müşteri görüşmelerini analiz ettikçe burası fırsatlar, sonraki adımlar ve risklerle otomatik olarak dolacak.
                                    </Text>

                                    <TouchableOpacity style={{ marginTop: 8, width: '100%', maxWidth: 240 }} onPress={() => { router.push('/upload-business' as any); }}>
                                        <LinearGradient colors={['#7C3AED', '#EC4899']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingVertical: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                            <Ionicons name="flash" size={18} color="#fff" />
                                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Satış Görüşmesi Yükle</Text>
                                        </LinearGradient>
                                    </TouchableOpacity>

                                    <TouchableOpacity style={[styles.emptyCta, { marginTop: 12 }]} onPress={() => setShowAddForm(true)}>
                                        <Ionicons name="add" size={16} color="#00F0FF" />
                                        <Text style={{ color: '#00F0FF', fontWeight: '700', fontSize: 13 }}>Manuel Müşteri Ekle</Text>
                                    </TouchableOpacity>
                                </GlassCard>
                            ) : (
                                filteredBusinessProfiles.map((profile, index) => {
                                    const issueStatus = profile.issueStatus ?? 'open';
                                    const mood = profile.mood ?? 'neutral';
                                    const stage = profile.stage ?? 'lead';
                                    const healthScore = computeHealthScore(profile);
                                    const probability = clamp(profile.closeProbability ?? 35, 0, 100);
                                    const potentialValue = profile.expectedValue ?? 0;
                                    const expected = potentialValue * (probability / 100);

                                    return (
                                        <Animated.View key={profile.id} entering={FadeInUp.delay(160 + index * 60).duration(420)}>
                                            <GlassCard style={styles.customerCard}>
                                                <View style={styles.customerHeader}>
                                                    <View style={[styles.avatar, { backgroundColor: `${profile.color}20` }]}>
                                                        <Ionicons name={(profile.icon as any) ?? 'storefront'} size={20} color={profile.color} />
                                                    </View>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={styles.customerName}>{profile.name}</Text>
                                                        <Text style={styles.customerMeta}>
                                                            {profile.businessType || 'Şirket belirtilmedi'} • Son temas {formatRelativeDate(profile.lastContactAt ?? profile.lastAnalysis, t)}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <View style={styles.badgesRow}>
                                                    <View style={[styles.badge, { backgroundColor: `${stageColor[stage]}20` }]}>
                                                        <Text style={[styles.badgeText, { color: stageColor[stage] }]}>{t(stageLabelKeys[stage])}</Text>
                                                    </View>
                                                    <View style={[styles.badge, { backgroundColor: `${statusColor[issueStatus]}20` }]}>
                                                        <Text style={[styles.badgeText, { color: statusColor[issueStatus] }]}>{t(statusLabelKeys[issueStatus])}</Text>
                                                    </View>
                                                    <View style={styles.badge}>
                                                        <Ionicons name={moodIcon[mood]} size={12} color="#00F0FF" />
                                                        <Text style={styles.badgeText}>{t(moodLabelKeys[mood])}</Text>
                                                    </View>
                                                </View>

                                                <View style={styles.healthRow}>
                                                    <Text style={styles.healthLabel}>Müşteri Sağlık Skoru</Text>
                                                    <Text style={[styles.healthValue, { color: healthScore < 45 ? '#FF5252' : healthScore < 65 ? '#FFC107' : '#25D366' }]}>
                                                        {healthScore}
                                                    </Text>
                                                </View>
                                                <View style={styles.healthTrack}>
                                                    <View
                                                        style={[
                                                            styles.healthFill,
                                                            {
                                                                width: `${healthScore}%`,
                                                                backgroundColor: healthScore < 45 ? '#FF5252' : healthScore < 65 ? '#FFC107' : '#25D366',
                                                            },
                                                        ]}
                                                    />
                                                </View>

                                                <View style={styles.metricsRow}>
                                                    <View style={styles.metricBox}>
                                                        <Text style={styles.metricLabel}>Potansiyel</Text>
                                                        <Text style={styles.metricValue}>{potentialValue ? formatCurrency(potentialValue) : '—'}</Text>
                                                    </View>
                                                    <View style={styles.metricBox}>
                                                        <Text style={styles.metricLabel}>Kapanış</Text>
                                                        <Text style={styles.metricValue}>%{probability}</Text>
                                                    </View>
                                                    <View style={styles.metricBox}>
                                                        <Text style={styles.metricLabel}>Beklenen</Text>
                                                        <Text style={styles.metricValue}>{expected ? formatCurrency(expected) : '—'}</Text>
                                                    </View>
                                                </View>

                                                <View style={styles.nextActionBox}>
                                                    <Ionicons name="flash" size={14} color="#FFD700" />
                                                    <Text style={styles.nextActionText}>
                                                        {profile.nextAction || 'Sonraki adım henüz belirlenmedi.'}
                                                    </Text>
                                                </View>

                                                <View style={styles.actionsRow}>
                                                    <TouchableOpacity style={styles.actionBtn} onPress={() => cycleStage(profile)}>
                                                        <Ionicons name="git-branch" size={15} color="#FFD700" />
                                                        <Text style={styles.actionText}>Aşama</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        style={styles.actionBtn}
                                                        onPress={() => updateProfile(profile.id, { issueStatus: nextFrom(STATUS_ORDER, issueStatus), mood: nextFrom(MOOD_ORDER, mood) })}
                                                    >
                                                        <Ionicons name="sync" size={15} color="#00F0FF" />
                                                        <Text style={styles.actionText}>Durum</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        style={styles.actionBtn}
                                                        onPress={() => startBusinessAnalysis(profile.id)}
                                                    >
                                                        <Ionicons name="add-circle-outline" size={15} color="#9D4EDD" />
                                                        <Text style={styles.actionText}>Analiz</Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </GlassCard>
                                        </Animated.View>
                                    );
                                })
                            )}
                        </>
                    )}

                    {activeTab === 'timeline' && (
                        <>
                            <Text style={styles.sectionLabel}>MÜŞTERİ TİMELINE</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectorRow}>
                                {allBusinessProfiles.map((profile) => {
                                    const isActive = selectedProfile?.id === profile.id;
                                    return (
                                        <TouchableOpacity
                                            key={profile.id}
                                            style={[styles.selectorChip, isActive && styles.selectorChipActive]}
                                            onPress={() => setFocusProfileId(profile.id)}
                                        >
                                            <Text style={[styles.selectorChipText, isActive && styles.selectorChipTextActive]}>{profile.name}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            {selectedProfile && selectedProfileReports.length > 0 && (
                                <Animated.View entering={FadeInDown.duration(400)} style={{ marginBottom: 16 }}>
                                    <TouchableOpacity
                                        style={styles.riskMapBtn}
                                        onPress={() => setShowTimelineModal(true)}
                                        activeOpacity={0.8}
                                    >
                                        <LinearGradient
                                            colors={['rgba(0, 240, 255, 0.2)', 'rgba(255, 0, 127, 0.2)']}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={StyleSheet.absoluteFillObject}
                                        />
                                        <Ionicons name="analytics" size={20} color="#00F0FF" />
                                        <Text style={styles.riskMapBtnText}>Risk Haritasını Görüntüle</Text>
                                        <Ionicons name="chevron-forward" size={16} color="#00F0FF" style={{ marginLeft: 'auto' }} />
                                    </TouchableOpacity>
                                </Animated.View>
                            )}

                            {!selectedProfile ? (
                                <GlassCard style={styles.emptyCard}>
                                    <Text style={styles.emptyTitle}>Timeline için müşteri ekleyin</Text>
                                </GlassCard>
                            ) : timelineItems.length === 0 ? (
                                <GlassCard style={styles.emptyCard}>
                                    <Text style={styles.emptyTitle}>Henüz timeline olayı yok</Text>
                                    <Text style={styles.emptyDesc}>Bu müşteri için analiz başlattığınızda olay akışı burada görünür.</Text>
                                </GlassCard>
                            ) : (
                                timelineItems.map((item, index) => (
                                    <Animated.View key={item.id} entering={FadeInUp.delay(index * 60).duration(420)}>
                                        <GlassCard style={styles.timelineCard}>
                                            <View style={styles.timelineHeader}>
                                                <View style={[styles.timelineIcon, { backgroundColor: `${item.color}20` }]}>
                                                    <Ionicons name={item.icon} size={16} color={item.color} />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={styles.timelineTitle}>{item.title}</Text>
                                                    <Text style={styles.timelineTime}>{formatRelativeDate(item.createdAt, t)}</Text>
                                                </View>
                                            </View>
                                            <Text style={styles.timelineDetail}>{item.detail}</Text>
                                        </GlassCard>
                                    </Animated.View>
                                ))
                            )}
                        </>
                    )}

                    {/* CRM Profile "Görevler" Tab (Smart Actions) */}
                    {activeTab === 'tasks' && selectedProfile && (
                        <Animated.View entering={FadeInUp.duration(400)}>
                            <Text style={styles.sectionLabel}>Akıllı Görevler & Sözler</Text>
                            <Text style={[styles.emptyDesc, { textAlign: 'left', marginBottom: 16 }]}>
                                Yapay zeka tarafından yazışmalardan otomatik çıkarılan aksiyonlar.
                            </Text>

                            {!selectedProfile.tasks || selectedProfile.tasks.length === 0 ? (
                                <GlassCard style={styles.emptyCard}>
                                    <Ionicons name="sparkles-outline" size={40} color="rgba(0, 240, 255, 0.3)" />
                                    <Text style={styles.emptyTitle}>Henüz Görev Yok</Text>
                                    <Text style={styles.emptyDesc}>
                                        Yapay zeka analizlerden görevleri otomatik çekecek.
                                    </Text>
                                    <TouchableOpacity
                                        style={[styles.emptyCta, { marginTop: 12 }]}
                                        onPress={() => startBusinessAnalysis(selectedProfile.id)}
                                    >
                                        <Ionicons name="add-circle" size={18} color="#00F0FF" />
                                        <Text style={styles.emptyCtaText}>Yeni Analiz Başlat</Text>
                                    </TouchableOpacity>
                                </GlassCard>
                            ) : (
                                <View style={{ gap: 12 }}>
                                    {selectedProfile.tasks.map((task) => {
                                        let iconName = 'checkbox-outline';
                                        let iconColor = '#25D366';
                                        if (task.type === 'meeting') { iconName = 'calendar'; iconColor = '#00F0FF'; }
                                        if (task.type === 'deadline') { iconName = 'alarm'; iconColor = '#FF007F'; }
                                        if (task.type === 'promise') { iconName = 'shield-checkmark'; iconColor = '#FFD700'; }

                                        return (
                                            <GlassCard key={task.id} style={[styles.smartTaskCard, task.isCompleted && styles.taskCompleted]}>
                                                <TouchableOpacity
                                                    style={styles.taskCheckWrapper}
                                                    onPress={() => toggleEnhancedTask(selectedProfile.id, task.id)}
                                                >
                                                    <Ionicons
                                                        name={task.isCompleted ? 'checkmark-circle' : 'ellipse-outline'}
                                                        size={24}
                                                        color={task.isCompleted ? '#25D366' : 'rgba(177, 168, 217, 0.4)'}
                                                    />
                                                </TouchableOpacity>

                                                <View style={styles.smartTaskContent}>
                                                    <View style={styles.smartTaskHeader}>
                                                        <View style={styles.smartTaskTitleRow}>
                                                            <Ionicons name={iconName as any} size={14} color={task.isCompleted ? '#B1A8D9' : iconColor} />
                                                            <Text style={[styles.smartTaskTitle, task.isCompleted && styles.taskTextCompleted]}>
                                                                {task.title}
                                                            </Text>
                                                        </View>
                                                        {task.date && (
                                                            <View style={styles.taskDateBadge}>
                                                                <Text style={styles.taskDateText}>{task.date}</Text>
                                                            </View>
                                                        )}
                                                    </View>

                                                    {task.description && (
                                                        <Text style={[styles.smartTaskDesc, task.isCompleted && styles.taskTextCompleted]}>
                                                            {task.description}
                                                        </Text>
                                                    )}
                                                </View>
                                            </GlassCard>
                                        );
                                    })}
                                </View>
                            )}
                        </Animated.View>
                    )}
                </ScrollView>
            </SafeAreaView>

            {/* Timeline Visualizer Modal */}
            <Modal visible={showTimelineModal} animationType="slide" presentationStyle="pageSheet">
                {selectedProfile && (
                    <TimelineVisualizer
                        partyName={selectedProfile.name}
                        reports={selectedProfileReports}
                        onClose={() => setShowTimelineModal(false)}
                    />
                )}
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    safeArea: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    backBtn: { padding: 4 },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
    proBadge: {
        minWidth: 64,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.35)',
        backgroundColor: 'rgba(8, 4, 20, 0.55)',
    },
    proBadgeText: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.4,
    },
    tabRow: {
        flexDirection: 'row',
        gap: 8,
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    tabChip: {
        flex: 1,
        height: 36,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
    },
    tabChipActive: {
        borderColor: 'rgba(0, 240, 255, 0.45)',
        backgroundColor: 'rgba(0, 240, 255, 0.1)',
    },
    tabChipText: { color: '#B1A8D9', fontSize: 12, fontWeight: '700' },
    tabChipTextActive: { color: '#00F0FF' },
    content: {
        paddingHorizontal: 16,
        paddingBottom: 120,
        gap: 12,
    },
    createCard: { gap: 10 },
    cardTitle: {
        color: '#E0AAFF',
        fontSize: 16,
        fontWeight: '700',
    },
    input: {
        height: 42,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.18)',
        backgroundColor: 'rgba(8, 4, 20, 0.55)',
        color: '#fff',
        paddingHorizontal: 12,
    },
    row: { flexDirection: 'row', gap: 10 },
    rowInput: { flex: 1 },
    kpiGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    kpiCard: {
        width: '48.5%',
        paddingVertical: 14,
        alignItems: 'center',
        gap: 4,
    },
    kpiValue: { color: '#fff', fontSize: 24, fontWeight: '800' },
    kpiLabel: { color: '#B1A8D9', fontSize: 11, fontWeight: '600' },
    pipelineWrap: { marginTop: 4 },
    sectionLabel: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
        marginBottom: 8,
    },
    pipelineRow: { gap: 8, paddingRight: 4 },
    pipelineChip: {
        width: 94,
        borderRadius: 12,
        borderWidth: 1,
        paddingVertical: 10,
        paddingHorizontal: 10,
        backgroundColor: 'rgba(26, 17, 74, 0.45)',
    },
    pipelineChipValue: { fontSize: 18, fontWeight: '800' },
    pipelineChipLabel: { color: '#B1A8D9', fontSize: 11, marginTop: 2 },
    // Tasks Mode
    taskCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        gap: 12,
        marginBottom: 10,
    },
    urgencyIndicator: { width: 4, height: '100%', borderRadius: 4 },
    taskItemContent: { flex: 1 },
    tTitle: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 4 },
    tDate: { color: '#B1A8D9', fontSize: 11 },
    taskCheck: {
        width: 32, height: 32, borderRadius: 16,
        backgroundColor: 'rgba(37, 211, 102, 0.1)',
        borderWidth: 1, borderColor: 'rgba(37, 211, 102, 0.3)',
        alignItems: 'center', justifyContent: 'center',
    },

    // Smart Tasks
    smartTaskCard: {
        flexDirection: 'row',
        padding: 16,
        gap: 12,
        marginBottom: 2,
    },
    taskCompleted: {
        opacity: 0.6,
        borderColor: 'rgba(37, 211, 102, 0.2)',
    },
    taskCheckWrapper: {
        justifyContent: 'center',
        paddingRight: 4,
    },
    smartTaskContent: {
        flex: 1,
        justifyContent: 'center',
    },
    smartTaskHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 4,
        gap: 8,
    },
    smartTaskTitleRow: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    smartTaskTitle: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    taskTextCompleted: {
        textDecorationLine: 'line-through',
        color: '#B1A8D9',
    },
    taskDateBadge: {
        backgroundColor: 'rgba(255, 0, 127, 0.15)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255, 0, 127, 0.25)',
    },
    taskDateText: {
        color: '#FF007F',
        fontSize: 11,
        fontWeight: '700',
    },
    smartTaskDesc: {
        color: 'rgba(177, 168, 217, 0.8)',
        fontSize: 13,
        lineHeight: 18,
    },
    searchRow: {
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(26, 17, 74, 0.55)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.15)',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        marginTop: 4,
    },
    searchInput: {
        flex: 1,
        color: '#fff',
        fontSize: 13,
        paddingVertical: 0,
    },
    emptyCard: {
        alignItems: 'center',
        gap: 8,
        paddingVertical: 30,
    },
    emptyTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
    emptyDesc: { color: '#B1A8D9', fontSize: 12, textAlign: 'center', opacity: 0.7 },
    emptyCta: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: 'rgba(0, 240, 255, 0.08)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14,
        borderWidth: 1, borderColor: 'rgba(0, 240, 255, 0.15)',
    },
    emptyCtaText: { color: '#00F0FF', fontSize: 13, fontWeight: '700' },

    customerCard: {
        padding: 14,
        gap: 10,
    },
    customerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    customerName: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    customerMeta: {
        color: '#B1A8D9',
        fontSize: 11,
        marginTop: 2,
    },
    badgesRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(157, 78, 221, 0.16)',
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    badgeText: {
        color: '#E0AAFF',
        fontSize: 11,
        fontWeight: '700',
    },
    healthRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    healthLabel: { color: '#B1A8D9', fontSize: 11, fontWeight: '600' },
    healthValue: { fontSize: 14, fontWeight: '800' },
    healthTrack: {
        height: 10,
        borderRadius: 999,
        backgroundColor: 'rgba(157, 78, 221, 0.2)',
        overflow: 'hidden',
    },
    healthFill: {
        height: '100%',
        borderRadius: 999,
    },
    metricsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 2,
    },
    metricBox: {
        flex: 1,
        backgroundColor: 'rgba(8, 4, 20, 0.45)',
        borderRadius: 10,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.12)',
    },
    metricLabel: { color: '#B1A8D9', fontSize: 10, fontWeight: '600' },
    metricValue: { color: '#fff', fontSize: 12, fontWeight: '700', marginTop: 2 },
    nextActionBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 10,
        paddingVertical: 8,
        paddingHorizontal: 10,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.2)',
    },
    nextActionText: {
        flex: 1,
        color: '#EAD9B0',
        fontSize: 11,
        lineHeight: 16,
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.18)',
        backgroundColor: 'rgba(8, 4, 20, 0.45)',
        paddingVertical: 9,
    },
    actionText: {
        color: '#E0AAFF',
        fontSize: 12,
        fontWeight: '700',
    },

    selectorRow: { gap: 8, paddingBottom: 4 },
    selectorChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.25)',
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
    },
    selectorChipActive: {
        borderColor: 'rgba(0, 240, 255, 0.45)',
        backgroundColor: 'rgba(0, 240, 255, 0.12)',
    },
    selectorChipText: { color: '#B1A8D9', fontSize: 12, fontWeight: '600' },
    selectorChipTextActive: { color: '#00F0FF' },

    timelineCard: {
        padding: 14,
        gap: 8,
    },
    timelineHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    timelineIcon: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    timelineTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
    timelineTime: { color: '#B1A8D9', fontSize: 11, marginTop: 2 },
    timelineDetail: { color: '#CBBEEB', fontSize: 12, lineHeight: 18 },

    riskMapBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.3)',
        gap: 12,
        overflow: 'hidden',
    },
    riskMapBtnText: {
        color: '#00F0FF',
        fontSize: 15,
        fontWeight: '700',
    },
});
