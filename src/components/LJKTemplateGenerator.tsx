import { Printer, ArrowLeft, Info, HelpCircle } from "lucide-react";

interface LJKTemplateGeneratorProps {
  title: string;
  subject: string;
  classGroup: string;
  questionCount: number;
  maxOptions: '4' | '5';
  onClose: () => void;
}

export default function LJKTemplateGenerator({
  title,
  subject,
  classGroup,
  questionCount,
  maxOptions,
  onClose,
}: LJKTemplateGeneratorProps) {
  const options = maxOptions === "4" ? ["A", "B", "C", "D"] : ["A", "B", "C", "D", "E"];

  const handlePrint = () => {
    window.print();
  };

  // Divide questions into columns of 10 for neat layout
  const columns: number[][] = [];
  const itemsPerCol = 10;
  const colCount = Math.ceil(questionCount / itemsPerCol);

  for (let i = 0; i < colCount; i++) {
    const col: number[] = [];
    const start = i * itemsPerCol + 1;
    const end = Math.min((i + 1) * itemsPerCol, questionCount);
    for (let j = start; j <= end; j++) {
      col.push(j);
    }
    columns.push(col);
  }

  return (
    <div id="ljk-generator" className="bg-slate-50 min-h-screen p-4 md:p-8 print:p-0 print:bg-white">
      {/* Navigation - Hidden on print */}
      <div className="max-w-4xl mx-auto mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors text-sm font-medium self-start"
          id="btn-back-from-template"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Sesi
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium shadow-sm transition-all text-sm"
            id="btn-print-ljk"
          >
            <Printer className="w-4 h-4" /> Cetak Lembar Jawab (PDF)
          </button>
        </div>
      </div>

      {/* Info Card - Hidden on print */}
      <div className="max-w-4xl mx-auto mb-8 bg-blue-50 border border-blue-200 rounded-xl p-4 flex gap-3 print:hidden shadow-xs">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-800 space-y-1">
          <p className="font-semibold text-sm">Petunjuk Penggunaan LJK:</p>
          <p>1. Bagikan lembar jawab ini kepada siswa Anda dalam format tercetak (kertas HVS A4).</p>
          <p>2. Minta siswa untuk mengisi kolom <strong>Nama</strong>, <strong>NISN</strong>, dan mengarsir/silang penuh pada bulatan jawaban.</p>
          <p>3. Ambil foto lembar jawab menggunakan kamera HP/laptop Anda secara tegak lurus, rata, dan dalam kondisi cahaya yang baik.</p>
          <p>4. Unggah atau scan foto tersebut di aplikasi ini untuk koreksi otomatis instan!</p>
        </div>
      </div>

      {/* LJK Sheet - Styled for standard HVS/A4 print */}
      <div className="max-w-[800px] mx-auto bg-white border border-slate-300 rounded-lg shadow-md p-8 md:p-12 print:border-0 print:shadow-none print:p-0 print:mx-0 print:my-0 print:w-full">
        {/* Alignment anchor top-left */}
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-6">
          <div className="w-6 h-6 border-t-4 border-l-4 border-slate-900 print:border-slate-900"></div>
          
          <div className="text-center flex-1 px-4">
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-950 uppercase">LEMBAR JAWAB KOMPUTER (LJK)</h1>
            <p className="text-xs text-slate-600 font-mono mt-1">Sistem Koreksi Otomatis AI-LJK</p>
          </div>
          
          {/* Alignment anchor top-right */}
          <div className="w-6 h-6 border-t-4 border-r-4 border-slate-900 print:border-slate-900"></div>
        </div>

        {/* Header Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 text-sm">
          {/* Left Block: Exam details */}
          <div className="space-y-2 border border-slate-300 rounded-lg p-4 font-mono bg-slate-50/50 print:bg-white">
            <div className="flex border-b border-slate-200 pb-1.5">
              <span className="w-24 font-bold text-slate-700">Mata Pelajaran:</span>
              <span className="font-semibold text-slate-900 uppercase">{subject || "-"}</span>
            </div>
            <div className="flex border-b border-slate-200 pb-1.5">
              <span className="w-24 font-bold text-slate-700">Ujian/Sesi:</span>
              <span className="font-semibold text-slate-900">{title || "-"}</span>
            </div>
            <div className="flex">
              <span className="w-24 font-bold text-slate-700">Kelas:</span>
              <span className="font-semibold text-slate-900 uppercase">{classGroup || "-"}</span>
            </div>
          </div>

          {/* Right Block: Student Identity Form (To be filled manually by student) */}
          <div className="space-y-4 border-2 border-slate-900 rounded-lg p-4 font-mono bg-white">
            <div>
              <label className="block text-xs font-bold text-slate-900 uppercase mb-1">NAMA SISWA :</label>
              <div className="h-10 border border-slate-400 bg-slate-50/30 rounded flex items-center px-2 relative">
                <span className="text-xs text-slate-300 select-none">Tulis nama lengkap dengan huruf kapital</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-900 uppercase mb-1">NOMOR INDUK / NISN :</label>
              <div className="flex gap-1">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div key={idx} className="w-full aspect-square border border-slate-400 rounded flex items-center justify-center text-xs text-slate-300 font-bold select-none">
                    -
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Petunjuk Pengisian */}
        <div className="border border-slate-400 rounded-lg p-3.5 mb-8 text-xs font-mono text-slate-700">
          <span className="font-bold text-slate-900">PETUNJUK PENGISIAN:</span>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>Gunakan pulpen tinta hitam atau pensil 2B untuk menghitamkan gelembung jawaban.</li>
            <li>Arsir atau silang (<span className="font-bold">X</span>) sepenuhnya pilihan jawaban yang paling benar.</li>
            <li>Pastikan lembaran ini bersih, tidak terlipat, basah, atau kotor agar pembacaan AI akurat.</li>
          </ul>
        </div>

        {/* Bubbles Answer Area */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 justify-items-center border border-slate-200 rounded-xl p-6 md:p-8 bg-slate-50/20 print:border-0 print:p-0">
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="w-full max-w-xs space-y-3 font-mono">
              <div className="grid grid-cols-6 text-center text-[10px] font-bold text-slate-600 border-b border-slate-300 pb-1">
                <div>No.</div>
                {options.map((opt) => (
                  <div key={opt}>{opt}</div>
                ))}
              </div>

              {col.map((num) => (
                <div key={num} className="grid grid-cols-6 items-center text-center py-0.5">
                  <div className="text-xs font-bold text-slate-900">{String(num).padStart(2, "0")}.</div>
                  {options.map((opt) => (
                    <div key={opt} className="flex justify-center">
                      <div className="w-5 h-5 rounded-full border border-slate-800 flex items-center justify-center text-[10px] text-slate-400 select-none font-bold">
                        {opt}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Bottom Metadata & Footer Anchors */}
        <div className="mt-12 pt-6 border-t border-slate-200 flex justify-between items-end text-[10px] text-slate-500 font-mono">
          {/* Alignment anchor bottom-left */}
          <div className="w-6 h-6 border-b-4 border-l-4 border-slate-900 print:border-slate-900"></div>

          <div className="text-center flex-1">
            <p className="font-semibold uppercase text-slate-700">Sistem Koreksi Lembar Jawab Komputer (Koreksi LJK) bertenaga Gemini AI</p>
            <p className="text-[8px] mt-0.5">Harap pastikan semua jangkar sudut hitam terfoto dengan jelas</p>
          </div>

          {/* Alignment anchor bottom-right */}
          <div className="w-6 h-6 border-b-4 border-r-4 border-slate-900 print:border-slate-900"></div>
        </div>
      </div>
    </div>
  );
}
