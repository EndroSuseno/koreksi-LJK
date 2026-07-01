/**
 * Types for Koreksi LJK App
 */

export interface StudentAnswer {
  number: number;
  answer: string; // 'A', 'B', 'C', 'D', 'E' or '' for empty
  isCorrect?: boolean;
}

export interface StudentGrade {
  id: string;
  name: string;
  studentId: string; // Student ID (NISN / NIS)
  answers: StudentAnswer[];
  score: number; // 0 to 100
  correctCount: number;
  wrongCount: number;
  emptyCount: number;
  gradedAt: string;
  status: 'Lulus' | 'Remedial'; // Based on KKM threshold
}

export interface ExamSession {
  id: string;
  title: string;       // e.g., "Penilaian Harian Matematika"
  subject: string;     // e.g., "Matematika"
  classGroup: string;  // e.g., "Kelas IX-A"
  date: string;        // Date of exam
  questionCount: number; // 10, 20, 30, 40, 50
  maxOptions: '4' | '5'; // '4' for A-D, '5' for A-E
  kkm: number;         // Passing score threshold (e.g., 75)
  answerKey: string[]; // Correct answers e.g. ['A', 'B', 'C', 'D', 'E', ...]
  grades: StudentGrade[];
}

export interface GradingResponse {
  studentName: string;
  studentId: string;
  answers: {
    number: number;
    answer: string;
  }[];
  confidence?: number;
}
