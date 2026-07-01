import React, { useState, useRef } from "react";
import { UploadCloud, FileText, CheckCircle2, AlertCircle, RefreshCw, Trash2, Play } from "lucide-react";
import { StudentAnswer, StudentGrade } from "../types";
import { compressImage } from "../utils/imageCompressor";

interface BulkUploaderProps {
  questionCount: number;
  maxOptions: '4' | '5';
  answerKey: string[];
  kkm: number;
  onGradesProcessed: (grades: StudentGrade[]) => void;
  onClose: () => void;
}

interface UploadQueueItem {
  id: string;
  file: File;
  status: "idle" | "reading" | "grading" | "success" | "failed";
  progress: number;
  error?: string;
  result?: {
    name: string;
    studentId: string;
    score: number;
    correctCount: number;
    wrongCount: number;
    emptyCount: number;
    answers: StudentAnswer[];
  };
}

export default function BulkUploader({
  questionCount,
  maxOptions,
  answerKey,
  kkm,
  onGradesProcessed,
  onClose,
}: BulkUploaderProps) {
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // File drag & drop triggers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      addFilesToQueue(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFilesToQueue(Array.from(e.target.files));
    }
  };

  const addFilesToQueue = (files: File[]) => {
    const validImageFiles = files.filter(file => file.type.startsWith("image/"));
    if (validImageFiles.length === 0) return;

    const newItems = validImageFiles.map((file) => ({
      id: Math.random().toString(36).substring(7),
      file,
      status: "idle" as const,
      progress: 0,
    }));

    setQueue((prev) => [...prev, ...newItems]);
  };

  const removeQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearQueue = () => {
    setQueue([]);
  };

  // Convert File to base64
  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  };

  // Start sequential grading
  const startBulkGrading = async () => {
    if (queue.length === 0 || isProcessing) return;
    setIsProcessing(true);

    const updatedQueue = [...queue];

    for (let i = 0; i < updatedQueue.length; i++) {
      const item = updatedQueue[i];
      if (item.status === "success") continue; // Skip already graded

      // Set status to reading
      updateItemStatus(item.id, "reading", 20);

      try {
        // Compress and resize image on the client side before uploading to prevent payload limits
        const base64Data = await compressImage(item.file);
        
        // Set status to grading
        updateItemStatus(item.id, "grading", 50);

        const response = await fetch("/api/grade", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            imageBase64: base64Data,
            mimeType: "image/jpeg", // Always compressed to jpeg
            questionCount,
            maxOptions,
            answerKey,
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
        
        // Calculate scores on client to ensure 100% precision matching key
        const studentAnswers: StudentAnswer[] = Array.from({ length: questionCount }).map((_, idx) => {
          const num = idx + 1;
          const matchedAns = data.answers?.find((a: any) => parseInt(a.number, 10) === num);
          const rawAns = matchedAns ? String(matchedAns.answer).toUpperCase().trim() : "";
          
          // Must only allow valid options
          const validOptions = maxOptions === "4" ? ["A", "B", "C", "D"] : ["A", "B", "C", "D", "E"];
          const cleanAns = validOptions.includes(rawAns) ? rawAns : "";
          const isCorrect = cleanAns === answerKey[idx];

          return {
            number: num,
            answer: cleanAns,
            isCorrect,
          };
        });

        const correctCount = studentAnswers.filter(a => a.isCorrect).length;
        const emptyCount = studentAnswers.filter(a => a.answer === "").length;
        const wrongCount = questionCount - correctCount - emptyCount;
        const score = Math.round((correctCount / questionCount) * 100);

        const itemResult = {
          name: data.studentName || "Siswa Tanpa Nama",
          studentId: data.studentId || "-",
          score,
          correctCount,
          wrongCount,
          emptyCount,
          answers: studentAnswers,
        };

        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: "success", progress: 100, result: itemResult }
              : q
          )
        );
      } catch (error: any) {
        console.error("Bulk grading error:", error);
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? {
                  ...q,
                  status: "failed",
                  progress: 100,
                  error: error.message || "Gagal mengoreksi lembaran ini.",
                }
              : q
          )
        );
      }
    }

    setIsProcessing(false);
  };

  const updateItemStatus = (id: string, status: UploadQueueItem["status"], progress: number) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, progress } : item))
    );
  };

  // Submit results back to main session
  const handleSubmitResults = () => {
    const successfulGrades: StudentGrade[] = queue
      .filter((item) => item.status === "success" && item.result)
      .map((item) => {
        const res = item.result!;
        return {
          id: Math.random().toString(36).substring(7),
          name: res.name,
          studentId: res.studentId,
          answers: res.answers,
          score: res.score,
          correctCount: res.correctCount,
          wrongCount: res.wrongCount,
          emptyCount: res.emptyCount,
          gradedAt: new Date().toISOString(),
          status: res.score >= kkm ? "Lulus" : "Remedial",
        };
      });

    if (successfulGrades.length > 0) {
      onGradesProcessed(successfulGrades);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Unggah Klasikal / Bulk</h3>
            <p className="text-xs text-slate-500 font-mono mt-0.5">Koreksi banyak lembar jawab sekaligus</p>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-all"
            id="btn-close-bulk-uploader"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-8 text-center flex flex-col items-center justify-center gap-3 bg-slate-50/50 hover:bg-emerald-50/20 transition-all cursor-pointer group"
          >
            <UploadCloud className="w-10 h-10 text-slate-400 group-hover:text-emerald-500 transition-all" />
            <div>
              <p className="text-sm font-semibold text-slate-700">Tarik lembar jawab kesini atau klik untuk cari</p>
              <p className="text-xs text-slate-500 mt-1">Mendukung file gambar (PNG, JPG, JPEG) sekaligus</p>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              multiple
              accept="image/*"
              className="hidden"
            />
          </div>

          {/* Queue List */}
          {queue.length > 0 && (
            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs font-bold text-slate-500 px-1 font-mono">
                <span>DAFTAR UNGGAHAN ({queue.length} File)</span>
                <button
                  onClick={clearQueue}
                  disabled={isProcessing}
                  className="text-red-600 hover:text-red-700 flex items-center gap-1 hover:underline disabled:opacity-50"
                  id="btn-clear-bulk-queue"
                >
                  Bersihkan Antrean
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-[250px] overflow-y-auto bg-white shadow-xs">
                {queue.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-slate-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800 truncate">{item.file.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{(item.file.size / 1024 / 1024).toFixed(2)} MB</p>
                        
                        {/* Status bar */}
                        {item.status !== "idle" && (
                          <div className="mt-2 w-full bg-slate-100 rounded-full h-1">
                            <div
                              className={`h-1 rounded-full transition-all duration-300 ${
                                item.status === "success"
                                  ? "bg-emerald-500"
                                  : item.status === "failed"
                                  ? "bg-red-500"
                                  : "bg-blue-500"
                              }`}
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status actions */}
                    <div className="shrink-0 text-right">
                      {item.status === "idle" && (
                        <button
                          onClick={() => removeQueueItem(item.id)}
                          disabled={isProcessing}
                          className="text-slate-400 hover:text-red-500 p-1 rounded-md hover:bg-slate-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {item.status === "reading" && (
                        <span className="text-[10px] font-bold text-blue-600 font-mono animate-pulse">Membaca file...</span>
                      )}

                      {item.status === "grading" && (
                        <span className="text-[10px] font-bold text-indigo-600 font-mono flex items-center gap-1">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Mengoreksi...
                        </span>
                      )}

                      {item.status === "success" && item.result && (
                        <div className="flex flex-col items-end">
                          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 font-mono">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Selesai
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 mt-0.5 max-w-[150px] truncate block">
                            {item.result.name} (N: <strong>{item.result.score}</strong>)
                          </span>
                        </div>
                      )}

                      {item.status === "failed" && (
                        <div className="flex flex-col items-end">
                          <span className="flex items-center gap-1 text-[11px] font-bold text-red-600 font-mono">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Gagal
                          </span>
                          <span className="text-[8px] text-red-500 max-w-[150px] truncate block" title={item.error}>
                            {item.error || "Gagal"}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row gap-3 justify-end items-center">
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="w-full sm:w-auto px-4 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 bg-white transition-all disabled:opacity-50 cursor-pointer"
            id="btn-cancel-bulk"
          >
            Batal
          </button>

          {queue.some((i) => i.status === "success") ? (
            <button
              onClick={handleSubmitResults}
              disabled={isProcessing}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-semibold shadow-xs transition-all cursor-pointer"
              id="btn-submit-bulk-grades"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Masukkan ke Nilai Kelas ({queue.filter((i) => i.status === "success").length} Siswa)</span>
            </button>
          ) : (
            <button
              onClick={startBulkGrading}
              disabled={queue.length === 0 || isProcessing}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white px-5 py-2 rounded-lg text-sm font-semibold shadow-xs transition-all cursor-pointer"
              id="btn-start-bulk-grading"
            >
              {isProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Koreksi Berjalan...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Mulai Koreksi Klasikal</span>
                </>
              )}
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
