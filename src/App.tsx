import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Plus,
  FolderOpen,
  Trash2,
  Calendar,
  Users,
  CheckSquare,
  Sparkles,
  HelpCircle,
  FileText,
} from "lucide-react";
import { ExamSession, StudentGrade } from "./types";
import CreateSessionModal from "./components/CreateSessionModal";
import SessionDetail from "./components/SessionDetail";
import LJKTemplateGenerator from "./components/LJKTemplateGenerator";

// Initial seed data to give teachers an instant working demo
const SEED_SESSIONS: ExamSession[] = [
  {
    id: "session-demo-math",
    title: "Penilaian Harian 1: Aljabar",
    subject: "Matematika",
    classGroup: "Kelas IX-A",
    date: "15 Juni 2026",
    questionCount: 20,
    maxOptions: "5",
    kkm: 75,
    answerKey: [
      "A", "B", "C", "D", "E",
      "A", "B", "C", "D", "E",
      "A", "B", "C", "D", "E",
      "A", "B", "C", "D", "E"
    ],
    grades: [
      {
        id: "stud-1",
        name: "Ahmad Subarjo",
        studentId: "20260901",
        answers: Array.from({ length: 20 }).map((_, idx) => ({
          number: idx + 1,
          answer: idx === 18 ? "C" : ["A", "B", "C", "D", "E"][idx % 5], // 1 wrong
          isCorrect: idx === 18 ? false : ["A", "B", "C", "D", "E"][idx % 5] === ["A", "B", "C", "D", "E"][idx % 5],
        })),
        score: 95,
        correctCount: 19,
        wrongCount: 1,
        emptyCount: 0,
        gradedAt: new Date().toISOString(),
        status: "Lulus",
      },
      {
        id: "stud-2",
        name: "Siti Nurhaliza",
        studentId: "20260902",
        answers: Array.from({ length: 20 }).map((_, idx) => ({
          number: idx + 1,
          answer: idx % 2 === 0 ? ["A", "B", "C", "D", "E"][idx % 5] : "B", // few wrong
          isCorrect: idx % 2 === 0 ? ["A", "B", "C", "D", "E"][idx % 5] === ["A", "B", "C", "D", "E"][idx % 5] : "B" === ["A", "B", "C", "D", "E"][idx % 5],
        })),
        score: 70,
        correctCount: 14,
        wrongCount: 6,
        emptyCount: 0,
        gradedAt: new Date().toISOString(),
        status: "Remedial",
      },
    ],
  },
];

