
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { generateTKAQuestions } from './services/geminiService';
import { Question, TopicSelection, User, UserResult } from './types';
import { QuestionCard } from './components/QuestionCard';
import { 
  PieChart, Pie, Cell, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend
} from 'recharts';

const NUMERASI_TOPICS = [
  "Bilangan & Operasi", "Aljabar Dasar", "Geometri Bangun Datar", "Geometri Bangun Ruang", "Pengukuran & Satuan", "Data & Statistik", "KPK & FPB", "Pecahan & Desimal", "Perbandingan & Skala"
];

const LITERASI_TOPICS = [
  "Teks Fiksi (Sastra)", "Teks Informasi (Faktual)", "Ide Pokok & Pendukung", "Simpulan & Interpretasi", "Ejaan & Tata Bahasa", "Kosakata & Sinonim", "Puisi & Majas", "Struktur Kalimat"
];

const STAGE_CONFIG = {
  training: { label: 'Fase Persiapan', duration: 10 * 60, color: 'from-sky-500 to-blue-600' },
  working: { label: 'Fase Pengerjaan', duration: 75 * 60, color: 'from-blue-700 to-indigo-900' },
  review: { label: 'Fase Review', duration: 5 * 60, color: 'from-cyan-600 to-blue-700' }
};

const Logo3D = ({ size = "normal" }: { size?: "small" | "normal" | "large" }) => {
  const dimensions = size === "small" ? "w-12 h-12" : size === "large" ? "w-32 h-32" : "w-20 h-20";
  const fontSize = size === "small" ? "text-2xl" : size === "large" ? "text-6xl" : "text-4xl";
  const rounding = size === "small" ? "rounded-xl" : "rounded-[2.5rem]";
  
  return (
    <div className={`${dimensions} logo-container group cursor-default relative z-10`}>
      <div className={`absolute inset-0 bg-blue-600 ${rounding} transform rotate-6 scale-95 group-hover:rotate-12 group-hover:scale-100 transition-all duration-500 shadow-2xl shadow-blue-500/30 opacity-40`}></div>
      <div className={`logo-3d-element absolute inset-0 bg-gradient-to-br from-blue-400 via-blue-600 to-blue-900 ${rounding} flex items-center justify-center text-white font-black shadow-[0_20px_40px_-10px_rgba(0,0,0,0.5)] border-2 border-white/20 backdrop-blur-md`}>
        <span className={`${fontSize} tracking-tighter logo-glow select-none`}>E</span>
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent opacity-50"></div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authView, setAuthView] = useState<'login' | 'register' | 'forgotPassword'>('login');
  const [authForm, setAuthForm] = useState({ username: '', phone: '', password: '' });
  const [resetStatus, setResetStatus] = useState<{ success: boolean; msg: string } | null>(null);
  
  const [view, setView] = useState<'config' | 'exam' | 'result' | 'history'>('config');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, any>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultsHistory, setResultsHistory] = useState<UserResult[]>([]);
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  
  const [examStage, setExamStage] = useState<'training' | 'working' | 'review' | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [selectedTopics, setSelectedTopics] = useState<TopicSelection>({
    math: ["Bilangan & Operasi", "Geometri Bangun Datar"],
    indonesian: ["Teks Fiksi (Sastra)", "Teks Informasi (Faktual)"]
  });

  useEffect(() => {
    const savedUser = localStorage.getItem('edugen_user');
    if (savedUser) setCurrentUser(JSON.parse(savedUser));
    const savedHistory = localStorage.getItem('edugen_history');
    if (savedHistory) setResultsHistory(JSON.parse(savedHistory));
  }, []);

  useEffect(() => {
    localStorage.setItem('edugen_history', JSON.stringify(resultsHistory));
  }, [resultsHistory]);

  useEffect(() => {
    if (view === 'exam' && timeLeft > 0) {
      timerRef.current = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0 && view === 'exam') {
      handleStageTransition();
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [view, timeLeft, examStage]);

  const handleStageTransition = () => {
    if (examStage === 'training') {
      setExamStage('working');
      setTimeLeft(STAGE_CONFIG.working.duration);
    } else if (examStage === 'working') {
      setExamStage('review');
      setTimeLeft(STAGE_CONFIG.review.duration);
    } else if (examStage === 'review') {
      calculateScore();
    }
  };

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetStatus(null);
    
    const users = JSON.parse(localStorage.getItem('edugen_users') || '[]');

    if (authView === 'register') {
      if (!authForm.username || !authForm.password || !authForm.phone) {
        setError("Lengkapi semua field."); return;
      }
      if (users.find((u: User) => u.username === authForm.username)) {
        setError("Username sudah digunakan."); return;
      }
      if (users.find((u: User) => u.phone === authForm.phone)) {
        setError("Nomor WA sudah terdaftar."); return;
      }
      users.push(authForm);
      localStorage.setItem('edugen_users', JSON.stringify(users));
      setAuthView('login'); alert("Registrasi Berhasil! Silakan Login.");
    } else if (authView === 'login') {
      if (!authForm.username || !authForm.password) {
        setError("Lengkapi username dan password."); return;
      }
      const user = users.find((u: User) => u.username === authForm.username && u.password === authForm.password);
      if (user) {
        setCurrentUser(user);
        localStorage.setItem('edugen_user', JSON.stringify(user));
      } else setError("Username atau password salah.");
    } else if (authView === 'forgotPassword') {
      if (!authForm.phone) {
        setError("Masukkan nomor WA terdaftar."); return;
      }
      const user = users.find((u: User) => u.phone === authForm.phone);
      if (user) {
        setResetStatus({ 
          success: true, 
          msg: `User ditemukan: ${user.username}. Password Anda: ${user.password}` 
        });
      } else {
        setError("Nomor WA tidak ditemukan dalam database.");
      }
    }
  };

  const toggleTopic = (subject: 'math' | 'indonesian', topic: string) => {
    setSelectedTopics(prev => {
      const current = prev[subject];
      return current.includes(topic) 
        ? (current.length <= 1 ? prev : { ...prev, [subject]: current.filter(t => t !== topic) })
        : { ...prev, [subject]: [...current, topic] };
    });
  };

  const handleGenerate = async () => {
    setLoading(true); setError(null); setUserAnswers({});
    try {
      const result = await generateTKAQuestions(selectedTopics);
      setQuestions(result); setExamStage('training');
      setTimeLeft(STAGE_CONFIG.training.duration); setView('exam');
    } catch (err) { setError("Gagal membuat soal standar TKA. Pastikan API Key valid dan coba lagi."); }
    finally { setLoading(false); }
  };

  const calculateScore = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    let correct = 0;
    questions.forEach((q, idx) => {
      if (JSON.stringify(userAnswers[idx]) === JSON.stringify(q.correctAnswer)) correct++;
    });
    const finalScore = Math.round((correct / questions.length) * 100);
    const newResult = {
      username: currentUser?.username || 'Guest',
      score: finalScore,
      totalQuestions: questions.length,
      correctCount: correct,
      date: new Date().toLocaleString('id-ID'),
      topics: [...selectedTopics.math, ...selectedTopics.indonesian]
    };
    setResultsHistory([newResult, ...resultsHistory]);
    setView('result'); setExamStage(null);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const stats = useMemo(() => {
    if (questions.length === 0) return null;
    const subjectCounts: Record<string, number> = {};
    const topicCounts: Record<string, number> = {};
    const cogCounts: Record<string, number> = {
      'L1 (Pemahaman)': 0,
      'L2 (Penerapan)': 0,
      'L3 (Penalaran)': 0
    };
    
    questions.forEach(q => {
      subjectCounts[q.subject] = (subjectCounts[q.subject] || 0) + 1;
      topicCounts[q.topic] = (topicCounts[q.topic] || 0) + 1;
      if (q.cognitiveLevel) cogCounts[q.cognitiveLevel]++;
    });
    
    return { 
      total: questions.length,
      pieData: Object.entries(subjectCounts).map(([name, value]) => ({ name, value })),
      barData: Object.entries(topicCounts).map(([name, count]) => ({ name, count })),
      cogData: Object.entries(cogCounts).map(([name, value]) => ({ name, value }))
    };
  }, [questions]);

  const COLORS = ['#3b82f6', '#0ea5e9', '#60a5fa', '#1d4ed8', '#0284c7'];
  const COG_COLORS = ['#60a5fa', '#3b82f6', '#1d4ed8'];
  const answeredCount = Object.keys(userAnswers).length;

  if (!currentUser) return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full glass-card-3d rounded-[4rem] p-12 text-center border-white/10">
        <div className="mb-12 flex flex-col items-center">
          <Logo3D size="large" />
          <h1 className="mt-8 text-4xl font-black text-white tracking-tighter">EduGen TKA</h1>
          <p className="text-blue-400 font-black text-sm uppercase tracking-[0.4em] mt-2 opacity-80">
            {authView === 'forgotPassword' ? 'Password Recovery' : 'Smart Academic AI'}
          </p>
        </div>
        
        <form onSubmit={handleAuth} className="space-y-6">
          {authView !== 'forgotPassword' && (
            <input 
              type="text" 
              placeholder="Username" 
              className="w-full px-8 py-5 rounded-2xl border-2 border-slate-800 bg-slate-900/50 text-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 outline-none transition-all font-black text-lg placeholder-slate-600" 
              value={authForm.username} 
              onChange={e => setAuthForm({...authForm, username: e.target.value})} 
            />
          )}
          
          {(authView === 'register' || authView === 'forgotPassword') && (
            <input 
              type="tel" 
              placeholder="Nomor WA Aktif" 
              className="w-full px-8 py-5 rounded-2xl border-2 border-slate-800 bg-slate-900/50 text-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 outline-none transition-all font-black text-lg placeholder-slate-600" 
              value={authForm.phone} 
              onChange={e => setAuthForm({...authForm, phone: e.target.value})} 
            />
          )}

          {authView !== 'forgotPassword' && (
            <input 
              type="password" 
              placeholder="Password" 
              className="w-full px-8 py-5 rounded-2xl border-2 border-slate-800 bg-slate-900/50 text-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 outline-none transition-all font-black text-lg placeholder-slate-600" 
              value={authForm.password} 
              onChange={e => setAuthForm({...authForm, password: e.target.value})} 
            />
          )}

          {error && <p className="text-rose-400 text-sm font-black italic">{error}</p>}
          {resetStatus && (
            <div className={`p-4 rounded-xl text-sm font-black italic ${resetStatus.success ? 'bg-emerald-900/40 text-emerald-400' : 'bg-rose-900/40 text-rose-400'}`}>
              {resetStatus.msg}
            </div>
          )}

          <button type="submit" className="w-full btn-3d-blue text-white py-5 rounded-2xl font-black text-xl tracking-wide uppercase">
            {authView === 'login' ? 'MULAI BELAJAR' : authView === 'register' ? 'DAFTAR AKUN' : 'PULIHKAN AKSES'}
          </button>
        </form>

        <div className="mt-10 space-y-4">
          <div className="flex justify-between gap-4">
            <button 
              onClick={() => { setAuthView(authView === 'login' ? 'register' : 'login'); setError(null); setResetStatus(null); }} 
              className="text-xs font-black text-blue-400 hover:text-blue-300 transition-colors uppercase tracking-[0.15em] opacity-80"
            >
              {authView === 'login' ? 'Buat Akun' : 'Ke Halaman Login'}
            </button>
            {authView === 'login' && (
              <button 
                onClick={() => { setAuthView('forgotPassword'); setError(null); setResetStatus(null); }} 
                className="text-xs font-black text-slate-500 hover:text-blue-400 transition-colors uppercase tracking-[0.15em] italic"
              >
                Lupa Password?
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col pb-16">
      {/* Header Premium Blue */}
      <header className="bg-slate-900/60 backdrop-blur-2xl border-b-2 border-white/5 sticky top-0 z-50 no-print">
        <div className="max-w-7xl mx-auto px-8 h-24 flex items-center justify-between">
          <div className="flex items-center gap-6 cursor-pointer group" onClick={() => setView('config')}>
            <Logo3D size="small" />
            <div className="hidden sm:block">
              <h1 className="text-2xl font-black text-white tracking-tighter leading-none group-hover:text-blue-400 transition-colors">EduGen TKA</h1>
              <div className="flex items-center gap-2 mt-2">
                 <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                 <p className="text-[10px] text-emerald-400 font-black uppercase tracking-[0.5em] opacity-80 italic">Verified ANBK Standards</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-8">
            <button onClick={() => setView('history')} className="text-slate-400 font-black text-[11px] uppercase tracking-[0.3em] hover:text-blue-400 transition-all border-b-2 border-transparent hover:border-blue-500 pb-1">Archive</button>
            <button onClick={() => { setCurrentUser(null); setView('config'); localStorage.removeItem('edugen_user'); }} className="bg-slate-800/80 text-blue-400 px-7 py-3 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] hover:bg-blue-600 hover:text-white transition-all shadow-lg border border-white/5 active:scale-95">Logout</button>
          </div>
        </div>
        {/* Progress Tracker 3D */}
        {view === 'exam' && (
          <div className="w-full h-1.5 bg-slate-950 relative overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-600 via-sky-400 to-blue-600 shadow-[0_0_20px_rgba(37,99,235,0.8)] transition-all duration-1000 ease-out animate-pulse" style={{ width: `${(answeredCount/questions.length)*100}%` }}></div>
          </div>
        )}
      </header>

      {/* Main Arena */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-8 pt-12">
        
        {/* VIEW: Configuration Arena */}
        {view === 'config' && !loading && (
          <div className="space-y-20 animate-in slide-in-from-bottom duration-1000 max-w-6xl mx-auto">
            <div className="text-center flex flex-col items-center">
              <div className="mb-8 flex items-center gap-3 bg-blue-900/30 px-6 py-2 rounded-full border border-blue-500/20">
                <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                <span className="text-[10px] font-black text-blue-300 uppercase tracking-[0.5em]">Kurikulum Merdeka & ANBK 2025</span>
              </div>
              <h2 className="text-7xl font-black text-white tracking-tighter mb-8 leading-none">Arsitek <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-sky-400 italic">Akademik.</span></h2>
              <p className="text-slate-400 font-black text-xl leading-relaxed opacity-80 uppercase tracking-widest max-w-4xl mx-auto">Sistem cerdas penghasil butir soal TKA SD berbasis Literasi & Numerasi tingkat tinggi.</p>
            </div>
            
            <div className="grid md:grid-cols-2 gap-12 lg:gap-16">
               <div className="glass-card-3d p-12 lg:p-14 rounded-[4.5rem] group border-white/5 relative overflow-hidden">
                  <div className="absolute -top-10 -right-10 w-40 h-40 bg-blue-600/10 blur-3xl rounded-full"></div>
                  <div className="flex items-center gap-8 mb-12 relative z-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-800 rounded-[2rem] flex items-center justify-center text-white shadow-2xl shadow-blue-500/30 transform group-hover:rotate-12 transition-all duration-500 border border-white/20">
                      <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                    </div>
                    <div>
                      <h3 className="text-4xl font-black text-white tracking-tight">NUMERASI</h3>
                      <p className="text-[11px] font-black text-blue-500 uppercase tracking-[0.5em] mt-2 opacity-80">Mathematical Intelligence</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 relative z-10">
                    {NUMERASI_TOPICS.map(t => (
                      <button key={t} onClick={() => toggleTopic('math', t)} className={`p-5 rounded-2xl text-[11px] font-black transition-all border-2 text-center uppercase tracking-widest ${selectedTopics.math.includes(t) ? 'bg-blue-600 text-white border-blue-400 shadow-[0_8px_20px_-5px_rgba(37,99,235,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] -translate-y-1' : 'bg-slate-800/40 text-slate-500 border-slate-700/50 hover:border-blue-800/50 hover:text-slate-300'}`}>{t}</button>
                    ))}
                  </div>
               </div>

               <div className="glass-card-3d p-12 lg:p-14 rounded-[4.5rem] group border-white/5 relative overflow-hidden">
                  <div className="absolute -top-10 -right-10 w-40 h-40 bg-sky-600/10 blur-3xl rounded-full"></div>
                  <div className="flex items-center gap-8 mb-12 relative z-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-sky-400 to-sky-700 rounded-[2rem] flex items-center justify-center text-white shadow-2xl shadow-sky-500/30 transform group-hover:-rotate-12 transition-all duration-500 border border-white/20">
                      <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                    </div>
                    <div>
                      <h3 className="text-4xl font-black text-white tracking-tight">LITERASI</h3>
                      <p className="text-[11px] font-black text-sky-400 uppercase tracking-[0.5em] mt-2 opacity-80">Verbal Intelligence</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 relative z-10">
                    {LITERASI_TOPICS.map(t => (
                      <button key={t} onClick={() => toggleTopic('indonesian', t)} className={`p-5 rounded-2xl text-[11px] font-black transition-all border-2 text-center uppercase tracking-widest ${selectedTopics.indonesian.includes(t) ? 'bg-sky-500 text-white border-sky-300 shadow-[0_8px_20px_-5px_rgba(14,165,233,0.4),inset_0_1px_1px_rgba(255,255,255,0.2)] -translate-y-1' : 'bg-slate-800/40 text-slate-500 border-slate-700/50 hover:border-sky-800/50 hover:text-slate-300'}`}>{t}</button>
                    ))}
                  </div>
               </div>
            </div>
            
            <div className="pt-10 flex flex-col items-center">
              <button onClick={handleGenerate} className="w-full lg:w-3/4 btn-3d-blue text-white py-10 rounded-[3.5rem] font-black text-4xl tracking-[0.2em] flex items-center justify-center gap-8 group shadow-blue-600/20 active:scale-95">
                GENERATE SOAL TKA
                <svg className="w-12 h-12 group-hover:translate-x-4 transition-all duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
              </button>
              <p className="mt-10 text-[10px] text-slate-500 font-black uppercase tracking-[0.5em]">AI-Generated Content Powered by Gemini 3 Pro • High Accountability</p>
            </div>
          </div>
        )}

        {/* LOADING EXPERIENCE */}
        {loading && (
          <div className="py-48 text-center flex flex-col items-center">
             <div className="relative w-56 h-56 mb-16">
                <div className="absolute inset-0 border-[16px] border-slate-800/50 rounded-[4rem]"></div>
                <div className="absolute inset-0 border-[16px] border-blue-500 border-t-transparent rounded-[4rem] animate-spin"></div>
                <div className="absolute inset-12 bg-gradient-to-br from-blue-600 to-indigo-900 rounded-[3rem] flex items-center justify-center text-white font-black text-4xl shadow-[inset_0_4px_8px_rgba(0,0,0,0.5)] border border-white/10">TKA</div>
             </div>
             <h3 className="text-6xl font-black text-white tracking-tighter mb-6 animate-pulse italic">Memvalidasi Standar Akademik...</h3>
             <p className="text-blue-500 font-black uppercase tracking-[0.7em] text-sm opacity-60">Penyusunan Berbasis Literasi & Numerasi</p>
          </div>
        )}

        {/* EXAM ARENA */}
        {view === 'exam' && questions.length > 0 && (
          <div className="space-y-16 animate-in fade-in duration-700 max-w-5xl mx-auto pb-40">
             <div className="glass-card-3d p-8 rounded-[3rem] sticky top-28 z-40 flex flex-col md:flex-row items-center justify-between gap-8 shadow-3xl border-white/10 ring-1 ring-white/10 backdrop-blur-3xl">
                <div className="flex items-center gap-8 w-full md:w-auto">
                   <div className="w-16 h-16 bg-blue-600 text-white rounded-[1.5rem] shadow-xl flex items-center justify-center border border-white/20">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A10.003 10.003 0 0012 3c1.708 0 3.31.425 4.714 1.178m2.196 3.223a10.014 10.014 0 010 11.198" /></svg>
                   </div>
                   <div className="flex-grow">
                      <h4 className="font-black text-white text-2xl leading-none tracking-tight mb-3 italic">TES KEMAMPUAN AKADEMIK (TKA)</h4>
                      <div className="flex items-center gap-4">
                        <div className="flex-grow h-2 bg-slate-800 rounded-full overflow-hidden max-w-[200px] border border-white/5">
                          <div className="h-full bg-gradient-to-r from-blue-600 to-sky-400" style={{ width: `${(answeredCount/questions.length)*100}%` }}></div>
                        </div>
                        <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{answeredCount}/{questions.length} Progres</p>
                      </div>
                   </div>
                </div>

                <div className="flex items-center gap-10 w-full md:w-auto justify-between md:justify-end">
                   <div className={`flex flex-col items-center px-10 py-3 rounded-[1.8rem] border-2 transition-all duration-300 ${timeLeft < 60 ? 'bg-rose-900/40 border-rose-500 shadow-lg shadow-rose-500/20 animate-pulse' : 'bg-slate-800/80 border-slate-700 shadow-xl border-white/5'}`}>
                      <span className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 mb-1">Fase Pengerjaan</span>
                      <span className={`text-3xl font-black font-mono tracking-tighter leading-none ${timeLeft < 60 ? 'text-rose-400' : 'text-blue-400'}`}>
                        {formatTime(timeLeft)}
                      </span>
                   </div>

                   <div className="flex gap-4">
                      <button onClick={calculateScore} className="btn-3d-blue text-white px-12 py-4 rounded-2xl text-[11px] font-black uppercase tracking-[0.2em] shadow-blue-500/30">Submit Final</button>
                   </div>
                </div>
             </div>
             
             <div className="space-y-12">
                {questions.map((q, i) => (
                  <QuestionCard key={i} index={i} question={q} showAnswers={false} interactive={true} currentAnswer={userAnswers[i]} onAnswerChange={(ans) => setUserAnswers({...userAnswers, [i]: ans})} />
                ))}
             </div>
          </div>
        )}

        {/* RESULT DASHBOARD */}
        {view === 'result' && questions.length > 0 && (
          <div className="space-y-24 animate-in zoom-in duration-700 pb-40">
             <div className="glass-card-3d p-20 rounded-[6rem] shadow-[0_60px_120px_-30px_rgba(0,0,0,0.8)] border-white/10 text-center relative overflow-hidden bg-gradient-to-br from-slate-900/80 to-slate-950/80">
                <div className="absolute -top-20 -right-20 p-20 opacity-10">
                   <Logo3D size="large" />
                </div>
                
                <div className="relative z-10 flex flex-col items-center">
                  <div className="w-56 h-56 rounded-[4.5rem] bg-gradient-to-br from-blue-500 via-blue-700 to-indigo-900 flex flex-col items-center justify-center text-white shadow-[0_30px_60px_-15px_rgba(0,0,0,0.6)] transform -rotate-3 border-[10px] border-slate-900 mb-14 relative group">
                    <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity rounded-[4.5rem]"></div>
                    <span className="text-xs font-black uppercase tracking-[0.4em] opacity-80 mb-2">SCORE</span>
                    <span className="text-8xl font-black tracking-tighter leading-none">{resultsHistory[0]?.score}</span>
                  </div>
                  <h2 className="text-7xl font-black text-white tracking-tighter mb-8 italic">Hasil Evaluasi Terverifikasi</h2>
                  <p className="text-slate-400 font-black text-2xl mb-16 max-w-3xl opacity-80 uppercase tracking-widest leading-relaxed">Analisis kompetensi akademik <span className="text-blue-400">{currentUser.username}</span> telah tervalidasi oleh sistem pakar.</p>
                  
                  <div className="flex flex-wrap gap-8 justify-center no-print">
                    <button onClick={() => setView('config')} className="btn-3d-blue text-white px-16 py-6 rounded-[3rem] font-black text-2xl tracking-[0.2em] shadow-blue-600/30">RE-EVALUASI</button>
                    <button onClick={() => window.print()} className="bg-slate-800/80 text-white px-16 py-6 rounded-[3rem] font-black text-2xl shadow-2xl hover:bg-black transition-all border border-white/10 tracking-widest">UNDUH LAPORAN</button>
                  </div>
                </div>
             </div>

             {/* Accountability Charts */}
             <div className="grid lg:grid-cols-3 gap-12 no-print">
                <div className="glass-card-3d p-12 rounded-[4.5rem] border-white/5 bg-slate-900/40">
                  <h3 className="text-[12px] font-black text-blue-400 uppercase tracking-[0.6em] mb-12 text-center italic">Literasi vs Numerasi</h3>
                  <div className="w-full h-80">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={stats?.pieData} innerRadius={80} outerRadius={110} paddingAngle={10} dataKey="value" stroke="none">
                          {stats?.pieData.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: '#020617', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '24px', color: '#fff' }} />
                        <Legend verticalAlign="bottom" height={40} iconType="circle" wrapperStyle={{ fontWeight: '900', textTransform: 'uppercase', fontSize: '10px', color: '#64748b' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                
                <div className="glass-card-3d p-12 rounded-[4.5rem] border-white/5 bg-slate-900/40">
                  <h3 className="text-[12px] font-black text-indigo-400 uppercase tracking-[0.6em] mb-12 text-center italic">Level Kognitif (L1/L2/L3)</h3>
                  <div className="w-full h-80">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={stats?.cogData} innerRadius={80} outerRadius={110} paddingAngle={10} dataKey="value" stroke="none">
                          {stats?.cogData.map((_, index) => <Cell key={index} fill={COG_COLORS[index % COG_COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: '#020617', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '24px', color: '#fff' }} />
                        <Legend verticalAlign="bottom" height={40} iconType="diamond" wrapperStyle={{ fontWeight: '900', textTransform: 'uppercase', fontSize: '10px', color: '#64748b' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="glass-card-3d p-12 rounded-[4.5rem] border-white/5 bg-slate-900/40">
                  <h3 className="text-[12px] font-black text-sky-400 uppercase tracking-[0.6em] mb-12 text-center italic">Penyebaran Topik</h3>
                  <div className="w-full h-80">
                    <ResponsiveContainer>
                      <BarChart data={stats?.barData} layout="vertical">
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={100} fontSize={9} fontWeight="900" tick={{fill: '#38bdf8'}} stroke="none" />
                        <Tooltip cursor={{fill: 'rgba(255,255,255,0.03)', radius: 15}} contentStyle={{ backgroundColor: '#020617', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '24px', color: '#fff' }} />
                        <Bar dataKey="count" fill="#3b82f6" radius={[0, 15, 15, 0]} barSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
             </div>

             <div className="space-y-16 mt-32">
                <div className="flex items-center gap-10 mb-20 opacity-60">
                   <div className="h-1 flex-grow bg-gradient-to-r from-transparent via-blue-500/30 to-blue-500/50 rounded-full"></div>
                   <h3 className="text-5xl font-black text-white italic tracking-tighter uppercase whitespace-nowrap">Analisis Butir Soal & Kognitif</h3>
                   <div className="h-1 flex-grow bg-gradient-to-l from-transparent via-blue-500/30 to-blue-500/50 rounded-full"></div>
                </div>
                <div className="grid grid-cols-1 gap-12">
                  {questions.map((q, i) => (
                    <QuestionCard key={i} index={i} question={q} showAnswers={true} interactive={false} currentAnswer={userAnswers[i]} />
                  ))}
                </div>
             </div>
          </div>
        )}

        {/* HISTORY ROOM */}
        {view === 'history' && (
          <div className="glass-card-3d rounded-[5rem] p-20 border-white/10 shadow-[0_60px_100px_rgba(0,0,0,0.6)] animate-in slide-in-from-bottom duration-1000 max-w-6xl mx-auto mb-32">
            <div className="flex flex-col md:flex-row justify-between items-center gap-10 mb-24">
               <div className="flex items-center gap-10">
                 <Logo3D size="normal" />
                 <h2 className="text-6xl font-black text-white tracking-tighter italic">Arsip Prestasi</h2>
               </div>
               <button onClick={() => setView('config')} className="btn-3d-blue text-white px-12 py-4 rounded-[2rem] font-black text-xs uppercase tracking-[0.4em] shadow-xl shadow-blue-600/20 active:scale-95">Kembali</button>
            </div>
            {resultsHistory.length === 0 ? (
              <div className="py-40 text-center opacity-30 flex flex-col items-center">
                <div className="w-32 h-32 border-[12px] border-dashed border-slate-700 rounded-full mb-10 animate-pulse"></div>
                <p className="text-3xl font-black uppercase tracking-[0.4em] text-slate-500 italic">Arsip Kosong</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-8">
                {resultsHistory.map((res, i) => (
                  <div key={i} className="flex flex-col md:flex-row items-center justify-between p-10 bg-slate-900/60 rounded-[3.5rem] border-2 border-white/5 shadow-2xl hover:shadow-blue-500/10 hover:border-blue-500/30 transition-all duration-500 group relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="flex items-center gap-12 relative z-10">
                       <div className={`w-28 h-28 rounded-[2rem] flex flex-col items-center justify-center text-white font-black shadow-[0_15px_30px_rgba(0,0,0,0.4)] transform group-hover:rotate-6 group-hover:scale-110 transition-all duration-500 border border-white/10 ${res.score >= 75 ? 'bg-gradient-to-br from-blue-500 to-blue-700' : 'bg-gradient-to-br from-blue-800 to-slate-900'}`}>
                          <span className="text-[10px] opacity-70 leading-none mb-2 tracking-[0.2em]">SCORE</span>
                          <span className="text-5xl leading-none">{res.score}</span>
                       </div>
                       <div>
                          <p className="font-black text-3xl text-white tracking-tight group-hover:text-blue-400 transition-colors">{res.date}</p>
                          <p className="text-[12px] font-black text-blue-500 uppercase tracking-[0.5em] mt-3 opacity-80">{res.correctCount} / {res.totalQuestions} Butir Tervalidasi</p>
                       </div>
                    </div>
                    <div className="hidden lg:flex gap-4 relative z-10">
                       {res.topics.slice(0, 3).map(t => <span key={t} className="bg-slate-950 px-6 py-3 rounded-2xl text-[10px] font-black border border-white/5 uppercase tracking-[0.2em] text-blue-400 shadow-inner">{t}</span>)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
      
      <footer className="mt-auto py-24 text-center no-print relative">
        <div className="max-w-2xl mx-auto h-[2px] bg-gradient-to-r from-transparent via-blue-500/20 to-transparent mb-16 rounded-full"></div>
        <div className="flex flex-col items-center gap-6 opacity-60 hover:opacity-100 transition-opacity">
          <Logo3D size="small" />
          <p className="font-black text-blue-500 text-[11px] uppercase tracking-[0.8em] italic">AI Exam Architect • Kemendikdasmen RI Standards Compliance</p>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-2">&copy; 2025 EduGen Systems Laboratory</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
