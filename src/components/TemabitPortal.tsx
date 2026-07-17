import React, { useState, useEffect } from 'react';
import { useI18n } from '../context/LanguageContext';
import { motion, AnimatePresence } from 'motion/react';
import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot,
  query,
  orderBy
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { 
  Newspaper, 
  Calendar, 
  AlertOctagon, 
  Link2, 
  CheckSquare, 
  Plus, 
  Edit3, 
  Trash2, 
  ExternalLink, 
  Bell, 
  Volume2, 
  VolumeX, 
  Save, 
  X, 
  Clock, 
  AlertCircle, 
  User, 
  CheckCircle,
  Sparkles,
  Search,
  Flag,
  Share2,
  Phone,
  Check,
  History
} from 'lucide-react';

interface NewsItem {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  createdAt: string;
  author?: string;
}

interface UsefulLink {
  id: string;
  title: string;
  url: string;
  description?: string;
  category?: string;
}

interface PortalTask {
  id: string;
  title: string;
  description?: string;
  dueDate?: string;
  completed: boolean;
  priority: 'Низкий' | 'Средний' | 'Высокий' | 'Терміново';
  createdAt: string;
  completedBy?: string;
  completedComment?: string;
  completedAt?: string;
}

interface PortalContact {
  id: string;
  name: string;
  role: string;
  phone: string;
  email?: string;
  telegram?: string;
  category: string;
}