export default function App() {
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isLJKTemplateOpen, setIsLJKTemplateOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Load sessions from LocalStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("ljk_koreksi_sessions");
    if (stored) {
      try {
        setSessions(JSON.parse(stored));
      } catch (err) {
        console.error("Gagal memuat sesi dari LocalStorage:", err);
        setSessions(SEED_SESSIONS);
      }
    } else {
      setSessions(SEED_SESSIONS);
      localStorage.setItem("ljk_koreksi_sessions", JSON.stringify(SEED_SESSIONS));
    }
  }, []);

  // Save sessions to LocalStorage whenever updated
  const saveSessions = (updated: ExamSession[]) => {
    setSessions(updated);
    localStorage.setItem("ljk_koreksi_sessions", JSON.stringify(updated));
  };

  const handleCreateSession = (newSession: ExamSession) => {
    const updated = [newSession, ...sessions];
    saveSessions(updated);
    setActiveSessionId(newSession.id); // Go directly to the new session detail
  };

  const handleUpdateSession = (updatedSession: ExamSession) => {
    const updated = sessions.map((s) => (s.id === updatedSession.id ? updatedSession : s));
    saveSessions(updated);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid opening the session
    if (confirm("Apakah Anda yakin ingin menghapus sesi ujian ini beserta seluruh daftar nilai di dalamnya?")) {
      const updated = sessions.filter((s) => s.id !== id);
      saveSessions(updated);
      if (activeSessionId === id) {
        setActiveSessionId(null);
      }
    }
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  // If viewing an LJK Template
  if (activeSession && isLJKTemplateOpen) {
    return (
      <LJKTemplateGenerator
        title={activeSession.title}
        subject={activeSession.subject}
        classGroup={activeSession.classGroup}
        questionCount={activeSession.questionCount}
        maxOptions={activeSession.maxOptions}
        onClose={() => setIsLJKTemplateOpen(false)}
      />
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col font-sans text-slate-900 print:bg-white selection:bg-indigo-100 selection:text-indigo-900">
      
      {/* Top Main Navigation Header - Hidden on browser prints */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-100/80 px-4 md:px-8 py-4 flex items-center justify-between print:hidden backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-200">
            <CheckSquare className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="font-black text-slate-950 text-sm md:text-base tracking-tight flex items-center gap-1.5 uppercase">
              Koreksi LJK <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-bold font-mono normal-case">AI Beta</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-medium font-mono">Sistem Pemindai Lembar Jawaban Otomatis</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <a
            href="#faq"
            onClick={(e) => {
              e.preventDefault();
              alert(
                "Sistem Koreksi LJK AI menggunakan teknologi Computer Vision via Gemini 3.5-flash.\n\nSiswa dapat mengarsir lingkaran A, B, C, D, atau E di kertas lembar jawab. Ambil foto menggunakan HP Anda lalu unggah atau scan langsung dengan kamera laptop/HP untuk dinilai seketika."
              );
            }}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1 font-mono transition-colors"
          >
            <HelpCircle className="w-4 h-4" /> Bantuan / FAQ
          </a>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 md:py-12">
        {activeSession ? (
          // Session Detail Panel
          <SessionDetail
            session={activeSession}
            onBack={() => setActiveSessionId(null)}
            onUpdateSession={handleUpdateSession}
            onOpenTemplate={() => setIsLJKTemplateOpen(true)}
          />
        ) : (
          // Main Dashboard: List of Sessions
          <div className="space-y-8 animate-in fade-in duration-200">
            
            {/* Hero Interactive Banner */}
            <div className="relative bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950 rounded-3xl overflow-hidden p-6 md:p-10 text-white flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl shadow-indigo-950/10">
              <div className="space-y-3.5 max-w-xl text-center md:text-left">
                <div className="inline-flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-400/30 px-3 py-1 rounded-full text-xs font-semibold text-indigo-300 font-mono">
                  <Sparkles className="w-3.5 h-3.5" /> Koreksi Berbasis AI Generatif
                </div>
                <h2 className="text-2xl md:text-4xl font-extrabold tracking-tight leading-tight md:leading-none">
                  Koreksi Lembar Jawab Pilihan Ganda Instan & Akurat!
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Cukup cetak lembar jawab LJK kosong, biarkan siswa Anda mengisinya, lalu foto menggunakan kamera HP/komputer untuk penilaian otomatis bertenaga Gemini AI.
                </p>
              </div>

              {/* Action */}
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-white hover:bg-slate-100 text-slate-950 font-extrabold text-sm px-6 py-4 rounded-2xl shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2 shrink-0 cursor-pointer"
                id="btn-hero-create-session"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
                <span>Buat Sesi Ujian Baru</span>
              </button>
            </div>

            {/* Sessions Directory Grid */}
            <div className="space-y-4">
              <div className="flex justify-between items-center px-1">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Direktori Sesi Ujian Anda</h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">Daftar kelas dan mata pelajaran aktif</p>
                </div>
                {sessions.length > 0 && (
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100/80 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                    id="btn-add-session-sm"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" /> Sesi Baru
                  </button>
                )}
              </div>

              {sessions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/60 p-12 text-center flex flex-col items-center justify-center gap-4 max-w-md mx-auto shadow-xs mt-6">
                  <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                    <FolderOpen className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-base">Belum Ada Sesi Ujian</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Tambahkan sesi ujian baru untuk mulai mengonfigurasi kunci jawaban dan mengoreksi LJK.
                    </p>
                  </div>
                  <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-3 rounded-xl transition-all shadow-md shadow-indigo-100 cursor-pointer"
                  >
                    Buat Sesi Pertama
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => setActiveSessionId(session.id)}
                      className="group bg-white rounded-2xl border border-slate-100 p-6 flex flex-col justify-between hover:border-slate-300 hover:shadow-md transition-all duration-300 cursor-pointer relative"
                    >
                      <div className="space-y-4">
                        {/* Session Metadata */}
                        <div className="flex justify-between items-start">
                          <span className="bg-indigo-50 group-hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold font-mono px-2.5 py-0.5 rounded-md uppercase tracking-wide transition-all">
                            {session.subject}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono font-semibold flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" /> {session.date}
                          </span>
                        </div>

                        {/* Title & Group */}
                        <div>
                          <h4 className="font-black text-slate-900 group-hover:text-indigo-600 text-base transition-colors line-clamp-1">
                            {session.title}
                          </h4>
                          <p className="text-xs text-slate-500 font-mono font-medium mt-0.5">{session.classGroup}</p>
                        </div>

                        {/* Session specs summary info */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-50 font-mono text-[11px] text-slate-500">
                          <div className="flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{session.questionCount} Soal ({session.maxOptions} Pilihan)</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{session.grades.length} Terkoreksi</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Bottom Actions */}
                      <div className="mt-6 pt-4 border-t border-slate-50 flex justify-between items-center shrink-0">
                        <span className="text-xs font-bold text-slate-400 font-mono">KKM: <strong className="text-slate-700">{session.kkm}</strong></span>
                        <div className="flex gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => handleDeleteSession(session.id, e)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                            title="Hapus Sesi"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer Details */}
      <footer className="py-8 text-center text-[10px] font-medium text-slate-400 border-t border-slate-100/50 print:hidden font-mono mt-12 bg-white">
        <p>Aplikasi Koreksi LJK bertenaga Gemini AI & React © 2026</p>
        <p className="text-[9px] mt-0.5 text-slate-300">Didesain khusus untuk kemudahan dan efisiensi waktu guru mengajar</p>
      </footer>

      {/* Add Session Popup */}
      {isCreateModalOpen && (
        <CreateSessionModal
          onClose={() => setIsCreateModalOpen(false)}
          onCreate={handleCreateSession}
        />
      )}
    </div>
  );
}
