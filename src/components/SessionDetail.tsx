import { useState } from "react";
import {
  Camera,
  Upload,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  Search,
  BookOpen,
  Plus,
  ArrowLeft,
  X,
  FileText,
  Trash2,
  CheckCircle,
  AlertCircle,
  Award,
  Users,
  Percent,
  TrendingUp,
  HelpCircle,
} from "lucide-react";
import { ExamSession, StudentGrade, StudentAnswer } from "../types";
import CameraScanner from "./CameraScanner";
import BulkUploader from "./BulkUploader";
import { compressImage } from "../utils/imageCompressor";

interface SessionDetailProps {
  session: ExamSession;
  onBack: () => void;
  onUpdateSession: (updatedSession: ExamSession) => void;
  onOpenTemplate: () => void;
}

export default function SessionDetail({
  session,
  onBack,
  onUpdateSession,
  onOpenTemplate,
}: SessionDetailProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentGrade | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const options = session.maxOptions === "4" ? ["A", "B", "C", "D"] : ["A", "B", "C", "D", "E"];

  // Re-grade a single student based on active answer key
  const gradeStudentAnswers = (answers: StudentAnswer[], key: string[]): {
    score: number;
    correctCount: number;
    wrongCount: number;
    emptyCount: number;
    gradedAnswers: StudentAnswer[];
  } => {
    const gradedAnswers = answers.map((ans, idx) => {
      const isCorrect = ans.answer !== "" && ans.answer === key[idx];
      return {
        ...ans,
        isCorrect,
      };
    });

    const correctCount = gradedAnswers.filter((a) => a.isCorrect).length;
    const emptyCount = gradedAnswers.filter((a) => a.answer === "").length;
    const wrongCount = session.questionCount - correctCount - emptyCount;
    const score = Math.round((correctCount / session.questionCount) * 100);

    return {
      score,
      correctCount,
      wrongCount,
      emptyCount,
      gradedAnswers,
    };
  };

  // Recalculate grades for all students in the session (called when answer key changes)
  const recalculateAllGrades = (key: string[]) => {
    const updatedGrades = session.grades.map((student) => {
      const grading = gradeStudentAnswers(student.answers, key);
      return {
        ...student,
        answers: grading.gradedAnswers,
        score: grading.score,
        correctCount: grading.correctCount,
        wrongCount: grading.wrongCount,
        emptyCount: grading.emptyCount,
        status: (grading.score >= session.kkm ? "Lulus" : "Remedial") as "Lulus" | "Remedial",
      };
    });

    onUpdateSession({
      ...session,
      answerKey: key,
      grades: updatedGrades,
    });
  };

  // Handle manual answer key update
  const handleKeyChange = (index: number, answer: string) => {
    const newKey = [...session.answerKey];
    newKey[index] = answer;
    recalculateAllGrades(newKey);
  };

  // Delete student score
  const handleDeleteStudent = (studentId: string) => {
    if (confirm("Apakah Anda yakin ingin menghapus nilai siswa ini?")) {
      const updatedGrades = session.grades.filter((g) => g.id !== studentId);
      onUpdateSession({
        ...session,
        grades: updatedGrades,
      });
      if (selectedStudent?.id === studentId) {
        setSelectedStudent(null);
      }
    }
  };

  // Handle single scanning result from camera
  const handleCameraCapture = async (imageBase64: string) => {
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      // Compress and resize the camera captured base64 string to keep payload small and fast
      const compressedBase64 = await compressImage(imageBase64);

      const response = await fetch("/api/grade", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imageBase64: compressedBase64,
          mimeType: "image/jpeg",
          questionCount: session.questionCount,
          maxOptions: session.maxOptions,
          answerKey: session.answerKey,
        }),
      });

      if (!response.ok) {
        let errMsg = "Gagal memproses gambar LJK.";
        try {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errData = await response.json();
            errMsg = errData.error || errMsg;
          } else {
            const rawText = await response.text();
            if (rawText && rawText.length < 200) {
              errMsg = rawText;
            } else {
              errMsg = `Kesalahan server (${response.status}): Silakan coba beberapa saat lagi atau hubungi admin.`;
            }
          }
        } catch (e) {
          errMsg = `Kesalahan server (${response.status})`;
        }
        throw new Error(errMsg);
      }

      const data = await response.json();

      // Process and score the answers
      const studentAnswers: StudentAnswer[] = Array.from({ length: session.questionCount }).map((_, idx) => {
        const num = idx + 1;
        const matchedAns = data.answers?.find((a: any) => parseInt(a.number, 10) === num);
        const rawAns = matchedAns ? String(matchedAns.answer).toUpperCase().trim() : "";
        const cleanAns = options.includes(rawAns) ? rawAns : "";
        const isCorrect = cleanAns === session.answerKey[idx];

        return {
          number: num,
          answer: cleanAns,
          isCorrect,
        };
      });

      const correctCount = studentAnswers.filter((a) => a.isCorrect).length;
      const emptyCount = studentAnswers.filter((a) => a.answer === "").length;
      const wrongCount = session.questionCount - correctCount - emptyCount;
      const score = Math.round((correctCount / session.questionCount) * 100);

      const newGrade: StudentGrade = {
        id: Math.random().toString(36).substring(7),
        name: data.studentName || "Siswa Tanpa Nama",
        studentId: data.studentId || "-",
        answers: studentAnswers,
        score,
        correctCount,
        wrongCount,
        emptyCount,
        gradedAt: new Date().toISOString(),
        status: score >= session.kkm ? "Lulus" : "Remedial",
      };

      // Append to grades list
      onUpdateSession({
        ...session,
        grades: [newGrade, ...session.grades],
      });

      setIsCameraOpen(false);
      setSelectedStudent(newGrade); // Autoselect the newly graded student for review
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "Gagal mengoreksi lembaran ujian.");
    } finally {
      setIsProcessing(false);
    }
  };

  // Add bulk processed results
  const handleBulkProcessed = (newGrades: StudentGrade[]) => {
    onUpdateSession({
      ...session,
      grades: [...newGrades, ...session.grades],
    });
  };

  // Manual overwrite of a student's answer (teacher override)
  const handleStudentAnswerOverride = (studentGradeId: string, questionIdx: number, newAnswer: string) => {
    const updatedGrades = session.grades.map((student) => {
      if (student.id !== studentGradeId) return student;

      const newAnswers = [...student.answers];
      newAnswers[questionIdx] = {
        ...newAnswers[questionIdx],
        answer: newAnswer,
      };

      const grading = gradeStudentAnswers(newAnswers, session.answerKey);

      const updatedStud = {
        ...student,
        answers: grading.gradedAnswers,
        score: grading.score,
        correctCount: grading.correctCount,
        wrongCount: grading.wrongCount,
        emptyCount: grading.emptyCount,
        status: (grading.score >= session.kkm ? "Lulus" : "Remedial") as "Lulus" | "Remedial",
      };

      // Also update selected student reference
      if (selectedStudent?.id === studentGradeId) {
        setSelectedStudent(updatedStud);
      }

      return updatedStud;
    });

    onUpdateSession({
      ...session,
      grades: updatedGrades,
    });
  };

  // Export results as CSV
  const handleExportCSV = () => {
    // Generate headers with dynamic columns for each question
    let csvContent = "\uFEFF"; // UTF-8 BOM
    csvContent += "sep=;\n"; // Force Excel to use semicolon separator to properly split columns (e.g. Indonesian regional settings)
    
    const headers = ["Nomor Urut", "Nama", "Nomor Induk"];
    for (let q = 1; q <= session.questionCount; q++) {
      headers.push(`s${q}`);
    }
    headers.push("Benar", "Salah", "Kosong", "Nilai Akhir", "Status");
    csvContent += headers.join(";") + "\n";

    session.grades.forEach((g, idx) => {
      const row = [
        idx + 1,
        `"${g.name.replace(/"/g, '""')}"`,
        `"${g.studentId.replace(/"/g, '""')}"`
      ];
      
      // Add answers for each question
      for (let qIdx = 0; qIdx < session.questionCount; qIdx++) {
        const studentAns = g.answers[qIdx]?.answer || "";
        row.push(`"${studentAns}"`);
      }
      
      row.push(g.correctCount, g.wrongCount, g.emptyCount, g.score, `"${g.status}"`);
      csvContent += row.join(";") + "\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Daftar_Nilai_${session.title.replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print class report (using browser print with media queries)
  const handlePrintReport = () => {
    window.print();
  };

  // Calculate Statistics
  const scores = session.grades.map((g) => g.score);
  const totalStudents = session.grades.length;
  const averageScore = totalStudents > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / totalStudents) : 0;
  const highestScore = totalStudents > 0 ? Math.max(...scores) : 0;
  const lowestScore = totalStudents > 0 ? Math.min(...scores) : 0;
  const passCount = session.grades.filter((g) => g.status === "Lulus").length;
  const passRate = totalStudents > 0 ? Math.round((passCount / totalStudents) * 100) : 0;

  // Question Analysis (Difficulty index of each question number)
  const questionDifficulty = Array.from({ length: session.questionCount }).map((_, idx) => {
    const num = idx + 1;
    const correctAnswers = session.grades.filter((g) => g.answers[idx]?.isCorrect).length;
    const accuracy = totalStudents > 0 ? Math.round((correctAnswers / totalStudents) * 100) : 100;
    return {
      number: num,
      accuracy,
      correctAnswers,
    };
  });

  const hardestQuestions = [...questionDifficulty]
    .sort((a, b) => a.accuracy - b.accuracy)
    .filter((q) => q.accuracy < 60)
    .slice(0, 5);

  const filteredGrades = session.grades.filter(
    (g) =>
      g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.studentId.includes(searchQuery)
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-300 print:bg-white print:p-0">
      {/* Top action header - Hidden on print */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5 print:hidden">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="flex items-center gap-1 text-slate-500 hover:text-slate-800 text-xs font-semibold tracking-wide font-mono transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> DAFTAR SESI UJIAN
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{session.title}</h1>
          <p className="text-xs text-slate-500 font-mono">
            {session.subject} • {session.classGroup} • {session.questionCount} Soal • KKM {session.kkm}
          </p>
        </div>

        {/* Floating actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsCameraOpen(true)}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-lg text-sm font-semibold shadow-xs hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer"
            id="btn-scan-camera"
          >
            <Camera className="w-4 h-4" /> Scan LJK (Kamera)
          </button>
          <button
            onClick={() => setIsBulkOpen(true)}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-sm font-semibold shadow-xs hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer"
            id="btn-upload-bulk"
          >
            <Upload className="w-4 h-4" /> Unggah Klasikal (Bulk)
          </button>
          <button
            onClick={onOpenTemplate}
            className="flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-lg text-sm font-semibold bg-white transition-all cursor-pointer"
            id="btn-print-empty-ljk"
          >
            <FileText className="w-4 h-4 text-slate-400" /> Cetak LJK Kosong
          </button>
        </div>
      </div>

      {/* Statistics Cards - Visual Bento layout */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4 print:gap-2">
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 font-mono">TOTAL SISWA</p>
            <h4 className="text-2xl font-bold text-slate-900">{totalStudents} Orang</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 font-mono">RATA-RATA NILAI</p>
            <h4 className="text-2xl font-bold text-slate-900">{averageScore} / 100</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 font-mono">NILAI TERTINGGI</p>
            <h4 className="text-2xl font-bold text-slate-950">{highestScore}</h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 flex items-center justify-center shrink-0">
            <Percent className="w-6 h-6 text-sky-600" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 font-mono font-mono">KETUNTASAN (KKM {session.kkm})</p>
            <h4 className="text-2xl font-bold text-slate-900">{passRate}% Lulus</h4>
          </div>
        </div>
      </div>

      {/* Main Core Content Layout: Answer Key config vs. Student List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Answer Key Panel - 4 columns wide */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 p-6 space-y-4 shadow-xs print:hidden">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Konfigurasi Kunci Jawaban</h3>
              <p className="text-xs text-slate-500 font-mono">Sesuaikan kunci, nilai terhitung otomatis</p>
            </div>
            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase">
              {session.maxOptions === "4" ? "A - D" : "A - E"}
            </span>
          </div>

          {/* Key Grid */}
          <div className="grid grid-cols-2 gap-3.5 max-h-[480px] overflow-y-auto pr-1">
            {Array.from({ length: session.questionCount }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between bg-slate-50/50 hover:bg-slate-50 border border-slate-100 p-2.5 rounded-xl font-mono">
                <span className="text-xs font-bold text-slate-500">{String(idx + 1).padStart(2, "0")}.</span>
                <div className="flex gap-1">
                  {options.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => handleKeyChange(idx, opt)}
                      className={`w-6 h-6 rounded-md text-xs font-bold transition-all cursor-pointer ${
                        session.answerKey[idx] === opt
                          ? "bg-indigo-600 text-white scale-105 shadow-xs"
                          : "bg-white border border-slate-200 text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Scores List Panel - 8 columns wide */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-xs print:border-0 print:shadow-none">
          
          {/* Header toolbar */}
          <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
            <div>
              <h3 className="font-bold text-slate-900">Daftar Hasil Nilai Siswa</h3>
              <p className="text-xs text-slate-500 font-mono mt-0.5">Ditemukan {filteredGrades.length} rekaman nilai</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Search */}
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari siswa/ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:outline-hidden focus:border-indigo-500 focus:bg-white transition-all"
                  id="input-search-student"
                />
              </div>

              {/* Exports */}
              <button
                onClick={handleExportCSV}
                disabled={session.grades.length === 0}
                className="flex items-center gap-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-50 px-3 py-2 rounded-lg text-xs font-semibold bg-white transition-all cursor-pointer"
                id="btn-export-csv"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" /> Excel/CSV
              </button>
              <button
                onClick={handlePrintReport}
                disabled={session.grades.length === 0}
                className="flex items-center gap-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-50 px-3 py-2 rounded-lg text-xs font-semibold bg-white transition-all cursor-pointer"
                id="btn-print-report"
              >
                <Printer className="w-3.5 h-3.5 text-indigo-500" /> Cetak PDF
              </button>
            </div>
          </div>

          {/* Errors display */}
          {errorMessage && (
            <div className="m-6 p-4 bg-red-50 border border-red-200 text-red-800 text-xs font-semibold rounded-xl flex items-center gap-3 animate-bounce">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
              <button onClick={() => setErrorMessage(null)} className="ml-auto text-red-500 hover:text-red-800">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Table list */}
          <div className="overflow-x-auto">
            {filteredGrades.length === 0 ? (
              <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Belum Ada Nilai Terkoreksi</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm px-6">
                    Mulai pindai lembar jawab siswa Anda menggunakan kamera scan atau unggah file foto klasikal.
                  </p>
                </div>
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => setIsCameraOpen(true)}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" /> Scan Kamera
                  </button>
                  <button
                    onClick={() => setIsBulkOpen(true)}
                    className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" /> Unggah Files
                  </button>
                </div>
              </div>
            ) : (
              <table className="w-full text-left border-collapse font-mono text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                    <th className="py-3.5 px-6 font-semibold w-12">No</th>
                    <th className="py-3.5 px-4 font-semibold">Nama Siswa</th>
                    <th className="py-3.5 px-4 font-semibold">ID / NISN</th>
                    <th className="py-3.5 px-4 font-semibold text-center">B / S / K</th>
                    <th className="py-3.5 px-4 font-semibold text-center w-20">Nilai</th>
                    <th className="py-3.5 px-4 font-semibold text-center w-24">Status</th>
                    <th className="py-3.5 px-6 font-semibold text-right w-24 print:hidden">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGrades.map((grade, index) => (
                    <tr key={grade.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-6 text-slate-500 font-bold">{index + 1}</td>
                      <td className="py-4 px-4 font-bold text-slate-900 uppercase">{grade.name}</td>
                      <td className="py-4 px-4 text-slate-500">{grade.studentId}</td>
                      <td className="py-4 px-4 text-center font-bold">
                        <span className="text-emerald-600">{grade.correctCount}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-red-500">{grade.wrongCount}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-amber-500">{grade.emptyCount}</span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className={`inline-block font-extrabold text-sm ${grade.score >= session.kkm ? "text-emerald-600" : "text-red-500"}`}>
                          {grade.score}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            grade.status === "Lulus"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                              : "bg-red-50 text-red-700 border border-red-100"
                          }`}
                        >
                          {grade.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right space-x-2 print:hidden">
                        <button
                          onClick={() => setSelectedStudent(grade)}
                          className="text-indigo-600 hover:text-indigo-800 font-bold hover:underline"
                        >
                          Detail
                        </button>
                        <button
                          onClick={() => handleDeleteStudent(grade.id)}
                          className="text-slate-400 hover:text-red-600 p-1 rounded hover:bg-slate-100 transition-all inline-block align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Warning/Issues Highlights for Classroom Analysis */}
      {totalStudents > 0 && hardestQuestions.length > 0 && (
        <div className="bg-slate-50/50 rounded-2xl border border-slate-200/60 p-6 space-y-3 print:hidden shadow-xs">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Analisis Butir Soal Terberat siswa</h3>
          </div>
          <p className="text-xs text-slate-500">Berikut adalah nomor soal dengan tingkat kesalahan tertinggi, berguna untuk materi remedial pelajaran.</p>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 mt-2">
            {hardestQuestions.map((q) => (
              <div key={q.number} className="bg-white border border-slate-200 rounded-xl p-3.5 font-mono flex flex-col justify-between shadow-2xs">
                <span className="text-xs text-slate-400 font-bold">Soal #{q.number}</span>
                <span className="text-lg font-black text-red-500 mt-1">{q.accuracy}% Akurasi</span>
                <span className="text-[10px] text-slate-500 mt-0.5">Hanya {q.correctAnswers} siswa menjawab benar</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Popups & Modals */}
      {isCameraOpen && (
        <CameraScanner
          onCapture={handleCameraCapture}
          onClose={() => setIsCameraOpen(false)}
          isProcessing={isProcessing}
        />
      )}

      {isBulkOpen && (
        <BulkUploader
          questionCount={session.questionCount}
          maxOptions={session.maxOptions}
          answerKey={session.answerKey}
          kkm={session.kkm}
          onGradesProcessed={handleBulkProcessed}
          onClose={() => setIsBulkOpen(false)}
        />
      )}

      {/* Student Correction Detail Drawer */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl h-full sm:h-[95vh] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-500 font-mono">DETAIL KOREKSI SISWA</h4>
                <h3 className="text-lg font-black text-slate-900 uppercase mt-0.5">{selectedStudent.name}</h3>
                <p className="text-xs text-slate-400 font-mono">NISN: {selectedStudent.studentId}</p>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Score Highlight Box */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-150 text-center font-mono">
                <div className="border-r border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500">SKOR NILAI</span>
                  <p className={`text-3xl font-black mt-1 ${selectedStudent.score >= session.kkm ? "text-emerald-600" : "text-red-500"}`}>
                    {selectedStudent.score}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500">BENAR / SALAH / KOSONG</span>
                  <p className="text-lg font-black text-slate-800 mt-2">
                    <span className="text-emerald-600">{selectedStudent.correctCount}</span>
                    <span className="text-slate-300 mx-1">/</span>
                    <span className="text-red-500">{selectedStudent.wrongCount}</span>
                    <span className="text-slate-300 mx-1">/</span>
                    <span className="text-amber-500">{selectedStudent.emptyCount}</span>
                  </p>
                </div>
              </div>

              {/* Individual Question Review grid */}
              <div className="space-y-3 font-mono">
                <div className="flex justify-between items-center text-xs font-bold text-slate-500 border-b border-slate-100 pb-2">
                  <span>DAFTAR DETAIL JAWABAN SISWA</span>
                  <span className="text-[10px] text-indigo-600">Klik opsi untuk ubah (koreksi manual)</span>
                </div>

                <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                  {Array.from({ length: session.questionCount }).map((_, idx) => {
                    const studentAns = selectedStudent.answers[idx]?.answer || "";
                    const isCorrect = selectedStudent.answers[idx]?.isCorrect;
                    
                    return (
                      <div key={idx} className="flex items-center justify-between border border-slate-100 hover:bg-slate-50 p-3 rounded-xl text-xs">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-400">{String(idx + 1).padStart(2, "0")}.</span>
                          <span className="font-semibold text-slate-500">Kunci: <strong className="text-slate-800">{session.answerKey[idx]}</strong></span>
                          
                          {/* Correctness icon */}
                          {studentAns === "" ? (
                            <span className="bg-amber-50 text-amber-600 border border-amber-100 px-1.5 py-0.5 rounded text-[8px] font-bold">KOSONG</span>
                          ) : isCorrect ? (
                            <span className="text-emerald-600 flex items-center gap-0.5 font-bold text-[10px]"><CheckCircle className="w-3.5 h-3.5" /> BENAR</span>
                          ) : (
                            <span className="text-red-500 flex items-center gap-0.5 font-bold text-[10px]"><AlertCircle className="w-3.5 h-3.5" /> SALAH</span>
                          )}
                        </div>

                        {/* Interactive toggle options for manual correction */}
                        <div className="flex gap-1.5">
                          {options.map((opt) => (
                            <button
                              key={opt}
                              onClick={() => handleStudentAnswerOverride(selectedStudent.id, idx, studentAns === opt ? "" : opt)}
                              className={`w-6 h-6 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                studentAns === opt
                                  ? isCorrect
                                    ? "bg-emerald-600 text-white"
                                    : "bg-red-500 text-white"
                                  : "bg-white border border-slate-200 text-slate-400 hover:bg-slate-50"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedStudent(null)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer"
              >
                Selesai & Simpan Koreksi
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
