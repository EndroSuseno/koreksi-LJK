import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = 3000;

// Set up body parsers with limits for handling base64 image uploads
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

// Initialize Gemini SDK lazily
let aiInstance: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not defined in Secrets.");
    }
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// API Route: Grade Sheet
app.post("/api/grade", async (req, res) => {
  try {
    const { imageBase64, mimeType, questionCount, maxOptions, answerKey } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: "Missing imageBase64 in request body." });
    }

    const qCount = questionCount ? parseInt(questionCount, 10) : 20;
    const mOptions = maxOptions || "5";

    // Clean base64 string
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const cleanMimeType = mimeType || "image/jpeg";

    const ai = getGeminiClient();

    const optionsText = mOptions === "4" ? "A, B, C, D" : "A, B, C, D, E";

    const prompt = `
      Anda adalah asisten koreksi ujian otomatis (Koreksi LJK).
      Tugas Anda adalah memindai Lembar Jawab Komputer (LJK) pilihan ganda dari gambar yang dilampirkan.
      
      Daftar Soal: 1 sampai ${qCount} soal.
      Opsi Jawaban yang Valid: ${optionsText}.
      
      Instruksi Analisis Gambar:
      1. Ekstrak NAMA SISWA dari bagian tulisan tangan atau kolom nama di lembar jawab. Jika tidak ada atau tidak terbaca, gunakan "Siswa Tanpa Nama".
      2. Ekstrak NOMOR INDUK / NISN dari kolom nomor identitas jika ada. Jika tidak terbaca atau kosong, berikan "-".
      3. Periksa setiap nomor soal dari 1 sampai ${qCount}:
         - Identifikasi gelembung atau huruf pilihan (${optionsText}) yang diarsir, disilang, dilingkari, atau dicentang oleh siswa.
         - Berikan nilai jawaban siswa ('A', 'B', 'C', 'D', 'E').
         - Jika siswa tidak menjawab, mengarsir lebih dari satu pilihan secara meragukan, atau mencoret semua pilihan, isi dengan string kosong "".
      
      Kembalikan data terstruktur dalam format JSON sesuai skema yang telah didefinisikan. Pastikan semua nomor dari 1 sampai ${qCount} tercantum dalam array 'answers'.
    `;

    const imagePart = {
      inlineData: {
        data: cleanBase64,
        mimeType: cleanMimeType,
      },
    };

    const textPart = {
      text: prompt.trim(),
    };

    const modelConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          studentName: {
            type: Type.STRING,
            description: "Nama siswa lengkap hasil OCR/pembacaan tulisan tangan",
          },
          studentId: {
            type: Type.STRING,
            description: "Nomor induk siswa atau NISN",
          },
          answers: {
            type: Type.ARRAY,
            description: "Daftar jawaban siswa untuk setiap nomor soal",
            items: {
              type: Type.OBJECT,
              properties: {
                number: {
                  type: Type.INTEGER,
                  description: "Nomor soal dimulai dari 1",
                },
                answer: {
                  type: Type.STRING,
                  description: "Karakter jawaban siswa (A, B, C, D, E atau kosong '' jika tidak diisi)",
                },
              },
              required: ["number", "answer"],
            },
          },
        },
        required: ["studentName", "studentId", "answers"],
      },
    };

    // Robust model fallback list to avoid 503 high demand errors on specific models
    const candidateModels = ["gemini-3.5-flash", "gemini-2.5-flash", "gemini-1.5-flash"];
    let response = null;
    let lastError = null;

    for (let i = 0; i < candidateModels.length; i++) {
      const activeModel = candidateModels[i];
      try {
        console.log(`Mengoreksi lembar jawab menggunakan model: ${activeModel}...`);
        response = await ai.models.generateContent({
          model: activeModel,
          contents: [imagePart, textPart],
          config: modelConfig,
        });
        if (response) {
          console.log(`Berhasil mengoreksi menggunakan model ${activeModel}!`);
          break;
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`Model ${activeModel} gagal/sibuk (503). Mencoba model alternatif...`);
        if (i < candidateModels.length - 1) {
          // Add brief backoff delay
          await new Promise(resolve => setTimeout(resolve, 1500 * (i + 1)));
        }
      }
    }

    if (!response) {
      throw lastError || new Error("Semua model AI sedang sibuk. Silakan coba sesaat lagi.");
    }

    let textResult = response.text;
    if (!textResult) {
      throw new Error("Gemini API returned an empty response.");
    }

    textResult = textResult.trim();
    // Strip markdown formatting if any fallback model returned it
    if (textResult.startsWith("```")) {
      textResult = textResult.replace(/^```(?:json)?\s*/i, "");
      textResult = textResult.replace(/\s*```$/i, "");
      textResult = textResult.trim();
    }

    const jsonResult = JSON.parse(textResult);
    return res.json(jsonResult);
  } catch (error: any) {
    console.error("Error in /api/grade endpoint:", error);
    return res.status(500).json({
      error: error.message || "Gagal memproses gambar lembar jawab.",
    });
  }
});

// Configure Vite or Static Files
async function setupViteAndStatic() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

setupViteAndStatic();
