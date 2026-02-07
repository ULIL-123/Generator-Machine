
import { GoogleGenAI, Type } from "@google/genai";
import { Question, TopicSelection } from "../types";

const QUESTION_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING },
      subject: { type: Type.STRING },
      topic: { type: Type.STRING },
      type: { type: Type.STRING },
      cognitiveLevel: { type: Type.STRING, description: "L1 (Pemahaman), L2 (Penerapan), atau L3 (Penalaran)" },
      text: { type: Type.STRING },
      passage: { type: Type.STRING, description: "Teks stimulus/bacaan untuk Literasi atau konteks Numerasi" },
      options: { type: Type.ARRAY, items: { type: Type.STRING } },
      correctAnswer: { type: Type.STRING, description: "Bisa berupa string, JSON array string, atau JSON object string" },
      categories: { 
        type: Type.ARRAY, 
        items: {
          type: Type.OBJECT,
          properties: {
            statement: { type: Type.STRING },
            category: { type: Type.STRING }
          }
        }
      },
      explanation: { type: Type.STRING, description: "Penjelasan ilmiah berdasarkan konsep kurikulum merdeka" }
    },
    required: ["id", "subject", "topic", "type", "text", "correctAnswer", "cognitiveLevel"]
  }
};

export async function generateTKAQuestions(selectedTopics: TopicSelection): Promise<Question[]> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const mathTopicsStr = selectedTopics.math.join(", ");
  const indonesianTopicsStr = selectedTopics.indonesian.join(", ");

  const prompt = `
    Anda adalah Pakar Asesmen Nasional dari Kemendikdasmen RI.
    Tugas Anda adalah menyusun 30 butir soal Tes Kemampuan Akademik (TKA) SD yang VALID dan AKUNTABEL mengikuti standar ANBK (Asesmen Nasional Berbasis Komputer).

    KISI-KISI STANDAR KEMENDIKDASMEN:
    1. LITERASI MEMBACA (Bahasa Indonesia - 15 Soal):
       - Konten: Teks Fiksi & Teks Informasi.
       - Proses Kognitif: Menemukan informasi (L1), Interpretasi & Integrasi (L2), Evaluasi & Refleksi (L3).
       - Topik Spesifik: ${indonesianTopicsStr}.
       - WAJIB menggunakan stimulus teks yang menarik dan relevan untuk anak SD.

    2. NUMERASI (Matematika - 15 Soal):
       - Konten: Bilangan, Geometri & Pengukuran, Aljabar, Data & Ketidakpastian.
       - Proses Kognitif: Pemahaman (L1), Penerapan (L2), Penalaran (L3).
       - Topik Spesifik: ${mathTopicsStr}.
       - Soal harus berbasis konteks kehidupan nyata (Personal, Sosial Budaya, Saintifik).

    DISTRIBUSI LEVEL KOGNITIF:
    - L1 (Pemahaman): 30%
    - L2 (Penerapan): 40%
    - L3 (Penalaran/HOTS): 30%

    FORMAT JAWABAN:
    - Gunakan variasi: Pilihan Ganda, Pilihan Ganda Kompleks (MCMA), dan Benar/Salah (Kategori).
    - Pastikan distractor (pilihan salah) masuk akal dan didasarkan pada miskonsepsi umum siswa SD.
    - Penjelasan (explanation) harus memberikan dasar logika yang kuat sesuai pedagogi.

    Hasilkan output dalam JSON yang mematuhi skema yang diberikan.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 24000 },
        responseMimeType: "application/json",
        responseSchema: QUESTION_SCHEMA,
        temperature: 0.7
      }
    });

    const results = JSON.parse(response.text);
    
    return results.map((q: any) => {
        let parsedAnswer = q.correctAnswer;
        try {
            if (typeof q.correctAnswer === 'string' && (q.correctAnswer.startsWith('[') || q.correctAnswer.startsWith('{'))) {
                parsedAnswer = JSON.parse(q.correctAnswer);
            }
        } catch (e) {
            // keep as string
        }
        return { ...q, correctAnswer: parsedAnswer };
    });
  } catch (error) {
    console.error("Error generating valid TKA questions:", error);
    throw error;
  }
}
