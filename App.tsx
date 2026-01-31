
import React, { useState, useEffect, useCallback } from 'react';
import { SafetyLevel, EmergencyContact, UserLocation, SafetyAssessment, SafetyContext, UserSettings, SafetyStatus } from './types';
import { performSafetyAssessment } from './services/safety-ai';
import { audioEngine } from './services/audio-engine';
import GuardianLive from './components/GuardianLive';
import ContactsManager from './components/ContactsManager';
import SettingsManager from './components/SettingsManager';
import RiskDashboard from './components/RiskDashboard';
import SafetyTools from './components/SafetyTools';
import { Shield, Settings as SettingsIcon, Phone, Bell, Zap, MapPin, Navigation, AlertCircle, Users, Mic } from 'lucide-react';

const App: React.FC = () => {
  const [assessment, setAssessment] = useState<SafetyAssessment>({
    level: SafetyLevel.LEVEL_1_SAFE,
    reasoning: "Awaiting journey start...",
    advice: "Stay aware of your surroundings."
  });
  const [isJourneyActive, setIsJourneyActive] = useState(false);
  const [isGuardianActive, setIsGuardianActive] = useState(false);
  const [isContactsOpen, setIsContactsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [battery, setBattery] = useState<number | null>(null);
  const [logs, setLogs] = useState<SafetyAssessment[]>([]);
  const [showAlert, setShowAlert] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  // User Settings State
  const [settings, setSettings] = useState<UserSettings>({
    uneasyDuration: 30,
    emergencySound: 'siren',
    autoEscalate: true,
    hapticFeedback: true,
    emergencyMessage: "I'm feeling unsafe and have activated my SafetyBuddy. Please check my live location."
  });

  // Trusted Contacts State
  const [contacts, setContacts] = useState<EmergencyContact[]>([
    { id: '1', name: 'Mom', phone: '+1-555-0123', relation: 'Family' },
    { id: '2', name: 'Campus Security', phone: '+1-555-9999', relation: 'Authority' }
  ]);

  // Sync Geolocation
  useEffect(() => {
    if ('geolocation' in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        (err) => console.error(err),
        { enableHighAccuracy: true }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, []);

  // Sync Battery
  useEffect(() => {
    // @ts-ignore
    if (navigator.getBattery) {
      // @ts-ignore
      navigator.getBattery().then((bat: any) => {
        setBattery(Math.round(bat.level * 100));
        bat.addEventListener('levelchange', () => setBattery(Math.round(bat.level * 100)));
      });
    }
  }, []);

  // Periodic AI Safety Check
  useEffect(() => {
    let interval: number;
    if (isJourneyActive) {
      const runCheck = async () => {
        const context: SafetyContext = {
          time: new Date().toLocaleTimeString(),
          location: location,
          activity: isGuardianActive ? "Active conversation with AI Guardian" : "Walking solo on campus",
          batteryLevel: battery
        };
        const result = await performSafetyAssessment(context);
        
        // Prevent AI from downgrading danger unless manually cleared if SOS was triggered
        if (assessment.level === SafetyLevel.LEVEL_3_DANGER && result.level !== SafetyLevel.LEVEL_3_DANGER) {
           // Hold danger status
        } else {
          setAssessment(result);
        }
        
        setLogs(prev => [result, ...prev].slice(0, 10));
        
        if (result.level === SafetyLevel.LEVEL_3_DANGER) {
          triggerSOS();
        }
      };
      
      runCheck();
      interval = window.setInterval(runCheck, 30000); // Check every 30s
    }
    return () => {
      clearInterval(interval);
      setCountdown(null);
    };
  }, [isJourneyActive, location, battery, assessment.level, isGuardianActive]);

  // Escalation Timer Logic
  useEffect(() => {
    let timer: number;
    if (assessment.level === SafetyLevel.LEVEL_2_UNEASY && settings.autoEscalate && isJourneyActive) {
      setCountdown(settings.uneasyDuration);
      timer = window.setInterval(() => {
        setCountdown(prev => {
          if (prev !== null && prev <= 1) {
            triggerSOS();
            clearInterval(timer);
            return null;
          }
          return prev !== null ? prev - 1 : null;
        });
      }, 1000);
    } else {
      setCountdown(null);
    }
    return () => clearInterval(timer);
  }, [assessment.level, settings.autoEscalate, settings.uneasyDuration, isJourneyActive]);

  const triggerSOS = useCallback(() => {
    setAssessment(prev => ({ 
      ...prev, 
      level: SafetyLevel.LEVEL_3_DANGER, 
      reasoning: "SOS Activated: Emergency contacts notified.", 
      advice: "Move to a safe location immediately." 
    }));
    setShowAlert(true);
    
    // Play Emergency Sound
    if (settings.emergencySound !== 'none') {
      audioEngine.play(settings.emergencySound, 5); // Play for 5s
    }
    
    // Trigger Haptics
    if (settings.hapticFeedback && 'vibrate' in navigator) {
      navigator.vibrate([500, 200, 500, 200, 500]);
    }
    
    setTimeout(() => setShowAlert(false), 8000);
  }, [settings.emergencySound, settings.hapticFeedback]);

  const toggleJourney = () => {
    setIsJourneyActive(!isJourneyActive);
    if (!isJourneyActive) {
      setAssessment({ 
        level: SafetyLevel.LEVEL_1_SAFE, 
        reasoning: "Scanning environment...", 
        advice: "Starting journey monitor." 
      });
    }
  };

  const mapLevelToStatus = (level: SafetyLevel): SafetyStatus => {
    switch (level) {
      case SafetyLevel.LEVEL_2_UNEASY: return SafetyStatus.CAUTION;
      case SafetyLevel.LEVEL_3_DANGER: return SafetyStatus.DANGER;
      default: return SafetyStatus.SAFE;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col max-w-md mx-auto relative overflow-hidden shadow-2xl border-x">
      {/* Alert Overlay */}
      {showAlert && (
        <div className="fixed top-4 left-4 right-4 z-[100] bg-red-600 text-white p-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-bounce">
          <AlertCircle size={32} />
          <div className="flex-1">
            <p className="font-bold uppercase text-sm">SOS Triggered</p>
            <p className="text-[10px] opacity-90">Message: "{settings.emergencyMessage}"</p>
            <p className="text-[10px] opacity-70 mt-1 uppercase font-bold tracking-tighter">Alerting via {settings.emergencySound} sound.</p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="p-4 flex items-center justify-between glass-morphism sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-full bg-slate-100 text-slate-800">
            <Shield size={20} />
          </div>
          <h1 className="font-bold text-slate-800 tracking-tight">SafetyBuddy AI</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className={`text-[10px] px-2 py-1 rounded-full font-bold transition-colors ${isJourneyActive ? 'bg-blue-100 text-blue-600 animate-pulse' : 'bg-slate-200 text-slate-600'}`}>
            {isJourneyActive ? 'MONITORING' : 'IDLE'}
          </div>
          <button 
            onClick={() => setIsSettingsOpen(true)}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <SettingsIcon size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 space-y-8 overflow-y-auto pb-32">
        <RiskDashboard 
          status={mapLevelToStatus(assessment.level)}
          location={location}
          battery={battery}
          countdown={countdown}
        />

        <div className="space-y-4">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Active Companion</h3>
          <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm overflow-hidden relative group">
             <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-3xl rounded-full -mr-16 -mt-16" />
             <div className="flex items-center gap-4 relative z-10">
                <div className={`p-4 rounded-2xl flex items-center justify-center transition-colors ${isGuardianActive ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'}`}>
                  <Mic size={24} className={isGuardianActive ? 'animate-pulse' : ''} />
                </div>
                <div className="flex-1">
                   <h4 className="font-bold text-slate-800 text-sm">Voice AI Guardian</h4>
                   <p className="text-[10px] text-slate-500">Real-time safety conversation</p>
                </div>
                <button 
                   onClick={() => setIsGuardianActive(!isGuardianActive)}
                   className={`px-4 py-2 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all transform active:scale-95 shadow-sm ${
                     isGuardianActive ? 'bg-slate-800 text-white' : 'bg-blue-600 text-white'
                   }`}
                >
                  {isGuardianActive ? 'STOP' : 'START'}
                </button>
             </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Guardian Insight</h3>
            <span className="text-[10px] text-blue-500 font-bold flex items-center gap-1 animate-pulse">
              <Zap size={10} /> LIVE ANALYSIS
            </span>
          </div>
          <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm space-y-3">
             <p className="text-slate-700 text-sm leading-relaxed font-medium">"{assessment.reasoning}"</p>
             <div className="pt-3 border-t border-slate-50 flex items-start gap-3">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl"><Navigation size={16} /></div>
                <div>
                   <p className="text-[10px] font-bold text-slate-400 uppercase">Advice</p>
                   <p className="text-xs text-slate-600 font-semibold">{assessment.advice}</p>
                </div>
             </div>
          </div>
        </div>

        <SafetyTools 
          onSOS={triggerSOS}
          onFakeCall={() => alert("Simulating Incoming Call...")}
        />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Trusted Circle</h3>
            <button onClick={() => setIsContactsOpen(true)} className="text-blue-600 text-[10px] font-bold uppercase hover:underline">Manage</button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {contacts.map(contact => (
              <div key={contact.id} className="flex-shrink-0 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center gap-1 min-w-[70px]">
                <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-500 font-bold text-xs">{contact.name[0]}</div>
                <span className="text-[9px] font-bold text-slate-800 truncate w-full text-center">{contact.name}</span>
              </div>
            ))}
            <button onClick={() => setIsContactsOpen(true)} className="flex-shrink-0 w-14 h-14 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center text-slate-400"><Users size={16} /></button>
          </div>
        </div>

        <div className="pt-4 pb-8">
          <button 
            onClick={toggleJourney}
            className={`w-full py-5 rounded-[2.5rem] font-black text-lg transition-all transform active:scale-95 flex items-center justify-center gap-3 shadow-xl ${
              isJourneyActive ? 'bg-slate-800 text-white' : 'bg-blue-600 text-white'
            }`}
          >
            {isJourneyActive ? 'STOP MONITORING' : 'START JOURNEY'}
          </button>
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto h-20 bg-white/90 backdrop-blur-md border-t flex items-center justify-around px-8 z-40">
        <button className="text-blue-600 flex flex-col items-center gap-1">
          <MapPin size={22} /><span className="text-[10px] font-bold uppercase">Home</span>
        </button>
        <button onClick={() => setIsContactsOpen(true)} className="text-slate-300 flex flex-col items-center gap-1">
          <Users size={22} /><span className="text-[10px] font-bold uppercase">Circle</span>
        </button>
        <button onClick={() => setIsSettingsOpen(true)} className="text-slate-300 flex flex-col items-center gap-1">
          <SettingsIcon size={22} /><span className="text-[10px] font-bold uppercase">Settings</span>
        </button>
      </nav>

      {isGuardianActive && (
        <GuardianLive 
          onClose={() => setIsGuardianActive(false)} 
          location={location} 
          safetyLevel={assessment.level}
        />
      )}
      {isContactsOpen && <ContactsManager contacts={contacts} onUpdate={setContacts} onClose={() => setIsContactsOpen(false)} />}
      {isSettingsOpen && <SettingsManager settings={settings} onUpdate={setSettings} onClose={() => setIsSettingsOpen(false)} />}
    </div>
  );
};

export default App;
