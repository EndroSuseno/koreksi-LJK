import React, { useState } from "react";
import { X, BookOpen, AlertCircle, PlusCircle, Check } from "lucide-react";
import { ExamSession } from "../types";

interface CreateSessionModalProps {
  onClose: () => void;
  onCreate: (newSession: ExamSession) => void;
}

export default function CreateSessionModal({
  onClose,
  onCreate,
}: CreateSessionModalProps) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [classGroup, setClassGroup] = useState("");
  const [questionCount, setQuestionCount] = useState<number>(20);
  const [maxOptions, setMaxOptions] = useState<'4' | '5'>("5");
  const [kkm, setKkm] = useState<number>(75);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !subject.trim() || !classGroup.trim()) {
      setErrorMessage("Harap lengkapi semua isian formulir.");
      return;
    }

    if (kkm < 1 || kkm > 100) {
      setErrorMessage("KKM harus bernilai antara 1 sampai 100.");
      return;
    }

    // Pre-populate answer key with default "A"
    const initialKey = Array.from({ length: questionCount }).map(() => "A");

    const newSession: ExamSession = {
      id: Math.random().toString(36).substring(7),
      title: title.trim(),
      subject: subject.trim(),
      classGroup: classGroup.trim(),
      date: new Date().toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      questionCount,
      maxOptions,
      kkm,
      answerKey: initialKey,
      grades: [],
    };

    onCreate(newSession);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm md:text-base">Buat Sesi Ujian Baru</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-all"
            id="btn-close-create-session"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 tracking-wide font-mono uppercase">Nama Sesi Ujian</label>
            <input
              type="text"
              placeholder="Contoh: Ujian Tengah Semester (UTS)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:border-indigo-500 transition-all"
              id="input-session-title"
              required
            />
          </div>

          {/* Subject & Class */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 tracking-wide font-mono uppercase">Mata Pelajaran</label>
              <input
                type="text"
                placeholder="Contoh: IPA"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:border-indigo-500 transition-all"
                id="input-session-subject"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 tracking-wide font-mono uppercase">Nama Kelas</label>
              <input
                type="text"
                placeholder="Contoh: VII-B"
                value={classGroup}
                onChange={(e) => setClassGroup(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:border-indigo-500 transition-all"
                id="input-session-class"
                required
              />
            </div>
          </div>

          {/* Question Count Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 tracking-wide font-mono uppercase">Jumlah Soal</label>
            <div className="grid grid-cols-5 gap-1.5">
              {[10, 20, 30, 40, 50].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setQuestionCount(count)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    questionCount === count
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                      : "bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {/* Max Options Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 tracking-wide font-mono uppercase">Opsi Jawaban</label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setMaxOptions("4")}
                className={`p-3 border rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                  maxOptions === "4"
                    ? "border-indigo-600 bg-indigo-50/20 text-indigo-950 font-bold"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div>
                  <p className="text-xs font-bold">4 Pilihan (A - D)</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Sering digunakan SD / SMP</p>
                </div>
                {maxOptions === "4" && <div className="w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center text-white"><Check className="w-2.5 h-2.5" /></div>}
              </button>

              <button
                type="button"
                onClick={() => setMaxOptions("5")}
                className={`p-3 border rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                  maxOptions === "5"
                    ? "border-indigo-600 bg-indigo-50/20 text-indigo-950 font-bold"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div>
                  <p className="text-xs font-bold">5 Pilihan (A - E)</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Sering digunakan SMA / SMK</p>
                </div>
                {maxOptions === "5" && <div className="w-4 h-4 rounded-full bg-indigo-600 flex items-center justify-center text-white"><Check className="w-2.5 h-2.5" /></div>}
              </button>
            </div>
          </div>

          {/* KKM Passing Standard */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 tracking-wide font-mono uppercase">Kriteria Ketuntasan Minimal (KKM)</label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min="1"
                max="100"
                value={kkm}
                onChange={(e) => setKkm(parseInt(e.target.value, 10) || 0)}
                className="w-24 px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-mono font-bold text-center focus:outline-hidden focus:border-indigo-500 focus:bg-white transition-all"
                id="input-session-kkm"
                required
              />
              <span className="text-xs text-slate-500">Batas nilai minimum kelulusan siswa (skala 1-100).</span>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex gap-3 justify-end pt-4 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold bg-white transition-all cursor-pointer"
              id="btn-cancel-create-session"
            >
              Batal
            </button>
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer"
              id="btn-submit-create-session"
            >
              Buat Sesi
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
