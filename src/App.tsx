/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Heart, 
  Activity, 
  Clock, 
  Users, 
  Phone, 
  MessageSquare, 
  Plus, 
  ChevronRight, 
  Check, 
  Volume2, 
  VolumeX, 
  Send, 
  Trash2, 
  LogOut, 
  User, 
  Settings, 
  AlertCircle, 
  CheckCircle2, 
  Play, 
  Mic, 
  Sparkles,
  ArrowRight,
  Shield,
  HelpCircle,
  BellRing
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// ============================================================================
// STRUCT CON BASE DE TIPOS (Type system para robustez y mantenibilidad)
// ============================================================================

interface Reminder {
  id: string;
  time: string; // Formato 24h ej "10:00"
  label: string; // Descripción ej "Tomar Enalapril (Presión)"
  completed: boolean;
  notes?: string;
  category: 'medicine' | 'activity' | 'appointment' | 'general';
}

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  phone: string;
  avatarSeed: string;
  online: boolean;
  lastActive?: string;
}

interface UserProfile {
  name: string;
  role: 'elder' | 'family';
  avatarSeed: string;
  contactPhone: string;
}

// ============================================================================
// MINT: SERVICIOS OPCIONALES Y CONEXIONES CON APIS REALES (Ready to Connect)
// ============================================================================

const firebaseAuthService = {
  getCurrentSession: async (): Promise<UserProfile> => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    const cached = localStorage.getItem('red_apoyo_user');
    if (cached) {
      return JSON.parse(cached);
    }
    const defaultProfile: UserProfile = {
      name: 'Carmen',
      role: 'elder',
      avatarSeed: 'Aneka',
      contactPhone: '+56 9 1234 5678',
    };
    localStorage.setItem('red_apoyo_user', JSON.stringify(defaultProfile));
    return defaultProfile;
  },

  updateProfile: async (profile: UserProfile): Promise<UserProfile> => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    localStorage.setItem('red_apoyo_user', JSON.stringify(profile));
    return profile;
  }
};

const supabaseService = {
  getReminders: async (): Promise<Reminder[]> => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const local = localStorage.getItem('red_apoyo_reminders');
    if (local) {
      return JSON.parse(local);
    }
    const initialReminders: Reminder[] = [
      { id: '1', time: '08:00', label: 'Desayuno y Vitamina D', completed: true, category: 'general' },
      { id: '2', time: '10:00', label: 'Tomar Enalapril (Presión)', completed: false, category: 'medicine', notes: '1 tableta con abundante agua' },
      { id: '3', time: '14:00', label: 'Caminar 15 minutos', completed: false, category: 'activity' },
      { id: '4', time: '21:00', label: 'Gota oftálmica (Ojo izq.)', completed: false, category: 'medicine' },
    ];
    localStorage.setItem('red_apoyo_reminders', JSON.stringify(initialReminders));
    return initialReminders;
  },

  saveReminders: async (reminders: Reminder[]): Promise<boolean> => {
    localStorage.setItem('red_apoyo_reminders', JSON.stringify(reminders));
    return true;
  }
};

const handleGeminiResponseMock = async (prompt: string, reminders: Reminder[]): Promise<string> => {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const query = prompt.toLowerCase();
  
  if (query.includes('medicamento') || query.includes('pastilla') || query.includes('remedio') || query.includes('tengo que tomar')) {
    const pendings = reminders.filter(r => !r.completed && r.category === 'medicine');
    if (pendings.length > 0) {
      return `Carmen, tienes pendientes de tomar: ${pendings.map(p => `${p.label} a las ${p.time}`).join(' y ')}. Recuerda tomar agua templada al tragarlas. ¡Te lo recuerdo con cariño!`;
    }
    return `Ya has tomado tus pastillas programadas por ahora, Carmen. No olvides que estoy aquí para avisarte la próxima vez.`;
  }
  
  if (query.includes('clima') || query.includes('tiempo') || query.includes('sol')) {
    return `Hoy hace un día templado y despejado de 21 grados. Excelente para caminar un ratito al sol o abrir un poco las ventanas. Recuerda abrigarte si corre un viento fresco.`;
  }
  
  if (query.includes('hijo') || query.includes('juan') || query.includes('familia') || query.includes('hija')) {
    return `Tu hijo Juan y Ana están conectados hoy en tu red de apoyo. Juan estuvo activo hace 15 minutos en la aplicación y vio que completaste tu alarma de las 08:00 AM. Se puso muy feliz de que te cuides.`;
  }
  
  if (query.includes('dolor') || query.includes('mal') || query.includes('emergencia') || query.includes('sos')) {
    return `Carmen, si te sientes muy mal o te duele algo fuerte, presiona el GRAN BOTÓN ROJO S.O.S. abajo, o dímelo y llamaré a Juan de inmediato. Intenta sentarte en un lugar seguro.`;
  }
  
  if (query.includes('hola') || query.includes('buenos dias') || query.includes('buenas tardes')) {
    return `¡Hola Carmen! Qué alegría saludarte. Soy tu asistente de compañía. Puedes preguntarme sobre tus medicinas, el clima, o simplemente pedirme que te cuente una historia corta y relajante. ¿De qué te gustaría conversar hoy?`;
  }
  
  if (query.includes('historia') || query.includes('cuento') || query.includes('abuelo') || query.includes('antiguo')) {
    return `Te cuento con cariño: Hace años, los relojes eran de cuerda y cada mañana la gente les daba cuerda con un suave tictac para comenzar el día. Hoy no te preocupes por la cuerda, yo cuido el tiempo por ti para que descanses y disfrutes tu día paseando. ¿Te gustó esta pequeña memoria?`;
  }
  
  return `Te escucho con mucha atención, Carmen. Entendí tu consulta. Recuerda que siempre puedes pedirme ayuda con tu agenda, saber cómo están tus hijos, o charlar un momento para acompañarnos.`;
};

// ============================================================================
// AUDIO SINTETIZADOR & SENSORY FEEDBACK (Web Audio API para Accesibilidad)
// ============================================================================

const playSynthesizedSound = (type: 'beep' | 'success' | 'alarm' | 'countdown') => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'beep') {
      osc.frequency.setValueAtTime(600, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'countdown') {
      osc.frequency.setValueAtTime(800, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } else if (type === 'success') {
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
      osc.frequency.setValueAtTime(1046.50, audioCtx.currentTime + 0.3); // C6
      gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } else if (type === 'alarm') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      osc.frequency.linearRampToValueAtTime(880, audioCtx.currentTime + 0.25);
      osc.frequency.linearRampToValueAtTime(440, audioCtx.currentTime + 0.5);
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    }
  } catch (e) {
    console.warn('El navegador bloqueó o no soporta Web Audio API temporalmente.', e);
  }
};