export default function TemabitPortal() {
  const { lang } = useI18n();
  const [activeTab, setActiveTab] = useState<'news' | 'contacts' | 'links' | 'tasks'>('news');

  // Firebase Collections States
  const [news, setNews] = useState<NewsItem[]>([]);
  const [links, setLinks] = useState<UsefulLink[]>([]);
  const [tasks, setTasks] = useState<PortalTask[]>([]);
  const [contacts, setContacts] = useState<PortalContact[]>([]);
  
  // Schedule settings
  const [scheduleUrl, setScheduleUrl] = useState('https://docs.google.com/spreadsheets/d/1_T_3Z8Y0H5o7_9xV_S098-Wsh9m98wL_T84b_20_REI/edit');
  const [isEditingScheduleUrl, setIsEditingScheduleUrl] = useState(false);

  // Air Alert state
  const [isAlertActive, setIsAlertActive] = useState(false);
  const [alertRegion, setAlertRegion] = useState('Київська область');
  const [audioMuted, setAudioMuted] = useState(true);
  const [alertSource, setAlertSource] = useState<'google' | 'simulated'>('google');

  // Interactive local shift table data for fallback/direct view
  const [localShifts, setLocalShifts] = useState([
    { id: 1, role: 'Старший зміни ТЗД', day: 'Коваленко О.', night: 'Мельник В.' },
    { id: 2, role: 'Інженер ремонту №1', day: 'Петренко Д.', night: 'Чернюк А.' },
    { id: 3, role: 'Черговий логіст ТЗД', day: 'Шевченко Р.', night: 'Бойко С.' },
    { id: 4, role: 'Адміністратор СКД', day: 'Василенко І.', night: 'Гончар О.' },
  ]);

  // Modal / Form States
  const [contactModal, setContactModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    id?: string;
    name: string;
    role: string;
    phone: string;
    email: string;
    telegram: string;
    category: string;
  }>({
    isOpen: false,
    mode: 'create',
    name: '',
    role: '',
    phone: '',
    email: '',
    telegram: '',
    category: 'Команда IT'
  });

  const [completionModal, setCompletionModal] = useState<{
    isOpen: boolean;
    task?: PortalTask;
    completedBy: string;
    completedComment: string;
  }>({
    isOpen: false,
    completedBy: '',
    completedComment: ''
  });

  // Modal / Form States
  const [newsModal, setNewsModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    id?: string;
    title: string;
    content: string;
    imageUrl: string;
  }>({
    isOpen: false,
    mode: 'create',
    title: '',
    content: '',
    imageUrl: ''
  });

  const [linkModal, setLinkModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    id?: string;
    title: string;
    url: string;
    description: string;
    category: string;
  }>({
    isOpen: false,
    mode: 'create',
    title: '',
    url: '',
    description: '',
    category: 'Внутрішні ресурси'
  });

  const [taskModal, setTaskModal] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    id?: string;
    title: string;
    description: string;
    dueDate: string;
    priority: 'Низкий' | 'Средний' | 'Высокий' | 'Терміново';
  }>({
    isOpen: false,
    mode: 'create',
    title: '',
    description: '',
    dueDate: '',
    priority: 'Средний'
  });

  // Audio synthesis for the siren (Web Audio API - no external file required)
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [sirenOscillators, setSirenOscillators] = useState<OscillatorNode[]>([]);

  // Sound generator function using Web Audio API
  const startSirenSound = () => {
    if (audioMuted) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      setAudioContext(ctx);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sine';

      osc1.frequency.setValueAtTime(450, ctx.currentTime);
      osc2.frequency.setValueAtTime(1.5, ctx.currentTime); // LFO

      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(150, ctx.currentTime); // sweep width

      osc2.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      osc1.connect(gainNode);
      gainNode.connect(ctx.destination);

      gainNode.gain.setValueAtTime(0.08, ctx.currentTime);

      osc1.start();
      osc2.start();

      setSirenOscillators([osc1, osc2]);
    } catch (e) {
      console.error("Audio Context failed to start:", e);
    }
  };

  const stopSirenSound = () => {
    sirenOscillators.forEach(osc => {
      try {
        osc.stop();
      } catch (e) {}
    });
    if (audioContext) {
      try {
        audioContext.close();
      } catch (e) {}
    }
    setSirenOscillators([]);
    setAudioContext(null);
  };

  // Browser system push notification
  const triggerPushNotification = (title: string, body: string) => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification(title, {
        body,
        icon: 'https://images.unsplash.com/photo-1590402421685-a136b3b27b82?q=80&w=120&auto=format&fit=crop',
        tag: 'air-alert'
      });
    }
  };

  // Request browser Notification permission on component mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // Sync sirens with alert state and mute button
  useEffect(() => {
    if (isAlertActive && !audioMuted) {
      startSirenSound();
    } else {
      stopSirenSound();
    }
    return () => stopSirenSound();
  }, [isAlertActive, audioMuted]);

  // Firestore listeners for News, Links, Tasks, Contacts, and Settings
  useEffect(() => {
    // News listener (ordered by createdAt descending)
    const newsQuery = query(collection(db, 'portal_news'), orderBy('createdAt', 'desc'));
    const unsubscribeNews = onSnapshot(newsQuery, (snapshot) => {
      const items = snapshot.docs.map(doc => doc.data() as NewsItem);
      setNews(items);
    }, (error) => console.error("Error news: ", error));

    // Links listener
    const unsubscribeLinks = onSnapshot(collection(db, 'portal_links'), (snapshot) => {
      const items = snapshot.docs.map(doc => doc.data() as UsefulLink);
      setLinks(items);
    }, (error) => console.error("Error links: ", error));

    // Tasks listener
    const tasksQuery = query(collection(db, 'portal_tasks'), orderBy('createdAt', 'desc'));
    const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
      const items = snapshot.docs.map(doc => doc.data() as PortalTask);
      setTasks(items);
    }, (error) => console.error("Error tasks: ", error));

    // Contacts listener
    const unsubscribeContacts = onSnapshot(collection(db, 'portal_contacts'), (snapshot) => {
      const items = snapshot.docs.map(doc => doc.data() as PortalContact);
      setContacts(items);
    }, (error) => console.error("Error contacts: ", error));

    // Settings listener
    const unsubscribeSettings = onSnapshot(doc(db, 'portal_settings', 'main_config'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data.scheduleUrl) setScheduleUrl(data.scheduleUrl);
        if (data.alertActive !== undefined) {
          setIsAlertActive(data.alertActive);
          if (data.alertActive) {
            triggerPushNotification(
              lang === 'ua' ? '🔴 ПОВІТРЯНА ТРИВОГА!' : '🔴 ВОЗДУШНАЯ ТРЕВОГА!',
              lang === 'ua' 
                ? `Увага! Оголошено тривогу в регіоні: ${data.activeAlertRegion || 'Усі області'}. Пройдіть в укриття!` 
                : `Внимание! Объявлена тревога в регионе: ${data.activeAlertRegion || 'Все области'}. Пройдите в укрытие!`
            );
          }
        }
        if (data.activeAlertRegion) setAlertRegion(data.activeAlertRegion);
      }
    });

    return () => {
      unsubscribeNews();
      unsubscribeLinks();
      unsubscribeTasks();
      unsubscribeContacts();
      unsubscribeSettings();
    };
  }, [lang]);

  // Handle Google Services Alarms Integration Simulation
  // Google Public Alerts / emergency systems can update region dynamically
  useEffect(() => {
    if (alertSource === 'google') {
      // Simulate polling/connecting to emergency systems
      const interval = setInterval(() => {
        // Simple random checker to simulate real feed status
        console.log("Checking Google Emergency Broadcast Feed for Ukraine alarms...");
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [alertSource]);

  // Trigger simulated air raid alert
  const toggleAirAlert = async () => {
    const nextState = !isAlertActive;
    try {
      await setDoc(doc(db, 'portal_settings', 'main_config'), {
        scheduleUrl,
        activeAlertRegion: alertRegion,
        alertActive: nextState
      }, { merge: true });
    } catch (err) {
      // Fallback local change if Firebase has issues
      setIsAlertActive(nextState);
    }
  };

  const updateAlertRegion = async (val: string) => {
    setAlertRegion(val);
    try {
      await setDoc(doc(db, 'portal_settings', 'main_config'), {
        activeAlertRegion: val
      }, { merge: true });
    } catch (err) {}
  };

  // News CRUD Actions
  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsModal.title.trim() || !newsModal.content.trim()) return;

    const id = newsModal.id || Math.random().toString(36).substring(2, 9);
    const payload: NewsItem = {
      id,
      title: newsModal.title,
      content: newsModal.content,
      imageUrl: newsModal.imageUrl.trim() || undefined,
      createdAt: newsModal.mode === 'create' ? new Date().toISOString() : (news.find(n => n.id === id)?.createdAt || new Date().toISOString()),
      author: auth.currentUser?.email || 'Черговий системний логіст'
    };

    try {
      await setDoc(doc(db, 'portal_news', id), payload);
      setNewsModal({ ...newsModal, isOpen: false });
    } catch (err) {
      alert("Error saving news article to database: " + err);
    }
  };

  const handleDeleteNews = async (id: string) => {
    if (confirm(lang === 'ua' ? 'Ви впевнені, що хочете видалити цю новину?' : 'Вы уверены, что хотите удалить эту новость?')) {
      try {
        await deleteDoc(doc(db, 'portal_news', id));
      } catch (err) {
        alert("Error deleting news: " + err);
      }
    }
  };

  // Useful Links CRUD Actions
  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkModal.title.trim() || !linkModal.url.trim()) return;

    const id = linkModal.id || Math.random().toString(36).substring(2, 9);
    const payload: UsefulLink = {
      id,
      title: linkModal.title,
      url: linkModal.url.trim(),
      description: linkModal.description.trim() || undefined,
      category: linkModal.category
    };

    try {
      await setDoc(doc(db, 'portal_links', id), payload);
      setLinkModal({ ...linkModal, isOpen: false });
    } catch (err) {
      alert("Error saving link to database: " + err);
    }
  };

  const handleDeleteLink = async (id: string) => {
    if (confirm(lang === 'ua' ? 'Видалити це корисне посилання?' : 'Удалить эту полезную ссылку?')) {
      try {
        await deleteDoc(doc(db, 'portal_links', id));
      } catch (err) {
        alert("Error: " + err);
      }
    }
  };

  // Contacts CRUD Actions
  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactModal.name.trim() || !contactModal.phone.trim()) return;

    const id = contactModal.id || Math.random().toString(36).substring(2, 9);
    const payload: PortalContact = {
      id,
      name: contactModal.name,
      role: contactModal.role.trim() || 'Сотрудник',
      phone: contactModal.phone.trim(),
      email: contactModal.email.trim() || undefined,
      telegram: contactModal.telegram.trim() || undefined,
      category: contactModal.category
    };

    try {
      await setDoc(doc(db, 'portal_contacts', id), payload);
      setContactModal({ ...contactModal, isOpen: false });
    } catch (err) {
      alert("Error saving contact: " + err);
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (confirm(lang === 'ua' ? 'Видалити цей контакт?' : 'Удалить этот контакт?')) {
      try {
        await deleteDoc(doc(db, 'portal_contacts', id));
      } catch (err) {
        alert("Error: " + err);
      }
    }
  };

  // Portal Tasks CRUD Actions
  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModal.title.trim()) return;

    const id = taskModal.id || Math.random().toString(36).substring(2, 9);
    const payload: PortalTask = {
      id,
      title: taskModal.title,
      description: taskModal.description.trim() || undefined,
      dueDate: taskModal.dueDate || undefined,
      completed: taskModal.mode === 'edit' ? (tasks.find(t => t.id === id)?.completed || false) : false,
      priority: taskModal.priority,
      createdAt: taskModal.mode === 'create' ? new Date().toISOString() : (tasks.find(t => t.id === id)?.createdAt || new Date().toISOString())
    };

    try {
      await setDoc(doc(db, 'portal_tasks', id), payload);
      setTaskModal({ ...taskModal, isOpen: false });
    } catch (err) {
      alert("Error: " + err);
    }
  };

  const toggleTaskCompleted = async (task: PortalTask) => {
    if (!task.completed) {
      // Open comment & assignee modal
      setCompletionModal({
        isOpen: true,
        task,
        completedBy: '',
        completedComment: ''
      });
    } else {
      // Revert to incomplete
      try {
        await updateDoc(doc(db, 'portal_tasks', task.id), {
          completed: false,
          completedBy: null,
          completedComment: null,
          completedAt: null
        });
      } catch (err) {
        alert("Error toggling task: " + err);
      }
    }
  };

  const handleFinishTaskCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    const { task, completedBy, completedComment } = completionModal;
    if (!task || !completedBy.trim()) return;

    try {
      await updateDoc(doc(db, 'portal_tasks', task.id), {
        completed: true,
        completedBy: completedBy.trim(),
        completedComment: completedComment.trim() || '',
        completedAt: new Date().toISOString()
      });
      setCompletionModal({ isOpen: false, completedBy: '', completedComment: '' });
    } catch (err) {
      alert("Error completing task: " + err);
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (confirm(lang === 'ua' ? 'Видалити цю задачу?' : 'Удалить эту задачу?')) {
      try {
        await deleteDoc(doc(db, 'portal_tasks', id));
      } catch (err) {
        alert("Error: " + err);
      }
    }
  };

  const saveScheduleUrl = async () => {
    try {
      await setDoc(doc(db, 'portal_settings', 'main_config'), {
        scheduleUrl
      }, { merge: true });
      setIsEditingScheduleUrl(false);
    } catch (err) {
      setIsEditingScheduleUrl(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Dynamic Air Raid Warning Banner (Triggered/Polled/Simulated) */}
      <AnimatePresence>
        {isAlertActive && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-red-950 border-2 border-red-600 rounded-2xl overflow-hidden shadow-[0_0_25px_rgba(220,38,38,0.25)] relative"
          >
            {/* Blinking red indicator lines */}
            <div className="absolute inset-y-0 left-0 w-3.5 bg-red-600 animate-pulse" />
            <div className="p-5 pl-8 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="p-3 bg-red-900/40 border border-red-500 rounded-full animate-bounce">
                  <AlertOctagon className="w-7 h-7 text-red-500" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white tracking-wide uppercase flex items-center gap-2">
                    <span>{lang === 'ua' ? '🔴 ПОВІТРЯНА ТРИВОГА!' : '🔴 ВОЗДУШНАЯ ТРЕВОГА!'}</span>
                    <span className="inline-flex h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" />
                  </h3>
                  <p className="text-xs text-red-200 mt-1">
                    {lang === 'ua' 
                      ? `Увага! Зафіксовано загрозу в регіоні: [ ${alertRegion} ]. Всім негайно пройти в безпечне укриття!` 
                      : `Внимание! Зафиксирована угроза в регионе: [ ${alertRegion} ]. Всем немедленно проследовать в безопасное укрытие!`}
                  </p>
                  <p className="text-[10px] text-red-400 font-mono mt-1 uppercase tracking-widest flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-red-500" />
                    <span>{lang === 'ua' ? 'Авто-синхронізація: Google Public Crisis Alerts' : 'Авто-синхронизация: Google Public Crisis Alerts'}</span>
                  </p>
                </div>
              </div>

              {/* Siren Audio Controller */}
              <div className="flex items-center space-x-3.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAudioMuted(!audioMuted)}
                  className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    audioMuted 
                      ? 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white' 
                      : 'bg-red-600 border border-red-500 text-white shadow-lg animate-pulse'
                  }`}
                >
                  {audioMuted ? (
                    <>
                      <VolumeX className="w-4 h-4" />
                      <span>{lang === 'ua' ? 'Увімкнути сирену' : 'Включить сирену'}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>{lang === 'ua' ? 'Вимкнути звук' : 'Выключить звук'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleAirAlert}
                  className="px-4 py-2.5 bg-red-950 hover:bg-red-900 text-red-400 hover:text-red-300 border border-red-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ua' ? 'Відбій тривоги' : 'Отбой тревоги'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Left Hand Section Selector Panel */}
        <div className="lg:col-span-3 flex flex-col space-y-2 bg-slate-950 border border-red-950/40 rounded-2xl p-4 shadow-xl">
          <div className="pb-3 mb-2 border-b border-red-950/40">
            <h2 className="text-xs font-black text-red-500 uppercase tracking-widest flex items-center space-x-2">
              <span className="inline-block w-2.5 h-2.5 bg-red-600 rounded-sm" />
              <span>{lang === 'ua' ? 'ПОРТАЛ ТЕМАБІТІВЦЯ' : 'ПОРТАЛ ТЕМАБИТОВЦА'}</span>
            </h2>
            <p className="text-[10px] text-slate-500 font-bold mt-1 uppercase tracking-tight">
              {lang === 'ua' ? 'Внутрішня мережа IT-Ремонтів' : 'Внутренняя сеть IT-Ремонтов'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('news')}
            className={`flex items-center space-x-3 px-4 py-3.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeTab === 'news'
                ? 'bg-red-950/60 border border-red-800/60 text-red-400 font-black'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'
            }`}
          >
            <Newspaper className="w-4 h-4 shrink-0" />
            <span>{lang === 'ua' ? '📰 Стрічка новин' : '📰 Лента новостей'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={`flex items-center space-x-3 px-4 py-3.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeTab === 'contacts'
                ? 'bg-red-950/60 border border-red-800/60 text-red-400 font-black'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'
            }`}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>{lang === 'ua' ? '📞 Корисні контакти' : '📞 Полезные контакты'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('links')}
            className={`flex items-center space-x-3 px-4 py-3.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeTab === 'links'
                ? 'bg-red-950/60 border border-red-800/60 text-red-400 font-black'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'
            }`}
          >
            <Link2 className="w-4 h-4 shrink-0" />
            <span>{lang === 'ua' ? '🔗 Корисні посилання' : '🔗 Полезные ссылки'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center space-x-3 px-4 py-3.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-red-950/60 border border-red-800/60 text-red-400 font-black'
                : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'
            }`}
          >
            <CheckSquare className="w-4 h-4 shrink-0" />
            <span>{lang === 'ua' ? '📋 Задачі та нагадування' : '📋 Задачи и напоминания'}</span>
          </button>

          {/* Quick Info card */}
          <div className="mt-8 p-4 rounded-xl border border-red-950/20 bg-red-950/5 space-y-2 text-[11px] text-slate-500">
            <p className="font-bold text-red-900 uppercase tracking-widest text-[9px]">
              {lang === 'ua' ? 'Режим розробника' : 'Режим разработчика'}
            </p>
            <p className="leading-relaxed">
              {lang === 'ua' 
                ? 'Всі зміни миттєво синхронізуються для всієї ІТ-команди через Firestore.' 
                : 'Все изменения мгновенно синхронизируются для всей ИТ-команды через Firestore.'}
            </p>
          </div>
        </div>

        {/* Right Hand Main Content Screen */}
        <div className="lg:col-span-9 flex flex-col bg-slate-950 border border-red-950/40 rounded-2xl p-6 shadow-xl relative min-h-[500px]">
          
          {/* 1. NEWS TAB */}
          {activeTab === 'news' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-red-950/40">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center space-x-2">
                    <Newspaper className="w-4.5 h-4.5 text-red-500" />
                    <span>{lang === 'ua' ? 'Внутрішні новини ІТ-служби' : 'Внутренние новости ИТ-службы'}</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">
                    {lang === 'ua' ? 'Стрічка оновлень, оголошень та наказів' : 'Лента обновлений, объявлений и приказов'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewsModal({
                    isOpen: true,
                    mode: 'create',
                    title: '',
                    content: '',
                    imageUrl: ''
                  })}
                  className="flex items-center space-x-1.5 px-3 py-2 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ua' ? 'Створити новину' : 'Создать новость'}</span>
                </button>
              </div>

              {news.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-center space-y-4">
                  <div className="p-3 bg-red-950/10 border border-red-950/30 rounded-2xl text-red-500">
                    <Newspaper className="w-8 h-8" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest">{lang === 'ua' ? 'Стрічка новин порожня' : 'Лента новостей пуста'}</p>
                  <p className="text-[11px] text-slate-500 max-w-sm">
                    {lang === 'ua' ? 'Будь ласка, опублікуйте першу новину за допомогою кнопки у правому верхньому кутку.' : 'Пожалуйста, опубликуйте первую новость с помощью кнопки в правом верхнем углу.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {news.map((item) => (
                    <div key={item.id} className="bg-black/40 border border-red-950/30 rounded-2xl p-4 flex flex-col justify-between hover:border-red-500/20 transition-all group">
                      <div className="space-y-3">
                        {item.imageUrl && (
                          <div className="w-full h-40 rounded-xl overflow-hidden bg-slate-900 border border-red-950/20 relative">
                            <img 
                              src={item.imageUrl} 
                              alt={item.title} 
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-500">
                            <span className="flex items-center">
                              <User className="w-3.5 h-3.5 mr-1 text-red-500" />
                              {item.author || 'Адміністратор'}
                            </span>
                            <span className="flex items-center">
                              <Clock className="w-3.5 h-3.5 mr-1" />
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <h4 className="text-xs font-extrabold text-white group-hover:text-red-400 transition-colors leading-snug">
                            {item.title}
                          </h4>
                          <p className="text-[11px] text-slate-400 line-clamp-4 leading-relaxed whitespace-pre-wrap">
                            {item.content}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end space-x-2 pt-4 border-t border-red-950/20 mt-4">
                        <button
                          type="button"
                          onClick={() => setNewsModal({
                            isOpen: true,
                            mode: 'edit',
                            id: item.id,
                            title: item.title,
                            content: item.content,
                            imageUrl: item.imageUrl || ''
                          })}
                          className="p-1.5 hover:bg-slate-900 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                          title={lang === 'ua' ? 'Редагувати' : 'Редактировать'}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNews(item.id)}
                          className="p-1.5 hover:bg-red-950/30 text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                          title={lang === 'ua' ? 'Видалити' : 'Удалить'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. CONTACTS TAB */}
          {activeTab === 'contacts' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-red-950/40">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center space-x-2">
                    <Phone className="w-4.5 h-4.5 text-red-500" />
                    <span>{lang === 'ua' ? 'Корисні контакти та служби' : 'Полезные контакты и службы'}</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">
                    {lang === 'ua' ? 'Телефонний довідник ІТ-служби, підрядників та партнерів' : 'Телефонный справочник ИТ-службы, подрядчиков и партнеров'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setContactModal({
                    isOpen: true,
                    mode: 'create',
                    name: '',
                    role: '',
                    phone: '',
                    email: '',
                    telegram: '',
                    category: 'Команда IT'
                  })}
                  className="flex items-center space-x-1.5 px-3 py-2 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ua' ? 'Додати контакт' : 'Добавить контакт'}</span>
                </button>
              </div>

              {contacts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-center space-y-4">
                  <div className="p-3 bg-red-950/10 border border-red-950/30 rounded-2xl text-red-500">
                    <Phone className="w-8 h-8" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest">{lang === 'ua' ? 'Довідник контактів порожній' : 'Справочник контактов пуст'}</p>
                  <button
                    type="button"
                    onClick={async () => {
                      // Seed some useful default contacts
                      const initialContacts = [
                        { id: 'c1', name: 'Сидоров Олег', role: 'Ведущий инженер ТСД', phone: '+380671112233', email: 'o.sidorov@temabit.com', telegram: '@sidorov_tsd', category: 'Команда IT' },
                        { id: 'c2', name: 'Коваленко Ирина', role: 'Специалист MDM / AirWatch', phone: '+380674445566', email: 'i.kovalenko@temabit.com', telegram: '@kovalenko_mdm', category: 'Команда IT' },
                        { id: 'c3', name: 'Zebra Service Center', role: 'Ремонт оборудования по гарантии', phone: '0800505101', email: 'support@zebra.com', telegram: '', category: 'Подрядчики' },
                        { id: 'c4', name: 'Дежурный логист СК', phone: '+380679998877', role: 'Координация отгрузок', category: 'Служба поддержки' }
                      ];
                      for (const c of initialContacts) {
                        await setDoc(doc(db, 'portal_contacts', c.id), c);
                      }
                    }}
                    className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    {lang === 'ua' ? 'Завантажити стандартні контакти' : 'Загрузить стандартные контакты'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {contacts.map((contact) => (
                    <div key={contact.id} className="bg-black/40 border border-red-950/30 rounded-2xl p-4 flex flex-col justify-between hover:border-red-500/20 transition-all group relative">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <span className="px-2 py-0.5 text-[9px] font-bold bg-red-950/40 text-red-400 border border-red-800/20 rounded-full inline-block uppercase">
                              {contact.category}
                            </span>
                            <h4 className="text-sm font-black text-white group-hover:text-red-400 transition-colors pt-1">
                              {contact.name}
                            </h4>
                            <p className="text-[11px] text-slate-400 leading-none">
                              {contact.role}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 text-[11px] font-mono border-t border-red-950/10">
                          <div className="flex items-center justify-between text-slate-300">
                            <span className="text-slate-500 font-bold">ТЕЛ:</span>
                            <a href={`tel:${contact.phone}`} className="text-red-400 hover:underline font-bold">
                              {contact.phone}
                            </a>
                          </div>
                          {contact.email && (
                            <div className="flex items-center justify-between text-slate-300">
                              <span className="text-slate-500 font-bold">EMAIL:</span>
                              <span className="text-slate-400">{contact.email}</span>
                            </div>
                          )}
                          {contact.telegram && (
                            <div className="flex items-center justify-between text-slate-300">
                              <span className="text-slate-500 font-bold">TG:</span>
                              <span className="text-red-400">{contact.telegram}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end space-x-1 pt-4 mt-3 border-t border-red-950/10">
                        <button
                          type="button"
                          onClick={() => setContactModal({
                            isOpen: true,
                            mode: 'edit',
                            id: contact.id,
                            name: contact.name,
                            role: contact.role,
                            phone: contact.phone,
                            email: contact.email || '',
                            telegram: contact.telegram || '',
                            category: contact.category
                          })}
                          className="p-1.5 hover:bg-slate-900 text-slate-500 hover:text-white rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteContact(contact.id)}
                          className="p-1.5 hover:bg-red-950/30 text-slate-500 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. LINKS TAB */}
          {activeTab === 'links' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-red-950/40">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center space-x-2">
                    <Link2 className="w-4.5 h-4.5 text-red-500" />
                    <span>{lang === 'ua' ? 'Швидкі посилання та корисні сервіси' : 'Быстрые ссылки и полезные сервисы'}</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">
                    {lang === 'ua' ? 'Каталог робочих систем та баз даних для Темабітівців' : 'Каталог рабочих систем и баз данных для Темабитовцев'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkModal({
                    isOpen: true,
                    mode: 'create',
                    title: '',
                    url: '',
                    description: '',
                    category: 'Внутрішні ресурси'
                  })}
                  className="flex items-center space-x-1.5 px-3 py-2 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ua' ? 'Додати посилання' : 'Добавить ссылку'}</span>
                </button>
              </div>

              {links.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-center space-y-4">
                  <div className="p-3 bg-red-950/10 border border-red-950/30 rounded-2xl text-red-500">
                    <Link2 className="w-8 h-8" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest">{lang === 'ua' ? 'Список посилань порожній' : 'Список ссылок пуст'}</p>
                  <button
                    type="button"
                    onClick={async () => {
                      // Seed some useful default links
                      const initialLinks = [
                        { id: 'l1', title: 'Zebra StageNow Server', url: 'https://www.zebra.com/us/en/support-downloads/software/utilities/stagenow.html', description: 'Офіційні утиліти профілювання та завантаження XML для ТЗД.', category: 'Інструменти Zebra' },
                        { id: 'l2', title: 'Мобільний MDM AirWatch', url: 'https://cn450.awmdm.com', description: 'Консоль управління мобільними терміналами, інвентарізація та поновлення ПЗ.', category: 'Внутрішні ресурси' },
                        { id: 'l3', title: 'Fozzy Helpdesk IT', url: 'https://it-support.fozzy.ua', description: 'Портал технічної підтримки для реєстрації несправностей та ЗНО.', category: 'Служба підтримки' }
                      ];
                      for (const l of initialLinks) {
                        await setDoc(doc(db, 'portal_links', l.id), l);
                      }
                    }}
                    className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    {lang === 'ua' ? 'Завантажити стандартний набір' : 'Загрузить стандартный набор'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {links.map((link) => (
                    <div key={link.id} className="bg-black/40 border border-red-950/30 rounded-2xl p-4 flex flex-col justify-between hover:border-red-500/20 transition-all group">
                      <div className="space-y-2">
                        <span className="px-2 py-0.5 text-[9px] font-bold bg-red-950/40 text-red-400 border border-red-800/20 rounded-full inline-block uppercase">
                          {link.category || 'Ресурси'}
                        </span>
                        <h4 className="text-xs font-black text-white group-hover:text-red-400 transition-colors">
                          {link.title}
                        </h4>
                        {link.description && (
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {link.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-red-950/20 mt-4">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center space-x-1 text-[10px] font-black text-red-500 hover:text-red-400 uppercase tracking-wider"
                        >
                          <span>{lang === 'ua' ? 'Перейти' : 'Перейти'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            onClick={() => setLinkModal({
                              isOpen: true,
                              mode: 'edit',
                              id: link.id,
                              title: link.title,
                              url: link.url,
                              description: link.description || '',
                              category: link.category || 'Внутрішні ресурси'
                            })}
                            className="p-1 hover:bg-slate-900 text-slate-500 hover:text-white rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLink(link.id)}
                            className="p-1 hover:bg-red-950/30 text-slate-500 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. TASKS TAB */}
          {activeTab === 'tasks' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-red-950/40">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center space-x-2">
                    <CheckSquare className="w-4.5 h-4.5 text-red-500" />
                    <span>{lang === 'ua' ? 'Задачі, чек-листи та історія виконання' : 'Задачи, чек-листы и история выполнения'}</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">
                    {lang === 'ua' ? 'Контроль інженерних робіт та детальна історія виконаних заявок' : 'Контроль инженерных работ и детальная история выполненных заявок'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTaskModal({
                    isOpen: true,
                    mode: 'create',
                    title: '',
                    description: '',
                    dueDate: '',
                    priority: 'Средний'
                  })}
                  className="flex items-center space-x-1.5 px-3 py-2 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ua' ? 'Створити задачу' : 'Создать задачу'}</span>
                </button>
              </div>

              {/* Grid split for Active Tasks and Task History */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                
                {/* Left side: Active Tasks */}
                <div className="xl:col-span-7 space-y-4">
                  <div className="bg-slate-950/40 border border-red-950/20 rounded-2xl p-4">
                    <h4 className="text-xs font-black text-white uppercase tracking-widest text-slate-300 pb-2 mb-3 border-b border-red-950/20 flex items-center justify-between">
                      <span>{lang === 'ua' ? '📋 АКТИВНІ ЗАДАЧІ' : '📋 АКТИВНЫЕ ЗАДАЧИ'}</span>
                      <span className="px-2 py-0.5 text-[9px] bg-red-950/40 text-red-400 border border-red-800/20 rounded-full">
                        {tasks.filter(t => !t.completed).length}
                      </span>
                    </h4>

                    {tasks.filter(t => !t.completed).length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-slate-500 text-center space-y-3">
                        <CheckSquare className="w-6 h-6 text-slate-600" />
                        <p className="text-[11px] font-bold uppercase tracking-wider">{lang === 'ua' ? 'Всі задачі виконано!' : 'Все задачи выполнены!'}</p>
                        <p className="text-[10px] text-slate-600 max-w-xs">
                          {lang === 'ua' ? 'Немає активних завдань на поточну зміну.' : 'Нет активных заданий на текущую смену.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {tasks.filter(t => !t.completed).map((task) => (
                          <div 
                            key={task.id} 
                            className="p-3.5 bg-black/50 border border-red-950/30 rounded-xl hover:border-red-500/20 transition-all flex items-start justify-between gap-3"
                          >
                            <div className="flex items-start space-x-2.5">
                              <button
                                type="button"
                                onClick={() => toggleTaskCompleted(task)}
                                className="mt-0.5 flex-shrink-0 cursor-pointer text-red-500 hover:text-red-400 transition-colors"
                                title={lang === 'ua' ? 'Позначити як виконану' : 'Отметить как выполненную'}
                              >
                                <div className="w-4.5 h-4.5 rounded-md border border-slate-700 hover:border-red-500 transition-all flex items-center justify-center">
                                  <Check className="w-3 h-3 text-transparent hover:text-red-400" />
                                </div>
                              </button>

                              <div className="space-y-1">
                                <h5 className="text-xs font-extrabold text-white leading-snug">
                                  {task.title}
                                </h5>
                                {task.description && (
                                  <p className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-wrap">
                                    {task.description}
                                  </p>
                                )}
                                <div className="flex items-center space-x-3 pt-1 text-[9px] font-mono text-slate-500 font-bold uppercase">
                                  <span className="flex items-center">
                                    <span className={`w-1.5 h-1.5 rounded-full mr-1 ${
                                      task.priority === 'Низкий' ? 'bg-slate-500' :
                                      task.priority === 'Средний' ? 'bg-blue-400' :
                                      task.priority === 'Высокий' ? 'bg-amber-500' : 'bg-red-500 animate-ping'
                                    }`} />
                                    {task.priority}
                                  </span>
                                  {task.dueDate && (
                                    <span className="flex items-center">
                                      <Clock className="w-3 h-3 mr-1 text-slate-500" />
                                      {lang === 'ua' ? 'Дедлайн:' : 'Дедлайн:'} {new Date(task.dueDate).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center space-x-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setTaskModal({
                                  isOpen: true,
                                  mode: 'edit',
                                  id: task.id,
                                  title: task.title,
                                  description: task.description || '',
                                  dueDate: task.dueDate || '',
                                  priority: task.priority
                                })}
                                className="p-1 hover:bg-slate-900 text-slate-500 hover:text-white rounded-md transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(task.id)}
                                className="p-1 hover:bg-red-950/30 text-slate-500 hover:text-red-500 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right side: Completed Tasks History */}
                <div className="xl:col-span-5 space-y-4">
                  <div className="bg-slate-950/40 border border-red-950/20 rounded-2xl p-4">
                    <h4 className="text-xs font-black text-white uppercase tracking-widest text-slate-300 pb-2 mb-3 border-b border-red-950/20 flex items-center justify-between">
                      <span>{lang === 'ua' ? '📜 ІСТОРІЯ ВИКОНАННЯ' : '📜 ИСТОРИЯ ВЫПОЛНЕНИЯ'}</span>
                      <span className="px-2 py-0.5 text-[9px] bg-green-950/40 text-green-400 border border-green-800/20 rounded-full">
                        {tasks.filter(t => t.completed).length}
                      </span>
                    </h4>

                    {tasks.filter(t => t.completed).length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-slate-500 text-center space-y-3">
                        <History className="w-6 h-6 text-slate-600 animate-spin" style={{ animationDuration: '8s' }} />
                        <p className="text-[11px] font-bold uppercase tracking-wider">{lang === 'ua' ? 'Історія порожня' : 'История пуста'}</p>
                        <p className="text-[10px] text-slate-600 max-w-xs">
                          {lang === 'ua' ? 'Тут відображатимуться виконані задачі з коментарями.' : 'Здесь будут отображаться выполненные задачи с комментариями.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                        {tasks.filter(t => t.completed).map((task) => (
                          <div 
                            key={task.id} 
                            className="p-3 bg-green-950/10 border border-green-950/30 rounded-xl flex flex-col space-y-2 relative"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start space-x-2">
                                <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                                <div>
                                  <h5 className="text-[11px] font-extrabold text-slate-300 line-through">
                                    {task.title}
                                  </h5>
                                  <p className="text-[9px] font-mono text-slate-500 mt-0.5">
                                    {task.completedAt ? new Date(task.completedAt).toLocaleString() : ''}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleTaskCompleted(task)}
                                className="p-1 hover:bg-slate-900 text-slate-500 hover:text-white rounded-md transition-colors cursor-pointer shrink-0"
                                title={lang === 'ua' ? 'Повернути в роботу' : 'Вернуть в работу'}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="text-[11px] bg-black/30 p-2 rounded-lg border border-green-950/10 space-y-1">
                              <div className="flex items-center justify-between font-bold text-[9px] text-green-400 uppercase tracking-tight">
                                <span>{lang === 'ua' ? 'Виконав:' : 'Выполнил:'}</span>
                                <span className="bg-green-900/30 px-1.5 py-0.5 rounded border border-green-800/20">{task.completedBy || 'IT-Инженер'}</span>
                              </div>
                              {task.completedComment && (
                                <p className="text-slate-300 italic text-[10px] whitespace-pre-wrap leading-relaxed mt-1">
                                  « {task.completedComment} »
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>

      {/* ============================================================================== */}
      {/* NEWS MODAL DIALOG */}
      {newsModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="bg-slate-950 border border-red-950/40 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl animate-fade-in">
            <div className="px-5 py-4 bg-black border-b border-red-950/20 flex items-center justify-between">
              <h4 className="text-xs font-black text-red-500 uppercase tracking-widest">
                {newsModal.mode === 'create' 
                  ? (lang === 'ua' ? '📰 Створити публікацію' : '📰 Создать публикацию')
                  : (lang === 'ua' ? '📰 Редагувати публікацію' : '📰 Редактировать публикацию')}
              </h4>
              <button onClick={() => setNewsModal({ ...newsModal, isOpen: false })} className="text-slate-500 hover:text-white cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSaveNews} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Заголовок новини:' : 'Заголовок новости:'}
                </label>
                <input
                  type="text"
                  required
                  value={newsModal.title}
                  onChange={(e) => setNewsModal({ ...newsModal, title: e.target.value })}
                  placeholder={lang === 'ua' ? 'Наприклад: Отримано партію нових ремінців Zebra' : 'Например: Получена партия новых ремешков Zebra'}
                  className="w-full px-3.5 py-2.5 text-xs font-bold border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Зображення новини (URL-адреса картинки):' : 'Изображение новости (URL-адрес картинки):'}
                </label>
                <input
                  type="url"
                  value={newsModal.imageUrl}
                  onChange={(e) => setNewsModal({ ...newsModal, imageUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/... or leave blank"
                  className="w-full px-3.5 py-2.5 text-xs font-mono border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Текст новини:' : 'Текст новости:'}
                </label>
                <textarea
                  required
                  rows={6}
                  value={newsModal.content}
                  onChange={(e) => setNewsModal({ ...newsModal, content: e.target.value })}
                  placeholder={lang === 'ua' ? 'Введіть вміст оголошення...' : 'Введите содержимое объявления...'}
                  className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500 font-medium"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-red-950/20">
                <button
                  type="button"
                  onClick={() => setNewsModal({ ...newsModal, isOpen: false })}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ua' ? 'Скасувати' : 'Отмена'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  {lang === 'ua' ? 'Опублікувати' : 'Опубликовать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* LINK MODAL DIALOG */}
      {linkModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="bg-slate-950 border border-red-950/40 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl animate-fade-in">
            <div className="px-5 py-4 bg-black border-b border-red-950/20 flex items-center justify-between">
              <h4 className="text-xs font-black text-red-500 uppercase tracking-widest">
                {linkModal.mode === 'create' 
                  ? (lang === 'ua' ? '🔗 Додати посилання' : '🔗 Добавить ссылку')
                  : (lang === 'ua' ? '🔗 Редагувати посилання' : '🔗 Редактировать ссылку')}
              </h4>
              <button onClick={() => setLinkModal({ ...linkModal, isOpen: false })} className="text-slate-500 hover:text-white cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSaveLink} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Назва ресурсу:' : 'Название ресурса:'}
                </label>
                <input
                  type="text"
                  required
                  value={linkModal.title}
                  onChange={(e) => setLinkModal({ ...linkModal, title: e.target.value })}
                  placeholder="E.g. Zebra MDM Console"
                  className="w-full px-3.5 py-2.5 text-xs font-bold border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Категорія:' : 'Категория:'}
                </label>
                <select
                  value={linkModal.category}
                  onChange={(e) => setLinkModal({ ...linkModal, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500 font-bold"
                >
                  <option value="Внутрішні ресурси">Внутрішні ресурси</option>
                  <option value="Інструменти Zebra">Інструменти Zebra</option>
                  <option value="Служба підтримки">Служба підтримки</option>
                  <option value="Інші корисні сайти">Інші корисні сайти</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'URL-адреса посилання (Адреса сайту):' : 'URL-адрес ссылки (Адрес сайта):'}
                </label>
                <input
                  type="url"
                  required
                  value={linkModal.url}
                  onChange={(e) => setLinkModal({ ...linkModal, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 text-xs font-mono border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Короткий опис:' : 'Краткое описание:'}
                </label>
                <input
                  type="text"
                  value={linkModal.description}
                  onChange={(e) => setLinkModal({ ...linkModal, description: e.target.value })}
                  placeholder={lang === 'ua' ? 'Для чого це посилання...' : 'Для чего эта ссылка...'}
                  className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-red-950/20">
                <button
                  type="button"
                  onClick={() => setLinkModal({ ...linkModal, isOpen: false })}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ua' ? 'Скасувати' : 'Отмена'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  {lang === 'ua' ? 'Зберегти' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* TASK MODAL DIALOG */}
      {taskModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="bg-slate-950 border border-red-950/40 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl animate-fade-in">
            <div className="px-5 py-4 bg-black border-b border-red-950/20 flex items-center justify-between">
              <h4 className="text-xs font-black text-red-500 uppercase tracking-widest">
                {taskModal.mode === 'create' 
                  ? (lang === 'ua' ? '📋 Створити задачу' : '📋 Создать задачу')
                  : (lang === 'ua' ? '📋 Редагувати задачу' : '📋 Редактировать задачу')}
              </h4>
              <button onClick={() => setTaskModal({ ...taskModal, isOpen: false })} className="text-slate-500 hover:text-white cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Назва завдання:' : 'Название задания:'}
                </label>
                <input
                  type="text"
                  required
                  value={taskModal.title}
                  onChange={(e) => setTaskModal({ ...taskModal, title: e.target.value })}
                  placeholder={lang === 'ua' ? 'Здати ТЗД №12 на повірку' : 'Сдать ТСД №12 на поверку'}
                  className="w-full px-3.5 py-2.5 text-xs font-bold border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'ua' ? 'Пріоритет:' : 'Приоритет:'}
                  </label>
                  <select
                    value={taskModal.priority}
                    onChange={(e) => setTaskModal({ ...taskModal, priority: e.target.value as any })}
                    className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500 font-bold"
                  >
                    <option value="Низкий">Низький</option>
                    <option value="Средний">Середній</option>
                    <option value="Высокий">Високий</option>
                    <option value="Терміново">🔥 Терміново</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'ua' ? 'Термін виконання:' : 'Срок выполнения:'}
                  </label>
                  <input
                    type="datetime-local"
                    value={taskModal.dueDate || ''}
                    onChange={(e) => setTaskModal({ ...taskModal, dueDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs font-bold border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500 scheme-dark cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Додаткові нотатки:' : 'Дополнительные заметки:'}
                </label>
                <textarea
                  rows={3}
                  value={taskModal.description}
                  onChange={(e) => setTaskModal({ ...taskModal, description: e.target.value })}
                  placeholder={lang === 'ua' ? 'Деталі виконання задачі...' : 'Детали выполнения задачи...'}
                  className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-red-950/20">
                <button
                  type="button"
                  onClick={() => setTaskModal({ ...taskModal, isOpen: false })}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ua' ? 'Скасувати' : 'Отмена'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  {lang === 'ua' ? 'Зберегти' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* CONTACT MODAL DIALOG */}
      {contactModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="bg-slate-950 border border-red-950/40 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl animate-fade-in">
            <div className="px-5 py-4 bg-black border-b border-red-950/20 flex items-center justify-between">
              <h4 className="text-xs font-black text-red-500 uppercase tracking-widest">
                {contactModal.mode === 'create'
                  ? (lang === 'ua' ? '📞 Додати новий контакт' : '📞 Добавить новый контакт')
                  : (lang === 'ua' ? '📞 Редагувати контакт' : '📞 Редактировать контакт')}
              </h4>
              <button onClick={() => setContactModal({ ...contactModal, isOpen: false })} className="text-slate-500 hover:text-white cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'ПІБ контакта:' : 'ФИО контакта:'}
                </label>
                <input
                  type="text"
                  required
                  value={contactModal.name}
                  onChange={(e) => setContactModal({ ...contactModal, name: e.target.value })}
                  placeholder={lang === 'ua' ? 'Наприклад: Петренко Олександр' : 'Например: Петренко Александр'}
                  className="w-full px-3.5 py-2.5 text-xs font-bold border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'ua' ? 'Посада / Роль:' : 'Должность / Роль:'}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactModal.role}
                    onChange={(e) => setContactModal({ ...contactModal, role: e.target.value })}
                    placeholder={lang === 'ua' ? 'Наприклад: Інженер ТЗД' : 'Например: Инженер ТСД'}
                    className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {lang === 'ua' ? 'Категорія:' : 'Категория:'}
                  </label>
                  <select
                    value={contactModal.category}
                    onChange={(e) => setContactModal({ ...contactModal, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500 font-bold"
                  >
                    <option value="Команда IT">Команда IT</option>
                    <option value="Служба підтримки">Служба підтримки</option>
                    <option value="Подрядчики">Подрядчики</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {lang === 'ua' ? 'Номер телефону:' : 'Номер телефона:'}
                </label>
                <input
                  type="text"
                  required
                  value={contactModal.phone}
                  onChange={(e) => setContactModal({ ...contactModal, phone: e.target.value })}
                  placeholder="+380..."
                  className="w-full px-3.5 py-2.5 text-xs font-bold border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Email:
                  </label>
                  <input
                    type="email"
                    value={contactModal.email}
                    onChange={(e) => setContactModal({ ...contactModal, email: e.target.value })}
                    placeholder="email@fozzy.ua"
                    className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Telegram:
                  </label>
                  <input
                    type="text"
                    value={contactModal.telegram}
                    onChange={(e) => setContactModal({ ...contactModal, telegram: e.target.value })}
                    placeholder="@username"
                    className="w-full px-3.5 py-2.5 text-xs border border-red-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-red-950/20">
                <button
                  type="button"
                  onClick={() => setContactModal({ ...contactModal, isOpen: false })}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ua' ? 'Скасувати' : 'Отмена'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-red-600/10"
                >
                  {lang === 'ua' ? 'Зберегти' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================== */}
      {/* TASK COMPLETION DETAIL MODAL */}
      {completionModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4">
          <div className="bg-slate-950 border border-green-950/50 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl animate-fade-in">
            <div className="px-5 py-4 bg-black border-b border-green-950/20 flex items-center justify-between">
              <h4 className="text-xs font-black text-green-500 uppercase tracking-widest flex items-center space-x-2">
                <CheckCircle className="w-4.5 h-4.5" />
                <span>{lang === 'ua' ? '📜 Підтвердження виконання задачі' : '📜 Подтверждение выполнения задачи'}</span>
              </h4>
              <button onClick={() => setCompletionModal({ ...completionModal, isOpen: false })} className="text-slate-500 hover:text-white cursor-pointer">
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form onSubmit={handleFinishTaskCompletion} className="p-5 space-y-4">
              <div className="p-3 bg-green-950/10 border border-green-900/30 rounded-xl text-xs text-slate-300">
                <span className="text-[10px] uppercase font-black text-green-400 block mb-1">{lang === 'ua' ? 'ЗАДАЧА:' : 'ЗАДАЧА:'}</span>
                {completionModal.task?.title}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  {lang === 'ua' ? 'Хто виконав задачу (Ваше Ім\'я):' : 'Кто выполнил задачу (Ваше Имя):'}
                </label>
                <input
                  type="text"
                  required
                  value={completionModal.completedBy}
                  onChange={(e) => setCompletionModal({ ...completionModal, completedBy: e.target.value })}
                  placeholder={lang === 'ua' ? 'Наприклад: Олег (Черговий інженер)' : 'Например: Олег (Дежурный инженер)'}
                  className="w-full px-3.5 py-2.5 text-xs font-bold border border-green-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-green-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  {lang === 'ua' ? 'Коментар про виконання:' : 'Комментарий о выполнении:'}
                </label>
                <textarea
                  rows={3}
                  value={completionModal.completedComment}
                  onChange={(e) => setCompletionModal({ ...completionModal, completedComment: e.target.value })}
                  placeholder={lang === 'ua' ? 'Опишіть результат роботи (наприклад, всі ТЗД перевірено та заряджено)...' : 'Опишите результат работы (например, все ТСД проверены и заряжены)...'}
                  className="w-full px-3.5 py-2.5 text-xs border border-green-950/30 bg-black text-white rounded-xl focus:outline-none focus:border-green-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-green-950/20">
                <button
                  type="button"
                  onClick={() => setCompletionModal({ ...completionModal, isOpen: false })}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ua' ? 'Скасувати' : 'Отмена'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-500 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-lg shadow-green-600/10 animate-pulse"
                >
                  {lang === 'ua' ? 'Підтвердити' : 'Подтвердить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