// ============================================================================
// COMPONENTE PRINCIPAL (App)
// ============================================================================

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'reminders' | 'sos' | 'assistant' | 'profile'>('dashboard');
  
  const [profile, setProfile] = useState<UserProfile>({
    name: 'Carmen',
    role: 'elder',
    avatarSeed: 'Aneka',
    contactPhone: '+56 9 1234 5678'
  });
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  const [sosProgress, setSosProgress] = useState<number>(0);
  const [sosActive, setSosActive] = useState<boolean>(false);
  const sosIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isPressingRef = useRef<boolean>(false);

  const [chatHistory, setChatHistory] = useState<Message[]>([
    { 
      id: 'welcome', 
      sender: 'assistant', 
      text: '¡Hola Carmen! Qué alegría saludarte. Soy tu asistente inteligente. Puedes preguntarme sobre tus medicinas, pedirme consejos para el clima o simplemente charlar. ¿Cómo te sientes hoy?',
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [isAiTyping, setIsAiTyping] = useState<boolean>(false);
  const [readAloud, setReadAloud] = useState<boolean>(true); 
  
  const [showAddReminderModal, setShowAddReminderModal] = useState<boolean>(false);
  const [newReminderTime, setNewReminderTime] = useState<string>('08:00');
  const [newReminderLabel, setNewReminderLabel] = useState<string>('');
  const [newReminderNotes, setNewReminderNotes] = useState<string>('');
  const [newReminderCategory, setNewReminderCategory] = useState<'medicine' | 'activity' | 'appointment' | 'general'>('medicine');
  
  const [familyContacts] = useState<FamilyMember[]>([
    { id: '1', name: 'Juan Álvarez', relation: 'Hijo', phone: '+56 9 8765 4321', avatarSeed: 'Felix', online: true, lastActive: 'Hace 5 min' },
    { id: '2', name: 'Ana Álvarez', relation: 'Hija', phone: '+56 9 9988 7766', avatarSeed: 'Aneka', online: true, lastActive: 'En línea' },
    { id: '3', name: 'Dr. Morales', relation: 'Cardiólogo', phone: '131', avatarSeed: 'Bastian', online: false, lastActive: 'Ayer' }
  ]);

  const [globalBanner, setGlobalBanner] = useState<string | null>(null);

  useEffect(() => {
    const initApp = async () => {
      try {
        const userSession = await firebaseAuthService.getCurrentSession();
        setProfile(userSession);
        
        const initialReminders = await supabaseService.getReminders();
        setReminders(initialReminders);
      } catch (e) {
        console.error('Error inicializando servicios', e);
      } finally {
        setLoading(false);
      }
    };
    initApp();
  }, []);

  const updateRemindersWithPersistence = (newReminders: Reminder[]) => {
    setReminders(newReminders);
    supabaseService.saveReminders(newReminders);
  };

  const toggleReminderCompleted = (id: string) => {
    playSynthesizedSound('beep');
    const updated = reminders.map(r => {
      if (r.id === id) {
        if (!r.completed) playSynthesizedSound('success');
        return { ...r, completed: !r.completed };
      }
      return r;
    });
    updateRemindersWithPersistence(updated);

    const target = reminders.find(r => r.id === id);
    if (target && !target.completed) {
      triggerGlobalBanner(`¡Muy bien hecho Carmen! Registrado: "${target.label}"`);
    }
  };

  const deleteReminder = (id: string) => {
    playSynthesizedSound('beep');
    const updated = reminders.filter(r => r.id !== id);
    updateRemindersWithPersistence(updated);
    triggerGlobalBanner('Recordatorio eliminado correctamente.');
  };

  const handleCreateReminderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReminderLabel.trim()) return;

    const newRem: Reminder = {
      id: Date.now().toString(),
      time: newReminderTime,
      label: newReminderLabel,
      completed: false,
      notes: newReminderNotes.trim() ? newReminderNotes : undefined,
      category: newReminderCategory
    };

    const updated = [...reminders, newRem].sort((a, b) => a.time.localeCompare(b.time));
    updateRemindersWithPersistence(updated);
    
    setShowAddReminderModal(false);
    setNewReminderLabel('');
    setNewReminderNotes('');
    setNewReminderTime('08:00');
    playSynthesizedSound('success');
    triggerGlobalBanner(`Nueva alarma programada: ${newRem.time} - ${newRem.label}`);
  };

  const triggerGlobalBanner = (message: string) => {
    setGlobalBanner(message);
    setTimeout(() => {
      setGlobalBanner(null);
    }, 4000);
  };

  const handleSosPressDown = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    if (sosActive) return; 
    
    isPressingRef.current = true;
    setSosProgress(0);
    playSynthesizedSound('beep');

    let current = 0;
    sosIntervalRef.current = setInterval(() => {
      if (!isPressingRef.current) {
        clearInterval(sosIntervalRef.current!);
        return;
      }
      current += 4; 
      
      if (current % 12 === 0) {
        playSynthesizedSound('countdown');
      }

      if (current >= 100) {
        setSosProgress(100);
        setSosActive(true);
        playSynthesizedSound('alarm');
        clearInterval(sosIntervalRef.current!);
        triggerGlobalBanner("🚨 S.O.S. ACTIVADO: Llamando al 131 y alertando a Juan Álvarez y Ana Álvarez");
      } else {
        setSosProgress(current);
      }
    }, 120);
  };

  const handleSosRelease = () => {
    isPressingRef.current = false;
    if (sosIntervalRef.current) {
      clearInterval(sosIntervalRef.current);
    }
    if (!sosActive) {
      setSosProgress(0); 
    }
  };

  const handleCancelSos = () => {
    playSynthesizedSound('beep');
    setSosActive(false);
    setSosProgress(0);
    isPressingRef.current = false;
    triggerGlobalBanner("Llamada de S.O.S. cancelada con éxito.");
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: inputMessage,
      timestamp: new Date()
    };

    setChatHistory(prev => [...prev, userMsg]);
    setInputMessage('');
    setIsAiTyping(true);
    playSynthesizedSound('beep');

    setTimeout(() => {
      const chatEl = document.getElementById('chat-messages-container');
      if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;
    }, 50);

    try {
      const responseText = await handleGeminiResponseMock(userMsg.text, reminders);
      
      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'assistant',
        text: responseText,
        timestamp: new Date()
      };

      setChatHistory(prev => [...prev, assistantMsg]);
      
      if (readAloud) {
        speakResponseText(responseText);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAiTyping(false);
      setTimeout(() => {
        const chatEl = document.getElementById('chat-messages-container');
        if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;
      }, 50);
    }
  };

  const speakResponseText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel(); 
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-ES'; 
      utterance.rate = 0.9; 
      utterance.pitch = 1.0; 
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      playSynthesizedSound('beep');
    }
  };

  const handleChangeRole = async (newRole: 'elder' | 'family') => {
    playSynthesizedSound('success');
    const updated = {
      ...profile,
      role: newRole,
      name: newRole === 'elder' ? 'Carmen' : 'Juan Álvarez'
    };
    const res = await firebaseAuthService.updateProfile(updated);
    setProfile(res);
    triggerGlobalBanner(`Se cambió al modo: ${newRole === 'elder' ? 'Adulto Mayor (Carmen)' : 'Familiar/Cuidador (Juan)'}`);
  };

  const getNextReminder = (): Reminder | null => {
    const uncompleted = reminders.filter(r => !r.completed);
    if (uncompleted.length === 0) return null;
    
    const now = new Date();
    const currentStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    const todaysNext = uncompleted.filter(r => r.time >= currentStr);
    if (todaysNext.length > 0) {
      return todaysNext[0]; 
    }
    return uncompleted[0]; 
  };

  const nextReminder = getNextReminder();
  const totalRemindersCount = reminders.length;
  const completedRemindersCount = reminders.filter(r => r.completed).length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6 text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 mb-6"></div>
        <h2 className="text-3xl font-extrabold text-slate-800">Red de Apoyo</h2>
        <p className="text-xl text-slate-500 mt-2 font-medium">Cargando tu espacio seguro y accesible...</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 font-sans antialiased text-slate-900 select-none">
      
      {/* ============================================================================
          BANNER GLOBAL DE NOTIFICACIÓN
          ============================================================================ */}
      <AnimatePresence>
        {globalBanner && (
          <motion.div 
            initial={{ opacity: 0, y: -60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -60 }}
            className="fixed top-0 left-0 right-0 z-50 bg-blue-600 text-white border-b-4 border-blue-800 p-5 font-bold text-center text-lg md:text-xl shadow-xl flex items-center justify-center gap-3"
            id="global-alert-toast"
          >
            <AlertCircle className="w-8 h-8 shrink-0" />
            <span>{globalBanner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============================================================================
          CABECERA (Sleek Interface: High Clarity & Direct Addressing, border-b-4, shadow-md)
          ============================================================================ */}
      <header className="flex justify-between items-center h-24 px-6 md:px-10 w-full bg-white z-40 border-b-4 border-blue-600 fixed top-0 left-0 shadow-md">
        <div className="flex items-center gap-4" id="header-brand">
          <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center border-2 border-blue-500 overflow-hidden shrink-0">
            <div className="text-xl font-black text-blue-700">
              {profile.role === 'elder' ? 'CG' : 'JA'}
            </div>
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-800 leading-tight">
              Hola, {profile.role === 'elder' ? 'Carmen García' : 'Juan Álvarez'}
            </h1>
            <p className="text-md text-slate-500 font-semibold hidden sm:block">
              Hoy es {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
        </div>
        
        {/* Dynamic Connected Alarm System Badge */}
        <div className="flex items-center gap-3 bg-blue-50 px-4 py-2 border border-blue-200 rounded-2xl shadow-sm">
          <div className="w-4.5 h-4.5 bg-green-500 rounded-full animate-pulse shrink-0"></div>
          <span className="text-sm md:text-md font-bold text-blue-800 uppercase tracking-wide">Sistema Conectado</span>
        </div>
      </header>

      {/* ============================================================================
          MAIN CANVAS CONTAINER (Márgenes proporcionales)
          ============================================================================ */}
      <main className="flex-grow pt-28 pb-36 px-4 max-w-4xl w-full mx-auto" id="app-canvas">
        <AnimatePresence mode="wait">
          
          {/* 1. SECCIÓN INICIO - DASHBOARD */}
          {activeTab === 'dashboard' && (
            <motion.section 
              key="dashboard"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.25 }}
              className="space-y-8"
            >
              {/* SOS EMERGENCY BUTTON - Primary Accessibility Target (Sleek 3D push-button style) */}
              <button 
                onClick={() => {
                  setActiveTab('sos');
                  playSynthesizedSound('beep');
                }}
                className="w-full bg-red-600 hover:bg-red-700 text-white rounded-[40px] shadow-2xl flex items-center justify-between p-8 md:px-12 transition-all border-b-8 border-red-800 hover:-translate-y-0.5 active:translate-y-1 active:border-b-2 cursor-pointer duration-100"
              >
                <div className="flex items-center gap-6 md:gap-8">
                  <div className="w-16 h-16 md:w-20 md:h-20 bg-white/20 rounded-full flex items-center justify-center shrink-0">
                    <Phone className="w-10 h-10 md:w-12 md:h-12 text-white" />
                  </div>
                  <span className="text-3xl md:text-5xl font-black tracking-tight text-left">AYUDA SOS</span>
                </div>
                <div className="text-lg md:text-xl font-bold opacity-80 uppercase tracking-widest hidden sm:block">Presione aquí</div>
              </button>

              {/* AI Assistant Widget (Gradient blue-indigo layout) */}
              <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-[40px] p-8 text-white relative overflow-hidden shadow-xl flex flex-col justify-between">
                <div className="relative z-10 space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-white/20 rounded-2xl shrink-0">
                      <Sparkles className="w-8 h-8 text-white" />
                    </div>
                    <h2 className="text-2xl md:text-3xl font-black">Asistente Virtual</h2>
                  </div>
                  <p className="text-xl md:text-2xl leading-relaxed font-semibold">
                    "{profile.role === 'elder' ? 'Carmen, recuerda que hoy tienes una caminata ligera a las 5:00 PM. ¿Te gustaría que te llame a esa hora?' : 'Hola Juan, todo marcha bien. Carmen ha tomado sus medicinas a tiempo hoy.'}"
                  </p>
                  <div className="flex gap-4">
                    <button 
                      onClick={() => {
                        setActiveTab('assistant');
                        setInputMessage('Sí, por favor');
                        playSynthesizedSound('success');
                      }}
                      className="bg-white text-blue-700 px-6 py-3.5 rounded-2xl text-lg font-extrabold shadow-lg hover:bg-slate-50 transition-all cursor-pointer active:scale-95"
                    >
                      Sí, por favor
                    </button>
                    <button 
                      onClick={() => {
                        setActiveTab('assistant');
                        setInputMessage('Ahora no');
                        playSynthesizedSound('beep');
                      }}
                      className="bg-blue-500/40 border-2 border-white/30 text-white px-6 py-3.5 rounded-2xl text-lg font-extrabold hover:bg-blue-500/60 transition-all cursor-pointer active:scale-95"
                    >
                      Ahora no
                    </button>
                  </div>
                </div>
                {/* Decorative circle details */}
                <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>
              </div>

              {/* Reminders list block (Sleek layout cards) */}
              <div className="bg-white rounded-[40px] shadow-lg border border-slate-200 overflow-hidden flex flex-col">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                  <h3 className="text-2xl font-black text-slate-800">Recordatorios de hoy</h3>
                  <span className="bg-blue-100 text-blue-800 px-4 py-1.5 rounded-full text-lg font-bold">
                    {totalRemindersCount - completedRemindersCount} Pendientes
                  </span>
                </div>
                
                <div className="p-6 flex flex-col gap-5">
                  {reminders.slice(0, 3).map((rem) => {
                    let itemBg = "bg-blue-50 border-blue-200 text-blue-800";
                    let iconBg = "bg-blue-500";
                    if (rem.completed) {
                      itemBg = "bg-green-50 border-green-200 opacity-60 text-green-800";
                      iconBg = "bg-green-500";
                    } else if (rem.category === 'medicine') {
                      itemBg = "bg-orange-50 border-orange-200 text-orange-900";
                      iconBg = "bg-orange-500";
                    }
                    
                    return (
                      <div key={rem.id} className={`flex items-center justify-between gap-5 p-5 border-2 rounded-3xl ${itemBg}`}>
                        <div className="flex items-center gap-5 min-w-0">
                          <div className={`w-14 h-14 ${iconBg} rounded-2xl flex items-center justify-center text-white text-2xl shrink-0`}>
                            {rem.category === 'medicine' ? '💊' : rem.category === 'activity' ? '👟' : '📋'}
                          </div>
                          <div>
                            <p className="text-xl md:text-2xl font-black text-slate-800 truncate">{rem.label}</p>
                            <p className={`text-md font-bold mt-0.5 ${rem.completed ? 'text-green-700' : rem.category === 'medicine' ? 'text-orange-700' : 'text-blue-700'}`}>
                              {rem.completed ? 'Completado' : `${rem.time} AM`}
                            </p>
                          </div>
                        </div>
                        <button 
                          onClick={() => toggleReminderCompleted(rem.id)}
                          className={`w-12 h-12 rounded-xl border-3 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                            rem.completed 
                              ? 'bg-green-600 border-green-600 text-white' 
                              : 'bg-white border-slate-300 hover:border-slate-400'
                          }`}
                          aria-label="Marcar como listo"
                        >
                          {rem.completed && <Check className="w-8 h-8 stroke-[3.5px]" />}
                        </button>
                      </div>
                    );
                  })}

                  <button 
                    onClick={() => setActiveTab('reminders')}
                    className="h-14 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-lg rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer shadow-sm"
                  >
                    <span>Ver todas tus alarmas</span>
                    <ArrowRight className="w-5 h-5 text-slate-500" />
                  </button>
                </div>
              </div>

              {/* Bottom secondary information (Sleek grid) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-[40px] border border-slate-200 p-6 flex flex-col justify-between gap-4 shadow-lg">
                  <div className="flex items-center gap-3">
                    <Users className="w-8 h-8 text-blue-600" />
                    <h3 className="text-xl font-black text-slate-800">Cuidadores Activos</h3>
                  </div>
                  <div className="flex -space-x-4 items-center">
                    {familyContacts.map(contact => (
                      <img 
                        key={contact.id}
                        src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${contact.avatarSeed}`} 
                        alt="Avatar" 
                        className="w-12 h-12 rounded-full border-2 border-white bg-slate-100 shrink-0 shadow"
                      />
                    ))}
                    <div className="w-12 h-12 rounded-full bg-blue-100 border-2 border-white flex items-center justify-center text-blue-700 text-md font-extrabold shadow">
                      +2
                    </div>
                  </div>
                  <p className="text-md font-bold text-slate-600 mt-1">Juan, Ana y el Dr. Morales están coordinados.</p>
                </div>

                <div className="bg-amber-50 rounded-[40px] border border-amber-200 p-6 flex flex-col justify-between gap-3 shadow-lg">
                  <div className="flex items-center gap-3">
                    <HelpCircle className="w-8 h-8 text-amber-700" />
                    <h4 className="text-lg font-black text-amber-900">Consejos de Carmen</h4>
                  </div>
                  <p className="text-md font-bold text-amber-800 leading-relaxed">
                    Carmen, todos los botones son gigantes y fáciles de presionar en casa. Si necesitas que el asistente te lea tu agenda en voz alta, toca "Asistente" abajo.
                  </p>
                </div>
              </div>
            </motion.section>
          )}

          {/* 2. SECCIÓN ALARMAS */}
          {activeTab === 'reminders' && (
            <motion.section 
              key="reminders"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center bg-white p-6 rounded-[35px] border border-slate-200 shadow-md">
                <div>
                  <h2 className="text-3xl font-black text-slate-800">Tus Alarmas de Salud</h2>
                  <p className="text-md font-semibold text-slate-500 mt-0.5">Controla las medicinas y tus actividades diarias.</p>
                </div>

                <button 
                  onClick={() => setShowAddReminderModal(true)}
                  className="h-14 px-6 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-lg rounded-2xl flex items-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer touch-manipulation"
                  id="add-alarm-btn"
                >
                  <Plus className="w-6 h-6 stroke-[3px]" />
                  <span>Programar</span>
                </button>
              </div>

              {/* List of custom tactile alarm cards */}
              <div className="space-y-5" id="reminders-list">
                {reminders.length === 0 ? (
                  <div className="bg-white border text-center p-12 rounded-[40px] shadow-sm space-y-3">
                    <Clock className="w-14 h-14 text-slate-400 mx-auto" />
                    <p className="text-xl font-bold text-slate-600">No tienes alarmas programadas en este ciclo.</p>
                  </div>
                ) : (
                  reminders.map((rem) => {
                    let containerBg = "bg-blue-50 border-blue-200 text-blue-800";
                    let prefixIcon = "💊";
                    if (rem.completed) {
                      containerBg = "bg-green-50 border-green-200 opacity-60 text-green-900";
                      prefixIcon = "✅";
                    } else if (rem.category === 'activity') {
                      containerBg = "bg-indigo-50 border-indigo-200 text-indigo-900";
                      prefixIcon = "👟";
                    } else if (rem.category === 'appointment') {
                      containerBg = "bg-purple-50 border-purple-200 text-purple-900";
                      prefixIcon = "🩺";
                    } else if (rem.category === 'medicine') {
                      containerBg = "bg-orange-50 border-orange-200 text-orange-900";
                      prefixIcon = "💊";
                    }

                    return (
                      <div 
                        key={rem.id}
                        className={`bg-white border-2 border-slate-200 rounded-3xl p-5 flex items-center justify-between gap-4 transition-all shadow-md ${containerBg}`}
                        style={{ minHeight: '90px' }}
                      >
                        <div className="flex items-start gap-5">
                          {/* Oversized selector block */}
                          <button 
                            onClick={() => toggleReminderCompleted(rem.id)}
                            className={`w-12 h-12 rounded-xl shrink-0 border-3 flex items-center justify-center transition-all cursor-pointer ${
                              rem.completed 
                                ? 'bg-green-700 border-green-700 text-white' 
                                : 'bg-white border-slate-300'
                            }`}
                            aria-label="Marcar completada"
                          >
                            {rem.completed && <Check className="w-8 h-8 stroke-[3.5px]" />}
                          </button>

                          <div>
                            <span className="text-2xl font-black block tracking-tight">
                              {rem.time}
                            </span>
                            <span className="text-xl font-bold leading-tight block mt-0.5">
                              {prefixIcon} {rem.label}
                            </span>
                            {rem.notes && (
                              <p className="text-md text-slate-600 italic mt-1 font-medium bg-white/40 px-2 py-1 rounded-lg">
                                Nota: {rem.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <button 
                          onClick={() => deleteReminder(rem.id)}
                          className="h-12 w-12 shrink-0 rounded-xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center hover:bg-red-100 cursor-pointer active:scale-95 transition-all shadow-sm"
                          aria-label="Eliminar"
                        >
                          <Trash2 className="w-6 h-6" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.section>
          )}

          {/* 3. SECCIÓN S.O.S - BOTÓN DE ASISTENCIA RÁPIDA (Oversized, border-b-8 shadow-2xl tactile) */}
          {activeTab === 'sos' && (
            <motion.section 
              key="sos"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col items-center justify-center min-h-[500px] space-y-10 py-6 text-center"
            >
              <div className="space-y-3">
                <h2 className="text-4xl font-extrabold text-red-655 tracking-tight col-span-12">
                  ¿Necesitas ayuda urgente Carmen?
                </h2>
                <p className="text-lg md:text-xl text-slate-500 max-w-md mx-auto px-4 font-bold leading-relaxed">
                  Presiona el gran botón rojo durante <strong className="text-red-600 underline">3 segundos</strong> para enviar una alerta inmediata por SMS a tu familia.
                </p>
              </div>

              {/* Circle progress container */}
              <div className="relative w-72 h-72 flex items-center justify-center select-none" id="sos-interactive-container">
                
                {/* SVG Timer */}
                <svg className="absolute w-full h-full rotate-[-90deg]">
                  <circle 
                    cx="144" 
                    cy="144" 
                    r="125" 
                    stroke="#fee2e2" 
                    strokeWidth="14" 
                    fill="transparent" 
                  />
                  <circle 
                    cx="144" 
                    cy="144" 
                    r="125" 
                    stroke="#dc2626" 
                    strokeWidth="14" 
                    fill="transparent" 
                    strokeDasharray={2 * Math.PI * 125}
                    strokeDashoffset={2 * Math.PI * 125 * (1 - sosProgress / 100)}
                    strokeLinecap="round"
                    className="transition-all duration-100 ease-out"
                  />
                </svg>

                {/* Tactile SOS button with border-b-8 */}
                <button 
                  onMouseDown={handleSosPressDown}
                  onMouseUp={handleSosRelease}
                  onMouseLeave={handleSosRelease}
                  onTouchStart={handleSosPressDown}
                  onTouchEnd={handleSosRelease}
                  className={`w-56 h-56 rounded-full flex flex-col items-center justify-center transition-all duration-150 transform cursor-pointer border-4 border-white select-none relative z-10 touch-manipulation active:scale-95 ${
                    sosActive 
                      ? 'bg-amber-100 text-red-600 ring-8 ring-red-100 shadow-none border-b-2' 
                      : 'bg-red-600 hover:bg-red-700 text-white shadow-2xl border-b-8 border-red-800'
                  }`}
                  aria-label="Botón de S.O.S."
                >
                  <span className="text-5xl animate-pulse">🚨</span>
                  <span className="text-3xl font-black mt-2 tracking-wider">
                    {sosActive ? "ALERTA" : "S.O.S."}
                  </span>
                  {!sosActive && sosProgress > 0 && (
                    <span className="text-lg font-bold text-white bg-red-950 px-2.5 py-1 rounded-full mt-2 animate-ping absolute bottom-6">
                      {Math.round(sosProgress)}%
                    </span>
                  )}
                </button>
              </div>

              <AnimatePresence mode="wait">
                {sosActive ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    className="bg-red-50 border-2 border-red-400 p-6 rounded-[35px] w-full max-w-md space-y-4 shadow-xl"
                  >
                    <div className="flex items-center gap-3 justify-center text-red-600 font-extrabold text-2xl">
                      <AlertCircle className="w-8 h-8 animate-spin" />
                      <span>🚨 CENTRAL COMPRENDIDA 🚨</span>
                    </div>
                    <p className="text-lg text-slate-800 font-bold">
                      Aviso enviado con tu ubicación GPS satelital a tu hijo <strong>Juan</strong>, tu hija <strong>Ana</strong>. Se inició el protocolo de contención.
                    </p>
                    
                    <div className="border-t border-red-100 pt-3 space-y-1 block text-left">
                      <p className="text-red-900 font-black">Cuidadores Notificados:</p>
                      <ul className="text-slate-600 block text-md font-bold space-y-1 mt-1">
                        <li>📞 Juan Álvarez ({familyContacts[0].phone})</li>
                        <li>📞 Ana Álvarez ({familyContacts[1].phone})</li>
                        <li>🩺 Servicio Médico (131)</li>
                      </ul>
                    </div>

                    <button 
                      onClick={handleCancelSos}
                      className="h-14 w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-lg rounded-2xl transition-all cursor-pointer active:scale-95 shadow-md mt-4"
                    >
                      CANCELAR LLAMADA (Falsa alarma)
                    </button>
                  </motion.div>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="space-y-2 min-h-[80px]"
                  >
                    <p className="text-slate-500 font-bold text-lg">
                      Mantén presionado tu dedo sobre el botón rojo para alertar a la red.
                    </p>
                    <div className="flex gap-4 justify-center items-center">
                      <span className="text-sm border border-slate-300 text-slate-500 font-bold py-1 px-3.5 rounded-full bg-white shadow-sm">
                        Sistema SABS Conectado
                      </span>
                      <span className="text-sm border border-slate-300 text-slate-500 font-bold py-1 px-3.5 rounded-full bg-white shadow-sm">
                        Ubicación GPS On
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          )}

          {/* 4. SECCIÓN ASISTENTE IA (Sleek layout with white container & indigo-gradient header accents) */}
          {activeTab === 'assistant' && (
            <motion.section 
              key="assistant"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col h-[calc(100vh-220px)] min-h-[500px]"
            >
              {/* Voice Assistant Header Card */}
              <div className="bg-gradient-to-r from-indigo-600 to-blue-700 p-5 rounded-3xl flex items-center justify-between gap-4 shrink-0 mb-5 shadow-lg text-white">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center border-2 border-white/40">
                    <Sparkles className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black">Tu Asistente Virtual</h2>
                    <p className="text-md font-semibold text-white/80">Siempre con atención abierta.</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 p-1 rounded-2xl shrink-0">
                  <button 
                    onClick={() => {
                      setReadAloud(!readAloud);
                      playSynthesizedSound('beep');
                      if (readAloud) stopSpeaking();
                    }}
                    className={`h-11 px-4 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      readAloud 
                        ? 'bg-white text-blue-800' 
                        : 'bg-white/10 text-white'
                    }`}
                  >
                    {readAloud ? <Volume2 className="w-5 h-5 text-blue-700" /> : <VolumeX className="w-5 h-5 text-white" />}
                    <span className="text-sm font-extrabold uppercase">{readAloud ? "LECTURA ON" : "MUTEAR"}</span>
                  </button>
                </div>
              </div>

              {/* Chat container list */}
              <div 
                id="chat-messages-container"
                className="flex-grow bg-white border border-slate-200 rounded-[35px] p-5 md:p-6 overflow-y-auto space-y-4 shadow-lg min-h-[250px]"
              >
                {chatHistory.map((msg) => (
                  <div 
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div 
                      className={`p-4 md:p-5 rounded-3xl max-w-[85%] border-2 text-xl leading-relaxed font-bold shadow-sm ${
                        msg.sender === 'user' 
                          ? 'bg-blue-50 border-blue-200 text-blue-900 rounded-br-none' 
                          : 'bg-indigo-50 border-indigo-150 text-slate-800 rounded-bl-none'
                      }`}
                    >
                      {msg.sender === 'assistant' && (
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs font-bold text-indigo-700 bg-white border border-indigo-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                            Asistente de Carmen
                          </span>
                          {readAloud && (
                            <button 
                              onClick={() => speakResponseText(msg.text)} 
                              className="text-xs font-bold text-blue-700 hover:text-blue-800 px-2 py-0.5 cursor-pointer ml-auto flex items-center gap-0.5"
                            >
                              <Volume2 className="w-3.5 h-3.5" /> Volver a leer
                            </button>
                          )}
                        </div>
                      )}
                      
                      <p>{msg.text}</p>
                      
                      <span className="text-xs text-slate-400 block text-right mt-1 font-semibold">
                        {msg.timestamp.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}

                {isAiTyping && (
                  <div className="flex justify-start">
                    <div className="bg-indigo-50 border-2 border-indigo-100 p-5 rounded-3xl rounded-bl-none max-w-[85%] flex items-center gap-3 shadow-sm">
                      <div className="flex space-x-1.5 shrink-0">
                        <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-3 h-3 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                      <span className="text-lg font-bold text-indigo-800 animate-pulse">Carmen está escuchando...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Suggestions shortcuts */}
              <div className="flex gap-2.5 overflow-x-auto py-3 px-1 shrink-0 scrollbar-none" style={{ scrollbarWidth: 'none' }}>
                <button 
                  onClick={() => setInputMessage('¿Qué medicinas tengo que tomar hoy?')}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 px-4 rounded-full border border-slate-300 shrink-0 text-sm cursor-pointer transition-all active:scale-95"
                >
                  💊 ¿Qué pastillas me faltan hoy?
                </button>
                <button 
                  onClick={() => setInputMessage('¿Cómo está el clima afuera?')}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 px-4 rounded-full border border-slate-300 shrink-0 text-sm cursor-pointer transition-all active:scale-95"
                >
                  ☀️ ¿Cómo está el clima afuera?
                </button>
                <button 
                  onClick={() => setInputMessage('Háblame de mi familia')}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 px-4 rounded-full border border-slate-300 shrink-0 text-sm cursor-pointer transition-all active:scale-95"
                >
                  🏠 ¿Quiénes están conectados?
                </button>
                <button 
                  onClick={() => setInputMessage('Cuéntame una historia corta para alegrarme')}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold py-2.5 px-4 rounded-full border border-slate-300 shrink-0 text-sm cursor-pointer transition-all active:scale-95"
                >
                  📖 Cuéntame una historia corta
                </button>
              </div>

              {/* Chat Text Input Section */}
              <div className="flex gap-3 pt-1 shrink-0">
                <div className="flex-grow bg-white border-2 border-slate-300 focus-within:border-blue-600 rounded-2xl px-4 flex items-center shadow-md">
                  <input 
                    type="text" 
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Escribe o presiona el botón para hablar, Carmen..."
                    className="w-full h-14 border-none focus:outline-none font-bold text-xl text-slate-800 bg-transparent placeholder-slate-400"
                    id="chat-input"
                    aria-label="Mensaje para el Asistente"
                  />
                </div>
                
                <button 
                  onClick={handleSendMessage}
                  className="w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full flex items-center justify-center shadow-md active:scale-90 transition-all cursor-pointer shrink-0"
                  aria-label="Enviar mensaje"
                >
                  <Send className="w-7 h-7" />
                </button>

                <button 
                  onClick={() => {
                    setInputMessage('¿Necesito abrigo hoy para salir?');
                    playSynthesizedSound('beep');
                    triggerGlobalBanner('Micrófono simulado: Escuchando dictado de voz...');
                  }}
                  className="w-14 h-14 bg-red-500 hover:bg-red-650 text-white border-2 border-red-700 rounded-full flex items-center justify-center shadow-md active:scale-90 transition-all cursor-pointer shrink-0"
                  aria-label="Dictar por voz"
                  title="Presiona para hablar"
                >
                  <Mic className="w-7 h-7 animate-pulse" />
                </button>
              </div>
            </motion.section>
          )}

          {/* 5. SECCIÓN CONFIGURACIÓN Y PERFILES */}
          {activeTab === 'profile' && (
            <motion.section 
              key="profile"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="bg-white p-6 rounded-[35px] border border-slate-200 shadow-md space-y-3">
                <h2 className="text-3xl font-black text-slate-850">Seguridad y Perfil de Red</h2>
                <p className="text-slate-500 text-lg font-bold">
                  Cambia de dispositivo o de rol de supervisión. Los cuidadores tienen accesos a config adicionales.
                </p>
              </div>

              {/* Roles Panel Widget */}
              <div className="bg-white p-6 rounded-[35px] border border-slate-200 space-y-4 shadow-md">
                <h3 className="text-xl font-black text-slate-800">Cambiar de Perfil Activo</h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Carmen Mayor */}
                  <button 
                    onClick={() => handleChangeRole('elder')}
                    className={`p-5 rounded-2xl border-3 text-left transition-all cursor-pointer ${
                      profile.role === 'elder'
                        ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-100'
                        : 'border-slate-200 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-4xl">👵</span>
                      {profile.role === 'elder' && <span className="bg-blue-600 text-white text-xs font-black px-2.5 py-1 rounded-full uppercase">Activo</span>}
                    </div>
                    <h4 className="text-xl font-black text-blue-800 mt-2">Modo Adulto Mayor</h4>
                    <p className="text-sm font-semibold text-slate-500 mt-1">
                      Fuentes gigantescas, botón SOS SABS destacado, dictador de asistente y alarma simplificada.
                    </p>
                  </button>

                  {/* Juan Cuidador */}
                  <button 
                    onClick={() => handleChangeRole('family')}
                    className={`p-5 rounded-2xl border-3 text-left transition-all cursor-pointer ${
                      profile.role === 'family'
                        ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-100'
                        : 'border-slate-200 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <span className="text-4xl">🧑</span>
                      {profile.role === 'family' && <span className="bg-indigo-600 text-white text-xs font-black px-2.5 py-1 rounded-full uppercase">Activo</span>}
                    </div>
                    <h4 className="text-xl font-black text-indigo-800 mt-2">Modo Cuidador</h4>
                    <p className="text-sm font-semibold text-slate-500 mt-1">
                      Controlador de alarmas de salud, panel de registro de medicamentos y supervisión remota.
                    </p>
                  </button>
                </div>
              </div>

              {/* Family Contacts Widget */}
              <div className="bg-white p-6 rounded-[35px] border border-slate-200 space-y-4 shadow-md">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <h3 className="text-xl font-black text-slate-800">Cuidadores y Avisos Coordinados</h3>
                  <span className="text-xs bg-slate-100 text-slate-650 font-black px-3 py-1.5 rounded-full border border-slate-200">
                    SABS V3 Activo
                  </span>
                </div>

                <div className="space-y-3">
                  {familyContacts.map(contact => (
                    <div key={contact.id} className="flex justify-between items-center bg-slate-50 p-4 border rounded-2xl shadow-inner">
                      <div className="flex items-center gap-3">
                        <img 
                          src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${contact.avatarSeed}`} 
                          alt="Avatar" 
                          className="w-12 h-12 bg-white rounded-full border border-slate-200"
                        />
                        <div>
                          <p className="font-extrabold text-lg text-slate-800">{contact.name}</p>
                          <p className="text-sm text-slate-500 font-bold">{contact.relation} • {contact.phone}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`h-3 w-3 rounded-full ${contact.online ? 'bg-green-500 animate-pulse' : 'bg-slate-350'}`}></span>
                        <span className="text-xs font-black text-slate-500 uppercase">{contact.online ? "EN LÍNEA" : "DESCONECTADO"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exit Card layout */}
              <div className="bg-red-50 border border-red-200 p-5 rounded-3xl flex items-center justify-between">
                <div>
                  <p className="font-black text-lg text-red-900">¿Quieres salir del perfil seguro?</p>
                  <p className="text-sm font-bold text-red-750">Se requerirá código PIN para volver a entrar.</p>
                </div>
                <button 
                  onClick={() => {
                    localStorage.removeItem('red_apoyo_user');
                    playSynthesizedSound('beep');
                    triggerGlobalBanner('Cerrando sesión simulada...');
                    setTimeout(() => {
                      window.location.reload();
                    }, 1000);
                  }}
                  className="h-12 px-5 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl border border-red-800 flex items-center gap-2 active:scale-95 transition-all cursor-pointer shadow-md"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Cerrar</span>
                </button>
              </div>
            </motion.section>
          )}

        </AnimatePresence>
      </main>

      {/* ============================================================================
          MODAL DE AÑADIR RECORDATORIO (Tactile styling)
          ============================================================================ */}
      <AnimatePresence>
        {showAddReminderModal && (
          <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ y: 200, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 200, opacity: 0 }}
              className="bg-white rounded-t-[35px] sm:rounded-[35px] border-4 border-blue-600 w-full max-w-lg overflow-hidden flex flex-col shadow-2xl relative"
            >
              <div className="bg-blue-600 text-white p-5 flex items-center justify-between">
                <span className="text-2xl font-black">Programar Alarma</span>
                <span className="text-xs bg-white text-blue-700 font-extrabold px-3 py-1.5 rounded-full uppercase tracking-widest leading-none">
                  Familiar / Cuidador
                </span>
              </div>

              <form onSubmit={handleCreateReminderSubmit} className="p-6 space-y-5">
                
                {/* 1. Hora */}
                <div className="space-y-2">
                  <label htmlFor="alarm-time-input" className="text-lg font-extrabold text-blue-700 block">
                    Selecciona la hora de la Alarma:
                  </label>
                  <input 
                    type="time"
                    id="alarm-time-input"
                    value={newReminderTime}
                    onChange={(e) => setNewReminderTime(e.target.value)}
                    required
                    className="w-full h-14 border-3 border-slate-300 rounded-xl text-2xl font-black text-blue-800 px-4 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {/* 2. Etiqueta / Nombre */}
                <div className="space-y-2">
                  <label htmlFor="alarm-label-input" className="text-lg font-extrabold text-blue-700 block">
                    Nombre del recordatorio (ej. "Tomar Enalapril"):
                  </label>
                  <input 
                    type="text"
                    id="alarm-label-input"
                    value={newReminderLabel}
                    onChange={(e) => setNewReminderLabel(e.target.value)}
                    required
                    placeholder="Escribe la medicina o la actividad..."
                    className="w-full h-14 border-3 border-slate-300 rounded-xl text-lg font-bold text-slate-800 px-4 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {/* 3. Categoría */}
                <div className="space-y-2">
                  <label htmlFor="alarm-category-select" className="text-lg font-extrabold text-blue-700 block">
                    Categoría de alarma:
                  </label>
                  <select
                    id="alarm-category-select"
                    value={newReminderCategory}
                    onChange={(e) => setNewReminderCategory(e.target.value as any)}
                    className="w-full h-14 border-3 border-slate-300 rounded-xl text-lg font-bold text-slate-800 px-4 focus:border-blue-600 focus:outline-none bg-white text-left cursor-pointer"
                  >
                    <option value="medicine">💊 Medicina / Remedio</option>
                    <option value="activity">👟 Ejercicio / Paseo / Caminar</option>
                    <option value="appointment">🩺 Cita médica o Familiar</option>
                    <option value="general">📋 Tarea General o Alimentación</option>
                  </select>
                </div>

                {/* 4. Notas adicionales opcionales */}
                <div className="space-y-2">
                  <label htmlFor="alarm-notes-input" className="text-lg font-extrabold text-blue-700 block">
                    Instrucciones adicionales (opcional):
                  </label>
                  <input 
                    type="text"
                    id="alarm-notes-input"
                    value={newReminderNotes}
                    onChange={(e) => setNewReminderNotes(e.target.value)}
                    placeholder="Ej. '1 tableta con leche' o 'abrigarse'"
                    className="w-full h-14 border-3 border-slate-300 rounded-xl text-lg font-bold text-slate-800 px-4 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {/* Event Actions */}
                <div className="flex items-center gap-3 pt-3">
                  <button 
                    type="button"
                    onClick={() => {
                      setShowAddReminderModal(false);
                      playSynthesizedSound('beep');
                    }}
                    className="flex-1 h-14 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-lg rounded-xl border border-slate-300 transition-all cursor-pointer"
                  >
                    Cerrar
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 h-14 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-lg rounded-xl transition-all cursor-pointer shadow-md"
                  >
                    Guardar Alarma
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ============================================================================
          NAVEGACIÓN DE PESTAÑAS INFERIOR (Oversized, h-32 tactile, grid-cols-5, shadow-lg)
          ============================================================================ */}
      <nav className="fixed bottom-0 left-0 w-full z-40 bg-white border-t-4 border-slate-200 h-28 flex items-center justify-around px-2 pb-safe shadow-[0_-10px_25px_-5px_rgba(0,0,0,0.1)]">
        
        {/* INICIO */}
        <button 
          onClick={() => {
            setActiveTab('dashboard');
            playSynthesizedSound('beep');
          }}
          className={`flex flex-col items-center justify-center h-20 w-22 hover:bg-slate-50 transition-all rounded-3xl cursor-pointer select-none active:scale-90 touch-manipulation ${
            activeTab === 'dashboard' 
              ? 'bg-blue-50 text-blue-800 border-2 border-blue-500' 
              : 'text-slate-500'
          }`}
          id="nav-dashboard"
          aria-label="Pestaña de Inicio"
        >
          <Activity className="w-8 h-8 stroke-[3px]" />
          <span className="text-md font-black mt-1">Inicio</span>
        </button>

        {/* ALARMAS (Salud) */}
        <button 
          onClick={() => {
            setActiveTab('reminders');
            playSynthesizedSound('beep');
          }}
          className={`flex flex-col items-center justify-center h-20 w-22 hover:bg-slate-50 transition-all rounded-3xl cursor-pointer select-none active:scale-90 touch-manipulation ${
            activeTab === 'reminders' 
              ? 'bg-blue-50 text-blue-800 border-2 border-blue-500' 
              : 'text-slate-500'
          }`}
          id="nav-reminders"
          aria-label="Pestaña de Alarmas"
        >
          <Clock className="w-8 h-8 stroke-[3px]" />
          <span className="text-md font-black mt-1">Alarmas</span>
        </button>

        {/* S.O.S (Red emergency alert trigger) */}
        <button 
          onClick={() => {
            setActiveTab('sos');
            playSynthesizedSound('beep');
          }}
          className={`relative flex flex-col items-center justify-center h-20 w-22 hover:bg-slate-50 transition-all rounded-3xl cursor-pointer select-none active:scale-90 touch-manipulation ${
            activeTab === 'sos' 
              ? 'bg-red-600 text-white border-2 border-slate-900 shadow-md' 
              : 'border border-red-200 bg-red-50/50 text-red-600'
          }`}
          id="nav-sos"
          aria-label="Pestaña de Emergencia SOS"
        >
          <span className="absolute -top-1 w-3.5 h-3.5 bg-red-600 rounded-full animate-ping"></span>
          <Phone className="w-8 h-8 stroke-[3px]" />
          <span className={`text-md font-black mt-1 ${activeTab === 'sos' ? 'text-white' : 'text-red-700'}`}>
            S.O.S.
          </span>
        </button>

        {/* ASISTENTE */}
        <button 
          onClick={() => {
            setActiveTab('assistant');
            playSynthesizedSound('beep');
          }}
          className={`flex flex-col items-center justify-center h-20 w-22 hover:bg-slate-50 transition-all rounded-3xl cursor-pointer select-none active:scale-90 touch-manipulation ${
            activeTab === 'assistant' 
              ? 'bg-blue-50 text-blue-800 border-2 border-blue-500' 
              : 'text-slate-500'
          }`}
          id="nav-assistant"
          aria-label="Pestaña de Asistente"
        >
          <MessageSquare className="w-8 h-8 stroke-[3px]" />
          <span className="text-md font-black mt-1">Asistente</span>
        </button>

        {/* SETTINGS / PERFIL */}
        <button 
          onClick={() => {
            setActiveTab('profile');
            playSynthesizedSound('beep');
          }}
          className={`flex flex-col items-center justify-center h-20 w-22 hover:bg-slate-50 transition-all rounded-3xl cursor-pointer select-none active:scale-90 touch-manipulation ${
            activeTab === 'profile' 
              ? 'bg-blue-50 text-blue-800 border-2 border-blue-500' 
              : 'text-slate-500'
          }`}
          id="nav-profile"
          aria-label="Pestaña Perfil"
        >
          <Settings className="w-8 h-8 stroke-[2.5px]" />
          <span className="text-md font-black mt-1">Ajustes</span>
        </button>

      </nav>
    </div>
  );
}
